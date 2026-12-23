-- Messages between a shop and the platform admin: one conversation per shop.
create table public.shop_messages (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.profiles(id) on delete cascade,
  sender_id  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index idx_shop_messages_shop on public.shop_messages(shop_id, created_at);

alter table public.shop_messages enable row level security;
create policy "shop_messages_select" on public.shop_messages
  for select using (public.is_admin() or shop_id = auth.uid());
-- A shop writes in its own conversation; an admin replies in any shop's.
create policy "shop_messages_insert" on public.shop_messages
  for insert with check (
    sender_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = shop_id and p.role = 'shop')
    and (shop_id = auth.uid() or public.is_admin())
  );
-- No updates or deletes, and the sender and time cannot be chosen by the client.
revoke all on public.shop_messages from anon, authenticated;
grant select on public.shop_messages to authenticated;
grant insert (shop_id, body) on public.shop_messages to authenticated;
