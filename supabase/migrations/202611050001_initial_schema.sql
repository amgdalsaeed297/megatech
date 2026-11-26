create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;

create type public.profile_role as enum ('super_admin', 'teacher', 'student');
create type public.account_status as enum ('pending', 'active', 'suspended', 'rejected');
create type public.course_status as enum ('draft', 'published', 'archived');
create type public.enrollment_status as enum ('pending', 'active', 'revoked');
create type public.question_type as enum ('multiple_choice', 'true_false', 'mathematical', 'written');
create type public.attempt_status as enum ('in_progress', 'submitted', 'graded');
create type public.payment_status as enum ('pending', 'approved', 'rejected', 'refunded');
create type public.payment_method as enum ('vodafone_cash', 'instapay', 'online_gateway');
create type public.subscription_status as enum ('pending', 'active', 'expired', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text not null unique,
  email text,
  avatar_path text,
  role public.profile_role not null default 'student',
  status public.account_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.students (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  parent_phone text not null,
  grade_level text not null check (grade_level in ('beginner', 'intermediate', 'advanced')),
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'programming' check (
    category in ('programming', 'robotics', 'artificial_intelligence')
  ),
  grade_level text not null check (grade_level in ('beginner', 'intermediate', 'advanced')),
  cover_path text,
  price numeric(10, 2) not null default 0 check (price >= 0),
  status public.course_status not null default 'draft',
  is_public boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.course_sections (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (course_id, position)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.course_sections (id) on delete cascade,
  title text not null,
  description text not null default '',
  video_path text,
  scheduled_at timestamptz,
  is_published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (section_id, position)
);

create table public.lesson_attachments (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  title text not null,
  storage_path text not null unique,
  content_type text not null,
  created_at timestamptz not null default now()
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  status public.enrollment_status not null default 'pending',
  enrolled_at timestamptz not null default now(),
  unique (student_id, course_id)
);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  description text not null default '',
  duration_minutes integer not null check (duration_minutes between 1 and 600),
  attempt_limit integer not null default 1 check (attempt_limit > 0),
  randomize_questions boolean not null default false,
  questions_per_attempt integer check (questions_per_attempt is null or questions_per_attempt > 0),
  available_from timestamptz,
  available_until timestamptz,
  results_visible boolean not null default false,
  is_published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (available_until is null or available_from is null or available_until > available_from)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  question_type public.question_type not null,
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  points numeric(8, 2) not null default 1 check (points > 0),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (exam_id, position)
);

create table public.question_keys (
  question_id uuid primary key references public.questions (id) on delete cascade,
  correct_answer jsonb,
  grading_notes text
);

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  status public.attempt_status not null default 'in_progress',
  question_order uuid[] not null default '{}',
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  unique (exam_id, student_id, id)
);

create table public.exam_results (
  attempt_id uuid primary key references public.exam_attempts (id) on delete cascade,
  score numeric(8, 2) not null check (score >= 0),
  feedback text,
  published_at timestamptz,
  graded_by uuid references public.profiles (id) on delete set null,
  graded_at timestamptz not null default now()
);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  answer jsonb,
  updated_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create table public.answer_grades (
  answer_id uuid primary key references public.answers (id) on delete cascade,
  auto_score numeric(8, 2) not null default 0 check (auto_score >= 0),
  manual_score numeric(8, 2) check (manual_score is null or manual_score >= 0),
  feedback text
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  description text not null default '',
  attachment_path text,
  deadline timestamptz,
  max_score numeric(8, 2) not null default 100 check (max_score > 0),
  is_published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  answer_text text,
  attachment_path text,
  submitted_at timestamptz not null default now(),
  score numeric(8, 2),
  feedback text,
  graded_by uuid references public.profiles (id) on delete set null,
  graded_at timestamptz,
  unique (assignment_id, student_id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  amount numeric(10, 2) not null check (amount > 0),
  currency text not null default 'EGP' check (currency = 'EGP'),
  method public.payment_method not null,
  status public.payment_status not null default 'pending',
  transaction_reference text,
  receipt_path text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid references public.courses (id) on delete cascade,
  payment_id uuid references public.payments (id) on delete set null,
  status public.subscription_status not null default 'pending',
  starts_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at is null or starts_at is null or expires_at > starts_at)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  grade_level text check (grade_level in ('beginner', 'intermediate', 'advanced')),
  target_profile_ids uuid[],
  is_published boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.lesson_progress (
  student_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index courses_grade_status_idx on public.courses (grade_level, status);
create index sections_course_position_idx on public.course_sections (course_id, position);
create index lessons_section_position_idx on public.lessons (section_id, position);
create index enrollments_student_status_idx on public.enrollments (student_id, status);
create index exams_course_publish_idx on public.exams (course_id, is_published);
create index attempts_student_exam_idx on public.exam_attempts (student_id, exam_id);
create index payments_student_status_idx on public.payments (student_id, status);
create index notifications_recipient_created_idx on public.notifications (recipient_id, created_at desc);
create index profiles_status_created_idx on public.profiles (status, created_at desc);

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role in ('super_admin', 'teacher')
      and status = 'active'
  );
$$;

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role = 'super_admin'
      and status = 'active'
  );
