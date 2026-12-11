-- Public backlink directory and moderation tables used by /admin/backlinks.
create table if not exists public.public_backlink_submissions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 source_url text not null,
 target_url text not null,
 anchor_text text,
 status text not null default 'pending' check(status in ('pending','approved','published','removed','rejected','trashed')),
 admin_note text,
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 unique(user_id,source_url,target_url)
);
create index if not exists public_backlink_submissions_published_created on public.public_backlink_submissions(created_at desc) where status='published';
create index if not exists public_backlink_submissions_status_created on public.public_backlink_submissions(status,created_at desc);
alter table public.public_backlink_submissions enable row level security;
drop policy if exists "Users can view own backlink submissions" on public.public_backlink_submissions;
create policy "Users can view own backlink submissions" on public.public_backlink_submissions for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Users can submit backlink URLs" on public.public_backlink_submissions;
create policy "Users can submit backlink URLs" on public.public_backlink_submissions for insert to authenticated with check ((select auth.uid())=user_id and status='pending');
drop policy if exists "Public can view published backlink listings" on public.public_backlink_submissions;
create policy "Public can view published backlink listings" on public.public_backlink_submissions for select to anon,authenticated using(status='published');
grant select on public.public_backlink_submissions to anon,authenticated;
grant insert,select on public.public_backlink_submissions to authenticated;
create table if not exists public.backlink_moderation_audit (
 id uuid primary key default gen_random_uuid(),
 submission_id uuid,
 admin_email text not null,
 action text not null check(action in ('approved','published','unpublished','removed','trashed','restored','rejected','permanently_deleted')),
 previous_status text,new_status text,source_url text,target_url text,
 created_at timestamptz not null default now()
);
alter table public.backlink_moderation_audit enable row level security;
revoke all on public.backlink_moderation_audit from anon,authenticated,public;
create index if not exists backlink_moderation_audit_created on public.backlink_moderation_audit(created_at desc);

grant update,delete on public.public_backlink_submissions to authenticated;
drop policy if exists "Admins can manage backlink submissions" on public.public_backlink_submissions;
create policy "Admins can manage backlink submissions" on public.public_backlink_submissions for all to authenticated using ((select public.is_indexingo_admin())) with check ((select public.is_indexingo_admin()));
grant insert on public.backlink_moderation_audit to authenticated;
drop policy if exists "Admins can insert backlink moderation audit" on public.backlink_moderation_audit;
create policy "Admins can insert backlink moderation audit" on public.backlink_moderation_audit for insert to authenticated with check ((select public.is_indexingo_admin()));
