create or replace function private.create_student_profile()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, phone, email, role, status)
  values (
    new.id,
    coalesce(nullif(metadata ->> 'full_name', ''), 'طالب جديد'),
    coalesce(nullif(new.phone, ''), nullif(metadata ->> 'phone', ''), ''),
    coalesce(nullif(new.email, ''), nullif(metadata ->> 'email', '')),
    'student',
    'pending'
  );

  insert into public.students (profile_id, parent_phone, grade_level)
  values (
    new.id,
    coalesce(nullif(metadata ->> 'parent_phone', ''), ''),
    coalesce(nullif(metadata ->> 'grade_level', ''), 'first_secondary')
  );
  return new;
end;
$$;