$$;

create or replace function private.is_active_student()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role = 'student'
      and status = 'active'
  );
$$;

create or replace function private.current_student_grade()
returns text
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select s.grade_level
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.profile_id = (select auth.uid())
    and p.status = 'active';
$$;

create or replace function private.has_course_entitlement(target_student_id uuid, target_course_id uuid)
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
          select 1 from public.payments p
          where p.student_id = target_student_id
            and p.course_id = c.id
            and p.status = 'approved'
        )
        or exists (
          select 1 from public.subscriptions s
          where s.student_id = target_student_id
            and (s.course_id is null or s.course_id = c.id)
            and s.status = 'active'
            and (s.starts_at is null or s.starts_at <= now())
            and (s.expires_at is null or s.expires_at > now())
        )
      )
  );
$$;

create or replace function private.can_access_course(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select private.is_staff() or (
    private.is_active_student()
    and exists (
      select 1
      from public.enrollments e
      join public.courses c on c.id = e.course_id
      where e.course_id = target_course_id
        and e.student_id = (select auth.uid())
        and e.status = 'active'
        and c.status = 'published'
        and c.grade_level = private.current_student_grade()
        and private.has_course_entitlement((select auth.uid()), target_course_id)
    )
  );
$$;

create or replace function private.can_access_course_path(object_path text)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select private.is_staff() or (
    private.is_active_student()
    and exists (
      select 1
      from public.enrollments e
      join public.courses c on c.id = e.course_id
      where e.course_id::text = split_part(object_path, '/', 1)
        and e.student_id = (select auth.uid())
        and e.status = 'active'
        and c.status = 'published'
        and c.grade_level = private.current_student_grade()
        and private.has_course_entitlement((select auth.uid()), c.id)
    )
  );
$$;

create or replace function private.can_access_submission_path(object_path text)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select private.is_staff() or (
    private.is_active_student()
    and split_part(object_path, '/', 1) = (select auth.uid())::text
    and exists (
      select 1
      from public.submissions s
      where s.student_id = (select auth.uid())
        and s.assignment_id::text = split_part(object_path, '/', 2)
    )
  );
$$;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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
    coalesce(new.phone, ''),
    nullif(metadata ->> 'email', ''),
    'student',
    'pending'
  );

  insert into public.students (profile_id, parent_phone, grade_level)
  values (
    new.id,
    coalesce(nullif(metadata ->> 'parent_phone', ''), ''),
    coalesce(nullif(metadata ->> 'grade_level', ''), 'beginner')
  );
  return new;
end;
$$;

create or replace function private.prevent_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
begin
  if (new.role is distinct from old.role or new.status is distinct from old.status)
     and coalesce(auth.role(), '') <> 'service_role'
     and not private.is_super_admin() then
    raise exception 'Only a super administrator can change account role or status';
  end if;
  return new;
end;
$$;

create or replace function private.guard_exam_attempt()
returns trigger
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
declare
  exam_record public.exams%rowtype;
  previous_attempts integer;
