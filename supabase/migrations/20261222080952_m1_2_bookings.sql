-- M1.2: customer bookings. One row per booking. A booking spans N CONSECUTIVE
-- slots (N = service.required_slots); the actual slots — INCLUDING the first — are in
-- the booking_slots join table below. There is NO start_slot_id on the booking: the
-- start time is DERIVED as MIN(starts_at) over the booking's slots (exposed via the
-- bookings_with_start view). bookings is PURELY buyer-side — no money split columns (the
-- platform/shop split is derived at month-end from paid bookings × commission_rates,
-- see M2.2). price is the SNAPSHOT of what the buyer is charged (in platform_settings.currency).
-- STATUS is a 3-state machine — 'pending_payment','paid','cancelled' — and in M1.2 a booking
-- only ever reaches 'pending_payment' (TERMINAL); 'paid' is M2.1. SETTLEMENT state is DERIVED
-- from payout_id (NULL = paid-but-not-yet-paid-out), NOT a status: there are no 'payout_*' statuses.
create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  customer_id   uuid not null references public.profiles(id) on delete cascade,
  service_id    uuid not null references public.services(id) on delete restrict,
  status        text not null default 'pending_payment'
                  check (status in ('pending_payment','paid','cancelled')),  -- 3 states only
  price         integer not null,        -- snapshot of services.price (in platform_settings.currency) — the agreed gross
  paid_at       timestamptz,             -- stamped by the M2.1 webhook when status → 'paid'. NULL in M1.2.
  payout_id     uuid,                    -- which payout BATCH settled this booking (set at month-end, M2.2). NULL in M1.2 (and = paid-but-not-yet-paid-out / OWED once paid). The FK → public.payouts(id) is ADDED in M2.2 once the payouts table exists (it doesn't yet).
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()  -- auto-bumped by trg_bookings_updated_at (below)
);

-- Keep updated_at honest: bump it on every row change.
-- set search_path = public → avoids the function_search_path_mutable advisor WARN.
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();
create index if not exists idx_bookings_customer on public.bookings(customer_id);
create index if not exists idx_bookings_status   on public.bookings(status);
create index if not exists idx_bookings_service  on public.bookings(service_id);
-- NO idx_bookings_start index: there is no start_slot_id column; the start time is
-- derived from booking_slots (MIN(starts_at)) via the bookings_with_start view.

-- ── booking_slots: the N slots a booking consumes (one row per slot). ──
create table if not exists public.booking_slots (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  slot_id    uuid not null references public.bookable_slots(id) on delete restrict,
  primary key (booking_id, slot_id)
);
-- NO-DOUBLE-BOOK GUARD: a slot may belong to at most ONE booking's hold. Because the
-- cancel path DELETEs a booking's booking_slots rows, this UNIQUE means "one LIVE
-- booking per slot" with no status column needed on the join table.
create unique index if not exists uniq_slot_held on public.booking_slots(slot_id);
create index if not exists idx_booking_slots_booking on public.booking_slots(booking_id);

-- ── bookings_with_start: the booking + its DERIVED start/end time. ──
-- There is no start_slot_id column on bookings; /bookings and any "sort/show by start
-- time" read uses this view (MIN(starts_at)/MAX(ends_at) over the booking's slots).
-- ⚠️ security_invoker = true is REQUIRED. On Postgres 15+/Supabase a plain view runs with
-- the VIEW OWNER's rights (security_definer) and BYPASSES the bookings RLS — so any customer
-- querying this view (which /bookings does) would read EVERY customer's bookings, and
-- get_advisors throws a security_definer_view ERROR. WITH (security_invoker = true) makes the
-- view run as the CALLER, so it correctly inherits the bookings RLS (own-rows-only). This is
-- the ONLY reason RLS is inherited — it is NOT automatic for a view. See [[supabase-best-practice]].
-- (drop-then-create because `create OR REPLACE view` can't add the WITH option on a pre-existing
--  view; the drop keeps re-runs idempotent.)
drop view if exists public.bookings_with_start;
create view public.bookings_with_start
  with (security_invoker = true) as
select b.*,
       (select min(s.starts_at) from public.booking_slots bs
          join public.bookable_slots s on s.id = bs.slot_id
        where bs.booking_id = b.id) as starts_at,
       (select max(s.ends_at)  from public.booking_slots bs
          join public.bookable_slots s on s.id = bs.slot_id
        where bs.booking_id = b.id) as ends_at
from public.bookings b;

alter table public.bookings      enable row level security;
alter table public.booking_slots enable row level security;

-- A customer reads/writes ONLY their own bookings.
create policy "bookings_select_own" on public.bookings
  for select using (auth.uid() = customer_id);
create policy "bookings_insert_own" on public.bookings
  for insert with check (auth.uid() = customer_id);
create policy "bookings_update_own" on public.bookings
  for update using (auth.uid() = customer_id);
-- The SHOP who owns the barber reads bookings for its services — read-only.
-- There is NO bookings.barber_id; the booking is ATTRIBUTED to a shop by joining
-- service_id → services(barber_id) → barbers(shop_id). (The service already pins
-- the barber.) A shop can run MANY barbers, so payout rollups (M2.2) sum across all
-- barbers where barbers.shop_id = the shop.
create policy "bookings_select_shop_owner" on public.bookings
  for select using (
    exists (
      select 1
      from public.services sv
      join public.barbers b on b.id = sv.barber_id
      where sv.id = bookings.service_id and b.shop_id = auth.uid()
    )
  );

-- booking_slots: PUBLIC select (the availability anti-join is read by anonymous
-- browsers; only (booking_id, slot_id) is exposed — no PII). A customer may
-- write join rows only for their own booking.
create policy "booking_slots_select_public" on public.booking_slots
  for select using (true);
