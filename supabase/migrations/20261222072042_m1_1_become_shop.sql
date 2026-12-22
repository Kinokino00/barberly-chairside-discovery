-- M0 blocks users from editing profiles.role directly. This is the only self-service
-- change allowed: the signed-in customer turning their own account into a shop.
create or replace function public.become_shop()
returns void language sql security definer set search_path = public as $$
  update public.profiles set role = 'shop' where id = auth.uid() and role = 'customer';
$$;
revoke execute on function public.become_shop() from public, anon;
grant execute on function public.become_shop() to authenticated;
