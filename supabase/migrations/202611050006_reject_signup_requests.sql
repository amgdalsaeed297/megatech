create or replace function public.reject_student_signup_request(target_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
begin
  if not private.is_staff() then
    raise exception 'Only staff can reject student signup requests';
  end if;

  update public.student_signup_requests
  set status = 'rejected',
      reviewed_at = now(),
      reviewed_by = (select auth.uid())
  where id = target_request_id
    and status = 'pending';

  if not found then
    raise exception 'Signup request not found or already reviewed';
  end if;
end;
$$;

revoke all on function public.reject_student_signup_request(uuid) from public, anon;
grant execute on function public.reject_student_signup_request(uuid) to authenticated;
