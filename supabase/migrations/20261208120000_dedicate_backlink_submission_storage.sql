-- Preserve the existing publishing engine bucket and isolate backlink uploads.
update storage.buckets
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = array[
      'image/jpeg','image/png','image/webp','image/gif',
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ]
where id = 'publishing-submissions';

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
