grant usage on schema public to anon, authenticated;

grant insert on table public.student_signup_requests to anon, authenticated;
grant select on table public.student_signup_requests to authenticated;

alter table public.student_signup_requests enable row level security;

drop policy if exists "Anyone can submit a pending student signup request"
  on public.student_signup_requests;

create policy "Anyone can submit a pending student signup request"
  on public.student_signup_requests
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and auth_user_id is null
    and reviewed_by is null
    and reviewed_at is null
  );