create policy "booking_slots_write_own" on public.booking_slots
  for all using (
    exists (select 1 from public.bookings b where b.id = booking_slots.booking_id and b.customer_id = auth.uid())
  ) with check (
    exists (select 1 from public.bookings b where b.id = booking_slots.booking_id and b.customer_id = auth.uid())
  );

-- Create a booking spanning N consecutive slots, atomically. N = service.required_slots directly.
create or replace function public.create_booking(p_service_id uuid, p_start_slot_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  -- ⚠️ ALL variables live in this ONE top-level declare — including the loop
  -- vars (v_slots / v_prev_end / v_count). Do NOT put them in a nested
  -- `declare … begin … end` block: a variable declared in a nested block goes
  -- OUT OF SCOPE the moment that block closes, so referencing v_count in the
  -- `if v_count <> v_n` check AFTER the loop block raises
  -- `column "v_count" does not exist` and the RPC is 100% broken (0 bookings).
  -- (This exact scope bug shipped once and made booking silently fail — keep
  -- everything flat.)
  v_barber_id uuid; v_n int; v_price int; v_start timestamptz;
  v_slot_ids uuid[]; v_booking_id uuid;
  v_slots record; v_prev_end timestamptz; v_count int := 0;
begin
  -- service price snapshot + required_slots, and the barber the start slot belongs to
  select s.price, s.required_slots, sl.barber_id, sl.starts_at
    into v_price, v_n, v_barber_id, v_start
    from public.services s
    join public.bookable_slots sl on sl.id = p_start_slot_id
    where s.id = p_service_id;
  if v_barber_id is null then raise exception 'service or start slot not found'; end if;
  if auth.uid() is null then raise exception 'sign in to book'; end if;
  if v_start <= now() then raise exception 'that start time has already passed'; end if;
  -- the service must belong to the SAME barber as the slot
  if not exists (select 1 from public.services s where s.id = p_service_id and s.barber_id = v_barber_id) then
    raise exception 'service and slot belong to different barbers';
  end if;

  -- N := service.required_slots (NOT ceil(duration/30) — services use required_slots directly).

  -- Grab the next N slots for this barber starting AT the chosen start slot, in time order.
  v_slot_ids := array[]::uuid[];
  for v_slots in
    select id, starts_at, ends_at from public.bookable_slots
    where barber_id = v_barber_id and starts_at >= v_start
    order by starts_at
    limit v_n
  loop
    -- CONTIGUITY: every slot after the first must start exactly where the previous ended
    -- (no gap in the published schedule). This is what guarantees a multi-slot service
    -- is fulfilled by N back-to-back windows, not slots scattered across the day.
    if v_count > 0 and v_slots.starts_at <> v_prev_end then
      raise exception 'this service needs % back-to-back slots from that start time, but the barber has a gap', v_n;
    end if;
    v_slot_ids := v_slot_ids || v_slots.id;
    v_prev_end := v_slots.ends_at;
    v_count := v_count + 1;
  end loop;
  if v_count <> v_n then
    raise exception 'not enough consecutive slots from that start time for this service (needs %)', v_n;
  end if;

  -- insert the booking (status defaults to 'pending_payment'), then the N join rows.
  -- p_start_slot_id is the customer's chosen start — used to derive the N slots above,
  -- but it is NOT stored on bookings (no start_slot_id column). ALL N slots, INCLUDING
  -- the start, go into booking_slots; the start is recoverable as MIN(starts_at) over them.
  -- The UNIQUE(slot_id) on booking_slots aborts the whole transaction if ANY of the
  -- N slots is already held → atomic, no partial booking.
  insert into public.bookings(customer_id, service_id, price)
    values (auth.uid(), p_service_id, v_price)
    returning id into v_booking_id;
  insert into public.booking_slots(booking_id, slot_id)
    select v_booking_id, unnest(v_slot_ids);

  return v_booking_id;
exception when unique_violation then
  raise exception 'one or more of those time slots were just taken — pick another start time';
end; $$;

-- Free the slots when a booking is cancelled: delete its booking_slots rows.
create or replace function public.free_slots_on_cancel()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    delete from public.booking_slots where booking_id = new.id;
  end if;
  return new;
end; $$;
drop trigger if exists trg_free_slots_on_cancel on public.bookings;
create trigger trg_free_slots_on_cancel
  after update of status on public.bookings
  for each row execute function public.free_slots_on_cancel();

-- Hardening (removes advisor WARNs; safe because of what each function is):
--   create_booking needs auth.uid() → anon can never succeed anyway; keep it callable by
--   AUTHENTICATED (a logged-in customer books), but revoke from anon.
revoke execute on function public.create_booking(uuid, uuid) from anon;
--   free_slots_on_cancel is a TRIGGER function, not an RPC — nobody should call it directly.
--   Revoking execute does NOT stop the trigger from firing (triggers run as the table owner).
revoke execute on function public.free_slots_on_cancel() from anon, authenticated;

-- Hardening on top of the course SQL. Bookings are created only by create_booking, and the
-- only change a signed-in user may make afterwards is cancelling. Without this, a customer
-- could call the API to set their own price or status, or hold any slot.
revoke insert, update, delete on public.bookings, public.booking_slots from anon, authenticated;
grant update (status) on public.bookings to authenticated;
alter policy "bookings_update_own" on public.bookings
  using (auth.uid() = customer_id)
  with check (auth.uid() = customer_id and status = 'cancelled');

revoke execute on function public.create_booking(uuid, uuid) from public, anon;
grant execute on function public.create_booking(uuid, uuid) to authenticated;
revoke execute on function public.free_slots_on_cancel() from public, anon, authenticated;

grant select on public.bookings, public.bookings_with_start to authenticated;
grant select on public.booking_slots to anon, authenticated;