begin
  if coalesce(auth.role(), '') = 'service_role' or private.is_staff() then
    return new;
  end if;
  if new.student_id <> (select auth.uid()) or not private.is_active_student() then
    raise exception 'An active student can only manage their own attempts';
  end if;

  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(
      hashtextextended(new.exam_id::text || ':' || new.student_id::text, 0)
    );
    select * into exam_record
    from public.exams e
    where e.id = new.exam_id
      and e.is_published
      and private.can_access_course(e.course_id)
      and (e.available_from is null or e.available_from <= now())
      and (e.available_until is null or e.available_until > now());
    if not found then
      raise exception 'This exam is not currently available';
    end if;
    select count(*) into previous_attempts
    from public.exam_attempts a
    where a.exam_id = new.exam_id and a.student_id = new.student_id;
    if previous_attempts >= exam_record.attempt_limit then
      raise exception 'The exam attempt limit has been reached';
    end if;
    if new.status <> 'in_progress' or new.submitted_at is not null then
      raise exception 'A new exam attempt must start in progress';
    end if;
    new.started_at := now();
    if cardinality(new.question_order) = 0
      or cardinality(new.question_order) > (
        select count(*) from public.questions q where q.exam_id = new.exam_id
      )
      or exists (
        select 1
        from unnest(new.question_order) as selected(selected_question)
        where not exists (
          select 1 from public.questions q
          where q.id = selected.selected_question and q.exam_id = new.exam_id
        )
      )
      or cardinality(new.question_order) <> (
        select count(distinct selected.selected_question)
        from unnest(new.question_order) as selected(selected_question)
      ) then
      raise exception 'The selected exam questions are invalid';
    end if;
    return new;
  end if;

  if old.status <> 'in_progress'
    or new.exam_id is distinct from old.exam_id
    or new.student_id is distinct from old.student_id
    or new.question_order is distinct from old.question_order
    or new.started_at is distinct from old.started_at
    or new.status not in ('in_progress', 'submitted') then
    raise exception 'This exam attempt cannot be changed';
  end if;
  if new.status = 'submitted' then
    select * into exam_record from public.exams where id = old.exam_id;
    if not private.can_access_course(exam_record.course_id)
      or new.submitted_at is null
      or new.submitted_at < old.started_at
      or new.submitted_at < now() - interval '30 seconds'
      or new.submitted_at > now() + interval '30 seconds'
      or new.submitted_at > old.started_at + make_interval(mins => exam_record.duration_minutes) + interval '30 seconds'
      or (exam_record.available_until is not null and new.submitted_at > exam_record.available_until + interval '30 seconds') then
      raise exception 'The exam submission time is invalid';
    end if;
  elsif new.submitted_at is distinct from old.submitted_at then
    raise exception 'An in-progress attempt cannot set a submission time';
  end if;
  return new;
end;
$$;

create or replace function private.guard_student_submission()
returns trigger
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
declare
  assignment_record public.assignments%rowtype;
begin
  if coalesce(auth.role(), '') = 'service_role' or private.is_staff() then
    return new;
  end if;
  if new.student_id <> (select auth.uid())
    or new.score is not null
    or new.feedback is not null
    or new.graded_by is not null
    or new.graded_at is not null then
    raise exception 'Students cannot set or change grading data';
  end if;
  select * into assignment_record
  from public.assignments a
  where a.id = new.assignment_id
    and a.is_published
    and private.can_access_course(a.course_id);
  if not found then
    raise exception 'This assignment is not available to the student';
  end if;
  if assignment_record.deadline is not null and assignment_record.deadline <= now() then
    raise exception 'The assignment deadline has passed';
  end if;
  return new;
end;
$$;

create or replace function public.start_exam(target_exam_id uuid)
returns table (
  attempt_id uuid,
  question_order uuid[],
  started_at timestamptz,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
declare
  exam_record public.exams%rowtype;
  selected_questions uuid[];
  attempts_taken integer;
  new_attempt public.exam_attempts%rowtype;
begin
  if (select auth.uid()) is null or not private.is_active_student() then
    raise exception 'An active student account is required to start an exam';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(target_exam_id::text || ':' || (select auth.uid())::text, 0)
  );
  select * into exam_record
  from public.exams e
  where e.id = target_exam_id
    and e.is_published
    and private.can_access_course(e.course_id)
    and (e.available_from is null or e.available_from <= now())
    and (e.available_until is null or e.available_until > now());
  if not found then
    raise exception 'This exam is not currently available';
  end if;

  select count(*) into attempts_taken
  from public.exam_attempts a
  where a.exam_id = target_exam_id
    and a.student_id = (select auth.uid());
  if attempts_taken >= exam_record.attempt_limit then
    raise exception 'The exam attempt limit has been reached';
  end if;

  select array_agg(q.id order by
    case when exam_record.randomize_questions then random() end,
    q.position
  )
  into selected_questions
  from (
    select question.id, question.position
    from public.questions question
    where question.exam_id = target_exam_id
    order by
      case when exam_record.randomize_questions then random() end,
      question.position
    limit exam_record.questions_per_attempt
  ) q;
  if coalesce(cardinality(selected_questions), 0) = 0 then
    raise exception 'This exam does not have any questions';
  end if;

  insert into public.exam_attempts (exam_id, student_id, question_order)
  values (target_exam_id, (select auth.uid()), selected_questions)
  returning * into new_attempt;

  return query
  select
    new_attempt.id,
    new_attempt.question_order,
    new_attempt.started_at,
    least(
      new_attempt.started_at + make_interval(mins => exam_record.duration_minutes),
      exam_record.available_until
    );
