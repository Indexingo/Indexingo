-- Keep the rich editor lightweight: store only small, validated metadata and CSS.
alter table public.public_backlink_submissions
  add column if not exists submission_data jsonb not null default '{}'::jsonb,
  add column if not exists content_css text;

alter table public.public_backlink_submissions
  drop constraint if exists public_backlink_submissions_submission_data_object_check;
alter table public.public_backlink_submissions
  add constraint public_backlink_submissions_submission_data_object_check
  check (jsonb_typeof(submission_data) = 'object');
