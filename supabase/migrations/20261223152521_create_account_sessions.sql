-- App-observed session history for the signed-in user's own Supabase sessions.
-- The session_id and user_id values come from verified Supabase JWT claims via database defaults.
create table if not exists public.account_sessions (
  session_id uuid primary key default ((auth.jwt() ->> 'session_id')::uuid),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  user_agent text not null default 'Unknown browser'
    check (char_length(user_agent) between 1 and 512),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint account_sessions_first_seen_before_last_seen
    check (last_seen_at >= first_seen_at)
);

create index if not exists account_sessions_user_last_seen_idx
  on public.account_sessions (user_id, last_seen_at desc);

alter table public.account_sessions enable row level security;
revoke all on table public.account_sessions from public, anon, authenticated;

grant select (session_id, user_id, user_agent, first_seen_at, last_seen_at, ended_at)
  on public.account_sessions to authenticated;
grant insert (user_agent, last_seen_at)
  on public.account_sessions to authenticated;
grant update (user_agent, last_seen_at, ended_at)
  on public.account_sessions to authenticated;

drop policy if exists "Users can view their own account sessions" on public.account_sessions;
create policy "Users can view their own account sessions"
  on public.account_sessions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can record their current account session" on public.account_sessions;
create policy "Users can record their current account session"
  on public.account_sessions
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and session_id = ((select auth.jwt() ->> 'session_id')::uuid)
  );

drop policy if exists "Users can update their own account session activity" on public.account_sessions;
create policy "Users can update their own account session activity"
  on public.account_sessions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