end;
$$;

create or replace function public.review_course_payment(
  target_payment_id uuid,
  approve_payment boolean
)
returns void
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
declare
  payment_record public.payments%rowtype;
  course_record public.courses%rowtype;
begin
  if not private.is_super_admin() then
    raise exception 'An active super administrator is required';
  end if;

  select * into payment_record
  from public.payments p
  where p.id = target_payment_id
  for update;
  if not found or payment_record.status <> 'pending' or payment_record.course_id is null then
    raise exception 'This payment is not available for review';
  end if;

  if approve_payment then
    select * into course_record
    from public.courses c
    where c.id = payment_record.course_id;
    if not found or course_record.status <> 'published' or course_record.price <= 0 then
      raise exception 'The course is no longer available for payment';
    end if;
    if not exists (
      select 1
      from public.profiles p
      join public.students s on s.profile_id = p.id
      where p.id = payment_record.student_id
        and p.role = 'student'
        and p.status = 'active'
        and s.grade_level = course_record.grade_level
    ) then
      raise exception 'The student account is inactive or is not in this course grade';
    end if;
  end if;

  update public.payments
  set status = case when approve_payment then 'approved'::public.payment_status else 'rejected'::public.payment_status end,
      reviewed_by = (select auth.uid()),
      reviewed_at = now()
  where id = target_payment_id;

  if approve_payment then
    insert into public.subscriptions (student_id, course_id, payment_id, status, starts_at)
    values (payment_record.student_id, payment_record.course_id, payment_record.id, 'active', now())
    on conflict do nothing;

    insert into public.enrollments (student_id, course_id, status)
    values (payment_record.student_id, payment_record.course_id, 'active')
    on conflict (student_id, course_id)
    do update set status = 'active';

    insert into public.notifications (recipient_id, title, body, href)
    values (
      payment_record.student_id,
      'تم تأكيد الدفع',
      'تمت الموافقة على الدفع وأصبحت الدورة متاحة لحسابك.',
      '/courses/' || payment_record.course_id::text
    );
    insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
    values ((select auth.uid()), 'payment_approved', 'payment', payment_record.id, jsonb_build_object('student_id', payment_record.student_id, 'course_id', payment_record.course_id));
  else
    insert into public.notifications (recipient_id, title, body)
    values (
      payment_record.student_id,
      'تحديث طلب الدفع',
      'تعذر اعتماد إثبات الدفع. يرجى مراجعة إدارة المنصة.'
    );
    insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
    values ((select auth.uid()), 'payment_rejected', 'payment', payment_record.id, jsonb_build_object('student_id', payment_record.student_id));
  end if;
end;
$$;

