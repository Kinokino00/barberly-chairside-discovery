-- Unpaid bookings are cancelled at 18:00 Taipei time on the day after they were made.
-- The existing free-on-cancel trigger releases their slots.
create or replace function public.cancel_unpaid_bookings()
returns void language sql security definer set search_path = public as $$
  update public.bookings set status = 'cancelled'
  where status = 'pending_payment'
    and now() >= (((created_at at time zone 'Asia/Taipei')::date + 1) + time '18:00') at time zone 'Asia/Taipei';
$$;
revoke execute on function public.cancel_unpaid_bookings() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('cancel-unpaid-bookings', '*/5 * * * *', 'select public.cancel_unpaid_bookings()');

-- A shop sees the bookings of its own barbers, with the customer's name and email only.
-- profiles stays closed to shops, because it also holds bank details.
create or replace function public.shop_bookings()
returns table (
  id uuid, status text, price integer, created_at timestamptz,
  starts_at timestamptz, ends_at timestamptz,
  barber_name text, service_name text, customer_name text, customer_email text
) language sql stable security definer set search_path = public as $$
  select bk.id, bk.status, bk.price, bk.created_at, t.starts_at, t.ends_at,
         br.name, sv.name, p.display_name, p.email
  from public.bookings bk
  join public.services sv on sv.id = bk.service_id
  join public.barbers br on br.id = sv.barber_id
  join public.profiles p on p.id = bk.customer_id
  left join lateral (
    select min(s.starts_at) as starts_at, max(s.ends_at) as ends_at
    from public.booking_slots bs
    join public.bookable_slots s on s.id = bs.slot_id
    where bs.booking_id = bk.id
  ) t on true
  where br.shop_id = auth.uid()
  order by t.starts_at desc nulls last, bk.created_at desc;
$$;
revoke execute on function public.shop_bookings() from public, anon;
grant execute on function public.shop_bookings() to authenticated;
