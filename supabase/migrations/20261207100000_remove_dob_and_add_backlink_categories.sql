-- Remove date of birth from Indexingo profile storage as requested.
-- Keep all remaining private contact/address fields unchanged.
alter table public.profile_private_details
  drop column if exists date_of_birth;

-- Backlink submission taxonomy. Existing records remain categorized as "other".
alter table public.public_backlink_submissions
  add column if not exists backlink_category text not null default 'other';

alter table public.public_backlink_submissions
  drop constraint if exists public_backlink_submissions_category_check;

alter table public.public_backlink_submissions
  add constraint public_backlink_submissions_category_check
  check (backlink_category in (
    'editorial_outreach',
    'directories_profiles_communities',
    'media_brand_relationships',
    'placement_risk_based',
    'other'
  ));

create index if not exists public_backlink_submissions_category_status_created
  on public.public_backlink_submissions(backlink_category, status, created_at desc);