create or replace function public.publish_announcement(
  target_title text,
  target_body text,
  target_grade_level text default null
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
    or (target_grade_level is not null and target_grade_level not in ('beginner', 'intermediate', 'advanced')) then
    raise exception 'Announcement details are invalid';
  end if;

  insert into public.announcements (
    title, body, grade_level, is_published, published_at, created_by
  )
  values (
    trim(target_title), trim(target_body), target_grade_level, true, now(), (select auth.uid())
  )
  returning id into announcement_id;

  insert into public.notifications (recipient_id, title, body, href)
  select p.id, trim(target_title), trim(target_body), '/notifications'
  from public.profiles p
  left join public.students s on s.profile_id = p.id
  where p.role = 'student'
    and p.status = 'active'
    and (target_grade_level is null or s.grade_level = target_grade_level);

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
  values (
    (select auth.uid()),
    'announcement_published',
    'announcement',
    announcement_id,
    jsonb_build_object('grade_level', target_grade_level)
  );
  return announcement_id;
end;
$$;

create or replace function public.bootstrap_first_super_admin(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'This operation requires the service role';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('bootstrap_first_super_admin', 0));
  if exists (select 1 from public.profiles where role = 'super_admin') then
    raise exception 'A super administrator has already been created';
  end if;

  update public.profiles
  set role = 'super_admin', status = 'active'
  where id = target_user_id and role = 'student' and status = 'pending';
  if not found then
    raise exception 'The new administrator profile is missing or not pending';
  end if;

  delete from public.students where profile_id = target_user_id;
end;
$$;

revoke all on function public.bootstrap_first_super_admin(uuid) from public, anon, authenticated;
grant execute on function public.bootstrap_first_super_admin(uuid) to service_role;
revoke all on function public.start_exam(uuid) from public, anon;
grant execute on function public.start_exam(uuid) to authenticated;
revoke all on function public.review_course_payment(uuid, boolean) from public, anon;
grant execute on function public.review_course_payment(uuid, boolean) to authenticated;
revoke all on function public.publish_announcement(text, text, text) from public, anon;
grant execute on function public.publish_announcement(text, text, text) to authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.create_student_profile();

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger profiles_privilege_guard before update on public.profiles
  for each row execute function private.prevent_privilege_escalation();
create trigger courses_updated_at before update on public.courses
  for each row execute function private.set_updated_at();
create trigger lessons_updated_at before update on public.lessons
  for each row execute function private.set_updated_at();
create trigger exam_attempt_guard
  before insert or update on public.exam_attempts
  for each row execute function private.guard_exam_attempt();
create trigger student_submission_guard
  before insert on public.submissions
  for each row execute function private.guard_student_submission();

revoke all on schema private from public, anon;
revoke all on function private.has_course_entitlement(uuid, uuid) from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_staff() to authenticated;
grant execute on function private.is_super_admin() to authenticated;
grant execute on function private.is_active_student() to authenticated;
grant execute on function private.current_student_grade() to authenticated;
grant execute on function private.can_access_course(uuid) to authenticated;
grant execute on function private.can_access_course_path(text) to authenticated;
grant execute on function private.can_access_submission_path(text) to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.courses to anon;
grant usage, select on all sequences in schema public to authenticated;

alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.courses enable row level security;
alter table public.course_sections enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_attachments enable row level security;
alter table public.enrollments enable row level security;
alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.question_keys enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_results enable row level security;
alter table public.answers enable row level security;
alter table public.answer_grades enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.payments enable row level security;
alter table public.subscriptions enable row level security;
alter table public.notifications enable row level security;
alter table public.announcements enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.activity_logs enable row level security;

create policy "Profiles are visible to their owner and staff"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_staff());
create policy "Students can update their own basic profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
create policy "Super admins can update profiles"
  on public.profiles for update to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

create policy "Students are visible to their owner and staff"
  on public.students for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_staff());
create policy "Super admins manage student records"
  on public.students for all to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

create policy "Published public courses are visible to everyone"
  on public.courses for select to anon, authenticated
  using (status = 'published' and is_public);
create policy "Enrolled students and staff can view courses"
  on public.courses for select to authenticated
  using (private.can_access_course(id));
create policy "Staff manage courses"
  on public.courses for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Authorized users view course sections"
  on public.course_sections for select to authenticated
  using (private.can_access_course(course_id));
create policy "Staff manage course sections"
  on public.course_sections for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Authorized users view published lessons"
  on public.lessons for select to authenticated
  using (
    is_published
    and exists (
      select 1 from public.course_sections s
      where s.id = section_id and private.can_access_course(s.course_id)
    )
  );
create policy "Staff manage lessons"
  on public.lessons for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Authorized users view lesson attachments"
  on public.lesson_attachments for select to authenticated
  using (
    exists (
      select 1
      from public.lessons l
      join public.course_sections s on s.id = l.section_id
      where l.id = lesson_id and l.is_published and private.can_access_course(s.course_id)
    )
  );
create policy "Staff manage lesson attachments"
  on public.lesson_attachments for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Students view their enrollments and staff view all"
  on public.enrollments for select to authenticated
  using (student_id = (select auth.uid()) or private.is_staff());
create policy "Students request their own enrollments"
  on public.enrollments for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and private.is_active_student()
    and status = 'pending'
    and exists (
      select 1 from public.courses c
      where c.id = course_id
        and c.status = 'published'
        and c.is_public
        and c.price = 0
        and c.grade_level = private.current_student_grade()
    )
  );
