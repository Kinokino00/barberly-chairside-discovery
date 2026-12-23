-- One commission rule for the owed list, payout building and clawbacks: the rate in force on the
-- day (Taipei) the booking was paid.
create function public.commission_pct(p_paid_at timestamptz)
returns numeric language sql stable set search_path = public as $$
  select platform_pct from public.commission_rates
  where effective_from <= coalesce((p_paid_at at time zone 'Asia/Taipei')::date,
                                   (now() at time zone 'Asia/Taipei')::date)
  order by effective_from desc limit 1;
$$;

-- Full refunds. A 'pending' row holds the booking while Stripe is being called.
create table public.refunds (
  id                  uuid primary key default gen_random_uuid(),
  booking_id          uuid not null unique references public.bookings(id) on delete restrict,
  shop_id             uuid not null references public.profiles(id) on delete restrict,
  amount              integer not null,
  status              text not null default 'pending' check (status in ('pending','done')),
  -- What the shop had already been sent for this booking, to take off a later payout.
  shop_clawback       integer not null default 0,
  recovered_payout_id uuid references public.payouts(id) on delete set null,
  stripe_refund_id    text,
  requested_by        uuid not null references public.profiles(id),
  created_at          timestamptz not null default now(),
  refunded_at         timestamptz
);
create index idx_refunds_shop on public.refunds(shop_id);

alter table public.refunds enable row level security;
create policy "refunds_select_related" on public.refunds for select using (
  public.is_admin()
  or shop_id = auth.uid()
  or exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = auth.uid())
);
revoke all on public.refunds from anon, authenticated;
grant select on public.refunds to authenticated;

alter table public.payouts add column adjustment integer not null default 0;

create or replace view public.owed_bookings with (security_invoker = true) as
select b.id as booking_id, b.price, b.paid_at, b.customer_id,
       bar.shop_id, bar.id as barber_id, bar.name as barber_name,
       p.display_name as shop_name,
       r.platform_pct,
       round(b.price * r.platform_pct)::int as platform_cut,
       (b.price - round(b.price * r.platform_pct))::int as shop_cut
from public.bookings b
join public.services s on s.id = b.service_id
join public.barbers bar on bar.id = s.barber_id
join public.profiles p on p.id = bar.shop_id
cross join lateral (select public.commission_pct(b.paid_at)::numeric(5,4) as platform_pct) r
where b.status = 'paid' and b.payout_id is null
  and not exists (select 1 from public.refunds f where f.booking_id = b.id);

