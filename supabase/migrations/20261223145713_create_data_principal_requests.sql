-- User-scoped data-principal request inbox.
-- Requests are append-only for members; processing state is reserved for trusted operators.

create table if not exists public.data_principal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (
    request_type in ('access', 'correction', 'erasure', 'consent_withdrawal', 'grievance')
  ),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'received' check (
    status in ('received', 'in_review', 'completed', 'declined')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists data_principal_requests_user_created_idx
  on public.data_principal_requests (user_id, created_at desc);

alter table public.data_principal_requests enable row level security;
revoke all on table public.data_principal_requests from public, anon, authenticated;
grant select, insert on table public.data_principal_requests to authenticated;

drop policy if exists "Users can view their own privacy requests" on public.data_principal_requests;
create policy "Users can view their own privacy requests"
  on public.data_principal_requests
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can submit their own privacy requests" on public.data_principal_requests;
create policy "Users can submit their own privacy requests"
  on public.data_principal_requests
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'received'
  );
