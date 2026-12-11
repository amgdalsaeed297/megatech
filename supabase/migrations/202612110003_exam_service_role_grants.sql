grant select, insert, update, delete
  on table public.exams
  to service_role;

grant select, insert, update, delete
  on table public.questions,
      public.question_keys,
      public.exam_attempts,
      public.exam_results,
      public.answers,
      public.answer_grades
  to service_role;

grant usage, select
  on all sequences in schema public
  to service_role;