create or replace function public.build_payout(p_booking_ids uuid[], p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_shop_id uuid; v_shop_count int; v_count int; v_gross int; v_platform_cut int;
  v_min numeric(5,4); v_max numeric(5,4); v_shop_name text; v_payout_id uuid;
  v_debt record; v_adjustment int := 0; v_recovered uuid[] := '{}';
begin
  if not public.is_admin() then raise exception 'admin only'; end if;

  -- Lock the selection so two builds, or a build and a refund, cannot take the same booking.
  perform 1 from public.bookings where id = any(p_booking_ids) order by id for update;

  select count(distinct bar.shop_id), (array_agg(distinct bar.shop_id))[1], count(*),
         coalesce(sum(b.price), 0),
         coalesce(sum(round(b.price * public.commission_pct(b.paid_at))), 0),
         min(public.commission_pct(b.paid_at)), max(public.commission_pct(b.paid_at))
    into v_shop_count, v_shop_id, v_count, v_gross, v_platform_cut, v_min, v_max
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.barbers bar on bar.id = s.barber_id
  where b.id = any(p_booking_ids) and b.status = 'paid' and b.payout_id is null
    and not exists (select 1 from public.refunds f where f.booking_id = b.id);

  if v_count = 0 then raise exception 'no owed bookings in selection'; end if;
  if v_count <> (select count(distinct x) from unnest(p_booking_ids) x) then
    raise exception 'some selected bookings are no longer owed; reload and pick again';
  end if;
  if v_shop_count <> 1 then
    raise exception 'all selected bookings must belong to the SAME shop (got % shops)', v_shop_count;
  end if;

  -- Take back earlier refunds, oldest first, as far as this batch covers them in full.
  for v_debt in
    select id, shop_clawback from public.refunds
    where shop_id = v_shop_id and status = 'done' and shop_clawback > 0
      and recovered_payout_id is null
    order by created_at for update
  loop
    if v_adjustment + v_debt.shop_clawback <= v_gross - v_platform_cut then
      v_adjustment := v_adjustment + v_debt.shop_clawback;
      v_recovered := v_recovered || v_debt.id;
    end if;
  end loop;

  select display_name into v_shop_name from public.profiles where id = v_shop_id;

  insert into public.payouts
    (shop_id, shop_name, gross, platform_pct, platform_cut, shop_cut, adjustment,
     bookings_count, note, created_by)
  values
    (v_shop_id, v_shop_name, v_gross,
     -- A batch that spans a rate change records the blended rate.
     case when v_min = v_max then v_min else round(v_platform_cut::numeric / v_gross, 4) end,
     v_platform_cut, v_gross - v_platform_cut - v_adjustment, v_adjustment,
     v_count, p_note, auth.uid())
  returning id into v_payout_id;

  update public.bookings set payout_id = v_payout_id
  where id = any(p_booking_ids) and status = 'paid' and payout_id is null;
  update public.refunds set recovered_payout_id = v_payout_id where id = any(v_recovered);

  return v_payout_id;
end; $$;

create or replace function public.cancel_payout(p_payout_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.payouts set status = 'cancelled'
  where id = p_payout_id and status = 'pending_transfer';
  if not found then raise exception 'payout not found or not pending_transfer'; end if;
  update public.bookings set payout_id = null where payout_id = p_payout_id;
  update public.refunds set recovered_payout_id = null where recovered_payout_id = p_payout_id;
end; $$;

-- The three refund steps are for the server only; p_actor is the signed-in user it verified.
create function public.begin_refund(p_booking_id uuid, p_actor uuid)
returns table (payment_intent text, amount integer)
language plpgsql security definer set search_path = public as $$
declare
  b public.bookings%rowtype; v_admin boolean; v_shop uuid; v_payout public.payouts%rowtype;
  v_starts timestamptz; v_status text;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then raise exception '找不到這筆預約'; end if;
  v_admin := exists (select 1 from public.profiles where id = p_actor and role = 'admin');
  if not v_admin and b.customer_id <> p_actor then raise exception '找不到這筆預約'; end if;

  select f.status into v_status from public.refunds f where f.booking_id = b.id;
  if v_status = 'done' then raise exception '這筆預約已經退款'; end if;

  -- An interrupted refund is simply carried on.
  if v_status is null then
    if b.stripe_payment_intent_id is null then raise exception '這筆預約沒有付款紀錄'; end if;
    -- A payment that arrived after cancellation has no paid_at; only an admin returns it.
    if b.status <> 'paid' and not (v_admin and b.status = 'cancelled') then
      raise exception '這筆預約不能退款';
    end if;
    if not v_admin then
      select min(s.starts_at) into v_starts from public.booking_slots bs
      join public.bookable_slots s on s.id = bs.slot_id where bs.booking_id = b.id;
      if v_starts is null or v_starts < now() + interval '24 hours' then
        raise exception '開始前 24 小時內不能自行取消，請聯絡店家';
      end if;
    end if;
    if b.payout_id is not null then
      select * into v_payout from public.payouts where id = b.payout_id for update;
      if v_payout.status = 'pending_transfer' then
        raise exception '這筆預約正在撥款中，暫時不能退款';
      end if;
    end if;
    select br.shop_id into v_shop from public.services sv
    join public.barbers br on br.id = sv.barber_id where sv.id = b.service_id;

    insert into public.refunds (booking_id, shop_id, amount, shop_clawback, requested_by)
    values (b.id, v_shop, b.price,
            case when v_payout.status = 'transferred'
              then b.price - round(b.price * public.commission_pct(b.paid_at))::int else 0 end,
            p_actor);
  end if;

  return query select b.stripe_payment_intent_id, b.price;
end; $$;

create function public.finish_refund(p_booking_id uuid, p_stripe_refund_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.refunds
  set status = 'done', stripe_refund_id = p_stripe_refund_id, refunded_at = now()
  where booking_id = p_booking_id and status = 'pending';
  -- Cancelling frees the slots through the existing trigger.
  update public.bookings set status = 'cancelled' where id = p_booking_id and status <> 'cancelled';
end; $$;

create function public.abort_refund(p_booking_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.refunds where booking_id = p_booking_id and status = 'pending';
$$;

revoke execute on function public.begin_refund(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.finish_refund(uuid, text) from public, anon, authenticated;
revoke execute on function public.abort_refund(uuid) from public, anon, authenticated;
grant execute on function public.begin_refund(uuid, uuid) to service_role;
grant execute on function public.finish_refund(uuid, text) to service_role;
grant execute on function public.abort_refund(uuid) to service_role;