create policy "Staff manage enrollments"
  on public.enrollments for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Enrolled users view published exams"
  on public.exams for select to authenticated
  using (is_published and private.can_access_course(course_id));
create policy "Staff manage exams"
  on public.exams for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Enrolled users view published exam questions"
  on public.questions for select to authenticated
  using (
    exists (
      select 1 from public.exams e
      where e.id = exam_id and e.is_published and private.can_access_course(e.course_id)
    )
  );
create policy "Staff manage questions"
  on public.questions for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());
create policy "Only staff can access answer keys"
  on public.question_keys for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Students view their attempts and staff view all"
  on public.exam_attempts for select to authenticated
  using (student_id = (select auth.uid()) or private.is_staff());
create policy "Students update their in-progress attempts"
  on public.exam_attempts for update to authenticated
  using (student_id = (select auth.uid()) and status = 'in_progress')
  with check (student_id = (select auth.uid()));
create policy "Staff manage exam attempts"
  on public.exam_attempts for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());
create policy "Students view published results and staff view all"
  on public.exam_results for select to authenticated
  using (
    private.is_staff()
    or (
      published_at is not null
      and exists (
        select 1
        from public.exam_attempts a
        join public.exams e on e.id = a.exam_id
        where a.id = attempt_id
          and a.student_id = (select auth.uid())
          and e.results_visible
      )
    )
  );
create policy "Staff manage exam results"
  on public.exam_results for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Students view their answers and staff view all"
  on public.answers for select to authenticated
  using (
    private.is_staff()
    or exists (
      select 1 from public.exam_attempts a
      where a.id = attempt_id and a.student_id = (select auth.uid())
    )
  );
create policy "Students submit answers to their in-progress attempts"
  on public.answers for insert to authenticated
  with check (
    exists (
      select 1 from public.exam_attempts a
      where a.id = attempt_id
        and a.student_id = (select auth.uid())
        and a.status = 'in_progress'
        and private.is_active_student()
        and exists (
          select 1 from public.exams e
          where e.id = a.exam_id and private.can_access_course(e.course_id)
        )
        and question_id = any(a.question_order)
        and exists (
          select 1 from public.questions q
          where q.id = question_id and q.exam_id = a.exam_id
        )
    )
  );
create policy "Students edit answers to their in-progress attempts"
  on public.answers for update to authenticated
  using (
    exists (
      select 1 from public.exam_attempts a
      where a.id = attempt_id
        and a.student_id = (select auth.uid())
        and a.status = 'in_progress'
        and private.is_active_student()
        and exists (
          select 1 from public.exams e
          where e.id = a.exam_id and private.can_access_course(e.course_id)
        )
        and question_id = any(a.question_order)
        and exists (
          select 1 from public.questions q
          where q.id = question_id and q.exam_id = a.exam_id
        )
    )
  )
  with check (
    exists (
      select 1 from public.exam_attempts a
      where a.id = attempt_id
        and a.student_id = (select auth.uid())
        and a.status = 'in_progress'
        and private.is_active_student()
        and exists (
          select 1 from public.exams e
          where e.id = a.exam_id and private.can_access_course(e.course_id)
        )
        and question_id = any(a.question_order)
        and exists (
          select 1 from public.questions q
          where q.id = question_id and q.exam_id = a.exam_id
        )
    )
  );
create policy "Staff manage answers"
  on public.answers for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());
create policy "Students view published answer grades and staff view all"
  on public.answer_grades for select to authenticated
  using (
    private.is_staff()
    or (
      exists (
        select 1
        from public.answers a
        join public.exam_attempts attempt on attempt.id = a.attempt_id
        join public.exams e on e.id = attempt.exam_id
        where a.id = answer_id
          and attempt.student_id = (select auth.uid())
          and e.results_visible
      )
    )
  );
create policy "Staff manage answer grades"
  on public.answer_grades for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Enrolled users view assignments"
  on public.assignments for select to authenticated
  using (is_published and private.can_access_course(course_id));
create policy "Staff manage assignments"
  on public.assignments for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());
create policy "Students view their submissions and staff view all"
  on public.submissions for select to authenticated
  using (student_id = (select auth.uid()) or private.is_staff());
create policy "Students submit their own work"
  on public.submissions for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and private.is_active_student()
    and exists (
      select 1 from public.assignments a
      where a.id = assignment_id and a.is_published and private.can_access_course(a.course_id)
    )
  );
