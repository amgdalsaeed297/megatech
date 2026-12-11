create policy "Students start their own exam attempts"
  on public.exam_attempts for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and status = 'in_progress'
    and private.is_active_student()
    and exists (
      select 1
      from public.exams e
      where e.id = exam_id
        and e.is_published
        and private.can_access_course(e.course_id)
        and (e.available_from is null or e.available_from <= now())
        and (e.available_until is null or e.available_until >= now())
    )
    and (
      select count(*)
      from public.exam_attempts existing
      where existing.exam_id = exam_attempts.exam_id
        and existing.student_id = (select auth.uid())
    ) < (
      select e.attempt_limit
      from public.exams e
      where e.id = exam_attempts.exam_id
    )
  );

create or replace function public.submit_exam_attempt(target_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  target_attempt public.exam_attempts%rowtype;
  target_exam public.exams%rowtype;
  total_score numeric(8, 2) := 0;
  answer_row record;
  correct_answer jsonb;
  question_points numeric(8, 2);
begin
  select * into target_attempt
  from public.exam_attempts
  where id = target_attempt_id;

  if target_attempt.id is null then
    raise exception 'الاختبار غير موجود.';
  end if;
  if target_attempt.student_id <> (select auth.uid()) then
    raise exception 'لا تملك صلاحية تسليم هذا الاختبار.';
  end if;
  if target_attempt.status <> 'in_progress' then
    select * into target_exam from public.exams where id = target_attempt.exam_id;
    return jsonb_build_object('score', (
      select r.score from public.exam_results r where r.attempt_id = target_attempt.id
    ), 'attempt_id', target_attempt.id);
  end if;

  select * into target_exam
  from public.exams
  where id = target_attempt.exam_id;

  if target_exam.available_until is not null and target_exam.available_until < now() then
    raise exception 'انتهت مدة الاختبار.';
  end if;
  if target_attempt.started_at + make_interval(mins => target_exam.duration_minutes) < now() then
    raise exception 'انتهى وقت الاختبار.';
  end if;

  for answer_row in
    select a.id as answer_id, a.answer, q.points
    from public.answers a
    join public.questions q on q.id = a.question_id
    left join public.question_keys k on k.question_id = q.id
    where a.attempt_id = target_attempt.id
  loop
    correct_answer := (
      select k.correct_answer
      from public.question_keys k
      where k.question_id = (
        select a.question_id
        from public.answers a
        where a.id = answer_row.answer_id
      )
    );
    question_points := answer_row.points;

    if correct_answer is not null and answer_row.answer = correct_answer then
      total_score := total_score + question_points;
    end if;

    insert into public.answer_grades (answer_id, auto_score)
    values (
      answer_row.answer_id,
      case
        when correct_answer is not null and answer_row.answer = correct_answer then question_points
        else 0
      end
    )
    on conflict (answer_id) do update
      set auto_score = excluded.auto_score;
  end loop;

  update public.exam_attempts
  set status = 'submitted', submitted_at = now()
  where id = target_attempt.id;

  insert into public.exam_results (
    attempt_id,
    score,
    feedback,
    published_at,
    graded_by,
    graded_at
  )
  values (
    target_attempt.id,
    total_score,
    'تم تصحيح الاختبار تلقائيًا.',
    now(),
    null,
    now()
  )
  on conflict (attempt_id) do update
    set score = excluded.score,
        published_at = now(),
        graded_at = now();

  return jsonb_build_object('score', total_score, 'attempt_id', target_attempt.id);
end;
$$;

revoke all on function public.submit_exam_attempt(uuid) from public;
grant execute on function public.submit_exam_attempt(uuid) to authenticated;
