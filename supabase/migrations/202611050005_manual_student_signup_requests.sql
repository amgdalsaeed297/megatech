create table public.student_signup_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 3 and 100),
  phone text not null check (
    phone ~ '^\+20[1-9][0-9]{9}$'
    or phone ~ '^\+9715[024568][0-9]{7}$'
  ),
  parent_phone text not null check (
    parent_phone ~ '^\+20[1-9][0-9]{9}$'
    or parent_phone ~ '^\+9715[024568][0-9]{7}$'
  ),
  grade_level text not null check (
    grade_level in ('first_secondary', 'second_secondary', 'third_secondary')
  ),
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'rejected')
  ),
  auth_user_id uuid references auth.users (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index student_signup_requests_pending_phone_idx
  on public.student_signup_requests (phone)
  where status = 'pending';

alter table public.student_signup_requests enable row level security;

create policy "Anyone can submit a pending student signup request"
  on public.student_signup_requests for insert to anon, authenticated
  with check (
    status = 'pending'
    and auth_user_id is null
    and reviewed_by is null
    and reviewed_at is null
  );

create policy "Staff can view student signup requests"
  on public.student_signup_requests for select to authenticated
  using (private.is_staff());

grant insert on public.student_signup_requests to anon, authenticated;
grant select on public.student_signup_requests to authenticated;
grant select, insert, update, delete
  on public.profiles, public.students, public.student_signup_requests
  to service_role;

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
    case
      when new.email like '%@students.abo-anas.invalid' then null
      else coalesce(nullif(new.email, ''), nullif(metadata ->> 'email', ''))
    end,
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
