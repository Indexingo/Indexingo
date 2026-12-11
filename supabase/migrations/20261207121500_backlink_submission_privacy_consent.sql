-- Record affirmative notice acceptance for each community submission.
alter table public.public_backlink_submissions
  add column if not exists privacy_consent boolean not null default false,
  add column if not exists privacy_consent_at timestamptz,
  add column if not exists privacy_notice_version text;

alter table public.public_backlink_submissions
  drop constraint if exists public_backlink_submissions_privacy_consent_check;
alter table public.public_backlink_submissions
  add constraint public_backlink_submissions_privacy_consent_check
  check (privacy_consent = false or privacy_consent_at is not null);
