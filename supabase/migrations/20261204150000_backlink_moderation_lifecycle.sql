-- Extend moderation lifecycle: approved (accepted), published (public), removed (hidden), rejected.
alter table public.public_backlink_submissions
  drop constraint if exists public_backlink_submissions_status_check;
alter table public.public_backlink_submissions
  add constraint public_backlink_submissions_status_check
  check (status in ('pending','approved','published','removed','rejected'));
create index if not exists public_backlink_submissions_published_created
  on public.public_backlink_submissions (created_at desc) where status = 'published';
