create or replace function public.publish_announcement(
  target_title text,
  target_body text,
  target_grade_level text,
  target_profile_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
declare
  announcement_id uuid;
begin
  if not private.is_staff() then
    raise exception 'An active teacher account is required';
  end if;
  if length(trim(target_title)) not between 3 and 120
    or length(trim(target_body)) not between 3 and 4000
    or (target_grade_level is not null and target_grade_level not in ('first_secondary', 'second_secondary', 'third_secondary'))
    or (target_grade_level is not null and target_profile_id is not null) then
    raise exception 'Announcement details are invalid';
  end if;
  if target_profile_id is not null and not exists (
    select 1
    from public.profiles p
    join public.students s on s.profile_id = p.id
    where p.id = target_profile_id
      and p.role = 'student'
      and p.status = 'active'
  ) then
    raise exception 'The target must be an active student';
  end if;

  insert into public.announcements (
    title, body, grade_level, target_profile_ids, is_published, published_at, created_by
  )
  values (
    trim(target_title),
    trim(target_body),
    target_grade_level,
    case when target_profile_id is null then null else array[target_profile_id] end,
    true,
    now(),
    (select auth.uid())
  )
  returning id into announcement_id;

  insert into public.notifications (recipient_id, title, body, href)
  select p.id, trim(target_title), trim(target_body), '/notifications'
  from public.profiles p
  left join public.students s on s.profile_id = p.id
  where p.role = 'student'
    and p.status = 'active'
    and (target_profile_id is null or p.id = target_profile_id)
    and (target_grade_level is null or s.grade_level = target_grade_level);

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
  values (
    (select auth.uid()),
    'announcement_published',
    'announcement',
    announcement_id,
    jsonb_build_object(
      'grade_level', target_grade_level,
      'target_profile_id', target_profile_id
    )
  );
  return announcement_id;
end;
$$;

revoke all on function public.publish_announcement(text, text, text, uuid) from public, anon;
grant execute on function public.publish_announcement(text, text, text, uuid) to authenticated;

notify pgrst, 'reload schema';
