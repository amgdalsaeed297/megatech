insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-covers',
  'course-covers',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Staff manage course cover images" on storage.objects;
create policy "Staff manage course cover images"
  on storage.objects for all to authenticated
  using (bucket_id = 'course-covers' and private.is_staff())
  with check (bucket_id = 'course-covers' and private.is_staff());
