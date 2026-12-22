-- Sign-up metadata is chosen by the client: only 'shop' is honoured, everything else is a customer.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role)
  values (
    new.id,
    new.email,
    case when new.raw_user_meta_data->>'role' = 'shop' then 'shop' else 'customer' end
  );
  return new;
end;
$$;

-- Trigger function only: not callable through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Signed-in users may edit these columns of their own row, never role, email or id.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name, bank_account_name, bank_account_number) on public.profiles to authenticated;
