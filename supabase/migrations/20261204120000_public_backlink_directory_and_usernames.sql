-- Unique public usernames and moderated backlink directory.
alter table public.profiles add column if not exists username text;
create unique index if not exists profiles_username_unique_lower
  on public.profiles (lower(username)) where username is not null;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9][a-z0-9_]{2,29}$');

create table if not exists public.public_backlink_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_url text not null,
  target_url text not null,
  anchor_text text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (user_id, source_url, target_url)
);
create index if not exists public_backlink_submissions_approved_created
  on public.public_backlink_submissions (created_at desc) where status = 'approved';
alter table public.public_backlink_submissions enable row level security;
drop policy if exists "Users can view own backlink submissions" on public.public_backlink_submissions;
create policy "Users can view own backlink submissions" on public.public_backlink_submissions
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can submit backlink URLs" on public.public_backlink_submissions;
create policy "Users can submit backlink URLs" on public.public_backlink_submissions
  for insert to authenticated with check (auth.uid() = user_id and status = 'pending');
drop policy if exists "Public can view approved backlink listings" on public.public_backlink_submissions;
create policy "Public can view approved backlink listings" on public.public_backlink_submissions
  for select to anon, authenticated using (status = 'approved');
