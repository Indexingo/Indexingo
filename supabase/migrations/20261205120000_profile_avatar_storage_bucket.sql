insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values('indexingo-avatars','indexingo-avatars',true,51200,array['image/webp','image/jpeg','image/png'])
on conflict(id) do update set public=true,file_size_limit=51200,allowed_mime_types=array['image/webp','image/jpeg','image/png'];
drop policy if exists "Public can view Indexingo avatars" on storage.objects;
create policy "Public can view Indexingo avatars" on storage.objects for select to anon,authenticated using(bucket_id='indexingo-avatars');
drop policy if exists "Users upload own Indexingo avatar" on storage.objects;
create policy "Users upload own Indexingo avatar" on storage.objects for insert to authenticated with check(bucket_id='indexingo-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text and (metadata->>'size')::bigint<=51200);
drop policy if exists "Users update own Indexingo avatar" on storage.objects;
create policy "Users update own Indexingo avatar" on storage.objects for update to authenticated using(bucket_id='indexingo-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text) with check(bucket_id='indexingo-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text and (metadata->>'size')::bigint<=51200);
drop policy if exists "Users delete own Indexingo avatar" on storage.objects;
create policy "Users delete own Indexingo avatar" on storage.objects for delete to authenticated using(bucket_id='indexingo-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
