create or replace function private.has_course_entitlement(
  target_student_id uuid,
  target_course_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.courses c
    where c.id = target_course_id
      and (
        c.price = 0
        or exists (
          select 1
          from public.enrollments e
          where e.student_id = target_student_id
            and e.course_id = c.id
            and e.status = 'active'
        )
        or exists (
          select 1
          from public.payments p
          where p.student_id = target_student_id
            and p.course_id = c.id
            and p.status = 'approved'
        )
        or exists (
          select 1
          from public.subscriptions s
          where s.student_id = target_student_id
            and (s.course_id is null or s.course_id = c.id)
            and s.status = 'active'
            and (s.starts_at is null or s.starts_at <= now())
            and (s.expires_at is null or s.expires_at > now())
        )
      )
  );
$$;

revoke all on function private.has_course_entitlement(uuid, uuid)
  from public, anon, authenticated;
