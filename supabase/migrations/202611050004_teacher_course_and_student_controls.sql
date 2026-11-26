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
    raise exception 'Only a super administrator can change account role or status';
  end if;
  return new;
end;
$$;
