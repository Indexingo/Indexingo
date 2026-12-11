-- Rich backlink submissions with minimal storage footprint.
alter table public.public_backlink_submissions
  add column if not exists backlink_category text not null default 'other',
  add column if not exists backlink_type text,
  add column if not exists submission_content text,
  add column if not exists attachment_path text,
  add column if not exists attachment_name text,
  add column if not exists attachment_size_bytes integer,
  add column if not exists attachment_mime text,
  add column if not exists external_media_url text;

alter table public.public_backlink_submissions
  drop constraint if exists public_backlink_submissions_attachment_size_check;
alter table public.public_backlink_submissions
  add constraint public_backlink_submissions_attachment_size_check
  check (attachment_size_bytes is null or attachment_size_bytes between 1 and 307200);

alter table public.public_backlink_submissions
  drop constraint if exists public_backlink_submissions_attachment_owner_path_check;
alter table public.public_backlink_submissions
  add constraint public_backlink_submissions_attachment_owner_path_check
  check (attachment_path is null or split_part(attachment_path, '/', 1) = user_id::text);

alter table public.public_backlink_submissions
  drop constraint if exists public_backlink_submissions_content_size_check;
alter table public.public_backlink_submissions
  add constraint public_backlink_submissions_content_size_check
  check (submission_content is null or char_length(submission_content) <= 70000);

create index if not exists public_backlink_submissions_type_status_created
  on public.public_backlink_submissions(backlink_type, status, created_at desc);

-- Dedicated private bucket for backlink submission files. Do not shrink the
-- publishing engine's separate publishing-submissions bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'backlink-submissions',
  'backlink-submissions',
  false,
  307200,
  array[
    'image/webp','image/jpeg','image/png',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/wav'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = 307200,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users upload own backlink attachments" on storage.objects;
create policy "Users upload own backlink attachments"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'backlink-submissions' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users view own backlink attachments" on storage.objects;
create policy "Users view own backlink attachments"
  on storage.objects for select to authenticated
  using (bucket_id = 'backlink-submissions' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Admins view backlink attachments" on storage.objects;
create policy "Admins view backlink attachments"
  on storage.objects for select to authenticated
  using (bucket_id = 'backlink-submissions' and (select public.is_indexingo_admin()));

drop policy if exists "Users delete own backlink attachments" on storage.objects;
create policy "Users delete own backlink attachments"
  on storage.objects for delete to authenticated
  using (bucket_id = 'backlink-submissions' and (storage.foldername(name))[1] = (select auth.uid())::text);
