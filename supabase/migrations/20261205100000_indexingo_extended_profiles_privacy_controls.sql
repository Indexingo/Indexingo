alter table public.profiles
  add column if not exists username text,
  add column if not exists bio text not null default '',
  add column if not exists location text,
  add column if not exists social_links jsonb not null default '{}'::jsonb,
  add column if not exists is_public boolean not null default false;
create unique index if not exists profiles_username_lower_uidx on public.profiles (lower(username)) where username is not null;
alter table public.profiles add constraint profiles_username_format_check check (username is null or username ~ '^[a-zA-Z0-9_]{3,30}$') not valid;
alter table public.profiles validate constraint profiles_username_format_check;
alter table public.profiles add constraint profiles_bio_length_check check (char_length(bio) <= 1200) not valid;
alter table public.profiles validate constraint profiles_bio_length_check;
alter table public.profiles add constraint profiles_social_links_object_check check (jsonb_typeof(social_links) = 'object') not valid;
alter table public.profiles validate constraint profiles_social_links_object_check;
create table if not exists public.profile_private_details (user_id uuid primary key references auth.users(id) on delete cascade, date_of_birth date, phone text, address_line text, city text, state text, postal_code text, country text, updated_at timestamptz not null default now());
alter table public.profile_private_details enable row level security;
drop policy if exists "Users can view their own private profile details" on public.profile_private_details;
create policy "Users can view their own private profile details" on public.profile_private_details for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can insert their own private profile details" on public.profile_private_details;
create policy "Users can insert their own private profile details" on public.profile_private_details for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update their own private profile details" on public.profile_private_details;
create policy "Users can update their own private profile details" on public.profile_private_details for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on table public.profile_private_details from anon, public;
grant select, insert, update on public.profile_private_details to authenticated;
drop policy if exists "Public can view public profiles" on public.profiles;
create policy "Public can view public profiles" on public.profiles for select to anon, authenticated using (is_public = true);
grant select on public.profiles to anon;
