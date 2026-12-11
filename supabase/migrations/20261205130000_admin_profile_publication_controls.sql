drop policy if exists "Admins can approve public profiles" on public.profiles;
create policy "Admins can approve public profiles"
on public.profiles
for update
to authenticated
using ((select public.is_indexingo_admin()))
with check ((select public.is_indexingo_admin()));