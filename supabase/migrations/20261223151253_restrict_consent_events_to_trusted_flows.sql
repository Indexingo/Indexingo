-- Consent events are recorded only by trusted signup / callback paths.
-- A signed-in member can read their own events but cannot forge a record via the Data API.

revoke all on table public.account_consent_events from public, anon, authenticated;
grant select (id, user_id, purpose, notice_version, source, recorded_at)
  on public.account_consent_events to authenticated;

create or replace function public.record_indexingo_google_consent()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.account_consent_events (user_id, purpose, notice_version, source)
  values
    (v_user_id, 'terms_of_service', '2026-12-08', 'google_oauth'),
    (v_user_id, 'privacy_notice_acknowledgement', '2026-12-08', 'google_oauth')
  on conflict (user_id, purpose, notice_version, source) do nothing;

  return jsonb_build_object('success', true);
end;
$$;

revoke all on function public.record_indexingo_google_consent() from public, anon;
grant execute on function public.record_indexingo_google_consent() to authenticated;
