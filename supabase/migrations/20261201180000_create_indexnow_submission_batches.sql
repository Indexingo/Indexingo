-- IndexNow quota and submission history
-- The SQL is applied to the linked Supabase project; this file records the change in source control.
create table if not exists public.indexnow_submission_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  host text not null check (char_length(host) between 1 and 253),
  url_count integer not null check (url_count between 1 and 100),
  status text not null default 'reserved' check (status in ('reserved','accepted','failed')),
  response_code integer,
  response_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists indexnow_batches_user_created_idx on public.indexnow_submission_batches (user_id, created_at desc);
alter table public.indexnow_submission_batches enable row level security;
revoke all on public.indexnow_submission_batches from anon, authenticated;
grant select on public.indexnow_submission_batches to authenticated;
create policy "Users can view their own IndexNow batches" on public.indexnow_submission_batches for select to authenticated using ((select auth.uid()) = user_id);
create or replace function public.reserve_indexnow_batch(p_host text, p_url_count integer)
returns uuid language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_user uuid := auth.uid(); v_used integer := 0; v_id uuid; v_day_start timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_url_count is null or p_url_count < 1 or p_url_count > 100 then raise exception 'A batch must contain between 1 and 100 URLs'; end if;
  if p_host is null or char_length(p_host) < 1 or char_length(p_host) > 253 then raise exception 'Invalid host'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  select coalesce(sum(url_count), 0)::integer into v_used from public.indexnow_submission_batches where user_id = v_user and created_at >= v_day_start and status <> 'failed';
  if v_used + p_url_count > 100 then raise exception 'Daily IndexNow limit reached. You have used % of 100 URLs today.', v_used; end if;
  insert into public.indexnow_submission_batches (user_id, host, url_count) values (v_user, lower(p_host), p_url_count) returning id into v_id;
  return v_id;
end; $$;
create or replace function public.finish_indexnow_batch(p_batch_id uuid, p_status text, p_response_code integer, p_response_message text)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_status not in ('accepted','failed') then raise exception 'Invalid submission status'; end if;
  update public.indexnow_submission_batches set status = p_status, response_code = p_response_code, response_message = left(coalesce(p_response_message, ''), 500), completed_at = now()
  where id = p_batch_id and user_id = v_user and status = 'reserved';
  if not found then raise exception 'Submission batch not found or already completed'; end if;
end; $$;
revoke all on function public.reserve_indexnow_batch(text, integer) from public, anon;
revoke all on function public.finish_indexnow_batch(uuid, text, integer, text) from public, anon;
grant execute on function public.reserve_indexnow_batch(text, integer) to authenticated;
grant execute on function public.finish_indexnow_batch(uuid, text, integer, text) to authenticated;
