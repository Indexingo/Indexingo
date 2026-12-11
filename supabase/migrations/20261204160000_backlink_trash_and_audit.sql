-- Backlink moderation trash, audit trail, and public visibility policy.
alter table public.public_backlink_submissions
  drop constraint if exists public_backlink_submissions_status_check;
alter table public.public_backlink_submissions
  add constraint public_backlink_submissions_status_check
  check (status in ('pending','approved','published','removed','rejected','trashed'));

drop policy if exists "Public can view approved backlink listings" on public.public_backlink_submissions;
drop policy if exists "Public can view published backlink listings" on public.public_backlink_submissions;
create policy "Public can view published backlink listings" on public.public_backlink_submissions
  for select to anon, authenticated using (status = 'published');

create table if not exists public.backlink_moderation_audit (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid,
  admin_email text not null,
  action text not null check (action in ('approved','published','unpublished','removed','trashed','restored','rejected','permanently_deleted')),
  previous_status text,
  new_status text,
  source_url text,
  target_url text,
  created_at timestamptz not null default now()
);
alter table public.backlink_moderation_audit enable row level security;
revoke all on public.backlink_moderation_audit from anon, authenticated;
create index if not exists backlink_moderation_audit_created on public.backlink_moderation_audit(created_at desc);
