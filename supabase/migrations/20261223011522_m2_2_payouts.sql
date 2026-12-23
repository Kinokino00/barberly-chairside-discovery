-- M2.2: commission settlement. A live owed pool, per-shop payout batches and three admin actions.
-- Money is moved by the admin's own bank transfer; the app only records it.

create table if not exists public.payouts (
  id                    uuid primary key default gen_random_uuid(),
  shop_id               uuid not null references public.profiles(id) on delete restrict, -- not unique: a shop has many payouts
  shop_name             text,
  status                text not null default 'pending_transfer'
                          check (status in ('pending_transfer','transferred','cancelled')),
  gross                 integer not null default 0,
  platform_pct          numeric(5,4) not null,
  platform_cut          integer not null default 0,
  shop_cut              integer not null default 0,
  bookings_count        integer not null default 0,
  note                  text,
  bank_reference        text,
  created_by            uuid references public.profiles(id),
  created_at            timestamptz not null default now(),
  marked_transferred_at timestamptz,
  transferred_by        uuid references public.profiles(id)
);
create index if not exists idx_payouts_shop on public.payouts(shop_id);
create index if not exists idx_payouts_status on public.payouts(status);
create index if not exists idx_bookings_payout on public.bookings(payout_id);

alter table public.bookings
  add constraint bookings_payout_id_fkey
  foreign key (payout_id) references public.payouts(id) on delete set null;

-- security_invoker so that the caller's bookings RLS applies to the view.
create view public.owed_bookings with (security_invoker = true) as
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
cross join lateral (
  select platform_pct from public.commission_rates
  where effective_from <= coalesce(b.paid_at::date, current_date)
  order by effective_from desc limit 1
) r
where b.status = 'paid' and b.payout_id is null;

revoke all on public.owed_bookings from anon, authenticated;
grant select on public.owed_bookings to authenticated;

alter table public.payouts enable row level security;
create policy "payouts_select_admin_or_owner" on public.payouts
  for select using (public.is_admin() or shop_id = auth.uid());
-- No write policies: payouts change only through the functions below, so a transferred one stays as it is.
revoke all on public.payouts from anon, authenticated;
grant select on public.payouts to authenticated;

create policy "bookings_select_admin" on public.bookings
  for select using (public.is_admin());

create function public.build_payout(p_booking_ids uuid[], p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_shop_id uuid; v_shop_count int; v_count int; v_gross int; v_platform_cut int;
  v_rate numeric(5,4); v_shop_name text; v_payout_id uuid;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;

  -- Lock the selection so two builds cannot take the same booking.
  perform 1 from public.bookings where id = any(p_booking_ids) order by id for update;

  select platform_pct into v_rate from public.commission_rates
  where effective_from <= current_date order by effective_from desc limit 1;

  -- Commission is rounded per booking, so the batch equals the sum of the rows the admin ticked.
  select count(distinct bar.shop_id), (array_agg(distinct bar.shop_id))[1], count(*),
         coalesce(sum(b.price), 0), coalesce(sum(round(b.price * v_rate)), 0)
    into v_shop_count, v_shop_id, v_count, v_gross, v_platform_cut
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.barbers bar on bar.id = s.barber_id
  where b.id = any(p_booking_ids) and b.status = 'paid' and b.payout_id is null;

  if v_count = 0 then raise exception 'no owed bookings in selection'; end if;
  if v_count <> (select count(distinct x) from unnest(p_booking_ids) x) then
    raise exception 'some selected bookings are no longer owed; reload and pick again';
  end if;
  if v_shop_count <> 1 then
    raise exception 'all selected bookings must belong to the SAME shop (got % shops)', v_shop_count;
  end if;

  select display_name into v_shop_name from public.profiles where id = v_shop_id;

  insert into public.payouts
    (shop_id, shop_name, gross, platform_pct, platform_cut, shop_cut, bookings_count, note, created_by)
  values
    (v_shop_id, v_shop_name, v_gross, v_rate, v_platform_cut, v_gross - v_platform_cut,
     v_count, p_note, auth.uid())
  returning id into v_payout_id;

  update public.bookings set payout_id = v_payout_id
  where id = any(p_booking_ids) and status = 'paid' and payout_id is null;

  return v_payout_id;
end; $$;

create function public.mark_payout_transferred(p_payout_id uuid, p_bank_reference text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.payouts
  set status = 'transferred', marked_transferred_at = now(), transferred_by = auth.uid(),
      bank_reference = coalesce(p_bank_reference, bank_reference)
  where id = p_payout_id and status = 'pending_transfer';
  if not found then raise exception 'payout not found or not pending_transfer'; end if;
end; $$;

create function public.cancel_payout(p_payout_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.payouts set status = 'cancelled'
  where id = p_payout_id and status = 'pending_transfer';
  if not found then raise exception 'payout not found or not pending_transfer'; end if;
  update public.bookings set payout_id = null where payout_id = p_payout_id;
end; $$;

revoke execute on function public.build_payout(uuid[], text) from public, anon;
revoke execute on function public.mark_payout_transferred(uuid, text) from public, anon;
revoke execute on function public.cancel_payout(uuid) from public, anon;
grant execute on function public.build_payout(uuid[], text) to authenticated;
grant execute on function public.mark_payout_transferred(uuid, text) to authenticated;
grant execute on function public.cancel_payout(uuid) to authenticated;