create policy "Staff manage submissions"
  on public.submissions for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Students view their payments and staff view all"
  on public.payments for select to authenticated
  using (student_id = (select auth.uid()) or private.is_staff());
create policy "Students create their own pending payments"
  on public.payments for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and private.is_active_student()
    and status = 'pending'
    and course_id is not null
    and exists (
      select 1 from public.courses c
      where c.id = course_id
        and c.status = 'published'
        and c.is_public
        and c.price > 0
        and c.price = amount
        and c.grade_level = private.current_student_grade()
    )
  );
create policy "Staff manage payments"
  on public.payments for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());
create policy "Students view their subscriptions and staff view all"
  on public.subscriptions for select to authenticated
  using (student_id = (select auth.uid()) or private.is_staff());
create policy "Staff manage subscriptions"
  on public.subscriptions for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Recipients view and mark their notifications"
  on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));
create policy "Recipients update their notifications"
  on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));
create policy "Staff manage notifications"
  on public.notifications for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Students view relevant published announcements"
  on public.announcements for select to authenticated
  using (
    is_published
    and (
      private.is_staff()
      or (
        private.is_active_student()
        and (
          (target_profile_ids is null and grade_level is null)
          or (
            target_profile_ids is not null
            and (select auth.uid()) = any(target_profile_ids)
          )
          or (
            target_profile_ids is null
            and grade_level = private.current_student_grade()
          )
        )
      )
    )
  );
create policy "Staff manage announcements"
  on public.announcements for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

create policy "Students manage their lesson progress"
  on public.lesson_progress for all to authenticated
  using (student_id = (select auth.uid()) and private.is_active_student())
  with check (
    student_id = (select auth.uid())
    and private.is_active_student()
    and exists (
      select 1 from public.lessons l
      join public.course_sections s on s.id = l.section_id
      where l.id = lesson_id
        and l.is_published
        and private.can_access_course(s.course_id)
    )
  );
create policy "Staff view lesson progress"
  on public.lesson_progress for select to authenticated
  using (private.is_staff());

create policy "Staff view activity logs"
  on public.activity_logs for select to authenticated
  using (private.is_staff());
create policy "Authenticated users append their own activity logs"
  on public.activity_logs for insert to authenticated
  with check (actor_id = (select auth.uid()));

insert into storage.buckets (id, name, public)
values ('course-materials', 'course-materials', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('student-submissions', 'student-submissions', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-receipts',
  'payment-receipts',
  false,
  15728640,
  array['application/pdf', 'image/jpeg', 'image/png']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

update storage.buckets
set public = false,
    file_size_limit = 104857600,
    allowed_mime_types = array['video/mp4', 'video/webm', 'application/pdf']::text[]
where id = 'course-materials';

update storage.buckets
set public = false,
    file_size_limit = 15728640,
    allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png']::text[]
where id = 'student-submissions';

create policy "Staff manage course files"
  on storage.objects for all to authenticated
  using (bucket_id = 'course-materials' and private.is_staff())
  with check (bucket_id = 'course-materials' and private.is_staff());
create policy "Enrolled students read course files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'course-materials'
    and private.can_access_course_path(name)
  );
create policy "Students upload their own assignment files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'student-submissions'
    and private.is_active_student()
    and split_part(name, '/', 1) = (select auth.uid())::text
    and exists (
      select 1
      from public.assignments a
      where a.id::text = split_part(name, '/', 2)
        and a.is_published
        and private.can_access_course(a.course_id)
        and (a.deadline is null or a.deadline > now())
    )
  );
create policy "Students and staff read authorized assignment files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'student-submissions'
    and private.can_access_submission_path(name)
  );
create policy "Staff manage assignment files"
  on storage.objects for all to authenticated
  using (bucket_id = 'student-submissions' and private.is_staff())
  with check (bucket_id = 'student-submissions' and private.is_staff());

create policy "Students upload their own payment receipts"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-receipts'
    and private.is_active_student()
    and split_part(name, '/', 1) = (select auth.uid())::text
    and split_part(name, '/', 2) = 'payments'
  );
create policy "Students and staff read payment receipts"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-receipts'
    and (private.is_staff() or split_part(name, '/', 1) = (select auth.uid())::text)
  );
create policy "Staff manage payment receipts"
  on storage.objects for all to authenticated
  using (bucket_id = 'payment-receipts' and private.is_staff())
  with check (bucket_id = 'payment-receipts' and private.is_staff());
