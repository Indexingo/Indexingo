-- Append-only, user-scoped record of signup terms and privacy-notice acknowledgements.
-- No existing user/profile data is modified or backfilled.

create table if not exists public.account_consent_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('terms_of_service', 'privacy_notice_acknowledgement')),
  notice_version text not null check (char_length(notice_version) between 1 and 50),
  source text not null check (source in ('email_signup', 'google_oauth')),
  recorded_at timestamptz not null default now(),
  constraint account_consent_events_user_purpose_version_source_key
    unique (user_id, purpose, notice_version, source)
);

create index if not exists account_consent_events_user_recorded_at_idx
  on public.account_consent_events (user_id, recorded_at desc);

alter table public.account_consent_events enable row level security;
revoke all on table public.account_consent_events from public, anon, authenticated;
grant select, insert on table public.account_consent_events to authenticated;

drop policy if exists "Users can view their own consent events" on public.account_consent_events;
create policy "Users can view their own consent events"
  on public.account_consent_events
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can record their own consent events" on public.account_consent_events;
create policy "Users can record their own consent events"
  on public.account_consent_events
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- A database trigger records acknowledgements submitted during email/password signup.
-- User metadata is used only as the signup form's attestation input; it is never used for RBAC.
create or replace function public.record_indexingo_signup_consent()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_terms_version text := new.raw_user_meta_data ->> 'terms_version';
  v_privacy_version text := new.raw_user_meta_data ->> 'privacy_notice_version';
begin
  if new.raw_user_meta_data ->> 'terms_accepted' = 'true'
     and v_terms_version = '2026-12-08'
     and v_privacy_version = '2026-12-08' then
    insert into public.account_consent_events (user_id, purpose, notice_version, source)
    values
      (new.id, 'terms_of_service', v_terms_version, 'email_signup'),
      (new.id, 'privacy_notice_acknowledgement', v_privacy_version, 'email_signup')
    on conflict (user_id, purpose, notice_version, source) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function public.record_indexingo_signup_consent() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_indexingo_consent on auth.users;
create trigger on_auth_user_created_indexingo_consent
  after insert on auth.users
  for each row execute function public.record_indexingo_signup_consent();
