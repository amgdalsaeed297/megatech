drop policy if exists "Students can update their own basic profile"
  on public.profiles;

create or replace function private.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role = 'teacher'
      and status = 'active'
  );
$$;

drop policy if exists "Teachers can review student accounts"
  on public.profiles;
create policy "Teachers can review student accounts"
  on public.profiles for update to authenticated
  using (private.is_teacher() and role = 'student')
  with check (private.is_teacher() and role = 'student');

grant execute on function private.is_teacher() to authenticated;

create or replace function private.prevent_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or private.is_super_admin() then
    return new;
  end if;

  if private.is_teacher() then
    if old.role <> 'student'
       or new.role <> old.role
       or new.status not in ('active', 'suspended', 'rejected')
       or old.id is distinct from new.id
       or old.full_name is distinct from new.full_name
       or old.phone is distinct from new.phone
       or old.email is distinct from new.email
       or old.avatar_path is distinct from new.avatar_path
       or old.created_at is distinct from new.created_at then
      raise exception 'Teachers can only change the status of student accounts';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role or new.status is distinct from old.status then
    raise exception 'Only staff can change account role or status';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_privilege_guard on public.profiles;
create trigger profiles_privilege_guard before update on public.profiles
  for each row execute function private.prevent_privilege_escalation();
