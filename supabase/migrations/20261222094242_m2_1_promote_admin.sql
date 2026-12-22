-- One-off: promote the single account registered for admin use. Matched by the "+admin" tag
-- so the address itself stays out of the public repository.
do $$
declare n int;
begin
  update public.profiles set role = 'admin' where email like '%+admin@%' and role = 'customer';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'expected to promote exactly one account, matched %', n;
  end if;
end $$;
