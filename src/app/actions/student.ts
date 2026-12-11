"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function submitExamAttempt(formData: FormData) {
  const parsed = z.object({
    exam_id: z.uuid(),
    attempt_id: z.uuid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("بيانات تسليم الاختبار غير صالحة.");

  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "student" || profile.status !== "active") redirect("/pending");

  const supabase = await createSupabaseServerClient();
  const { data: attempt, error: attemptError } = await supabase
    .from("exam_attempts")
    .select("id, exam_id, student_id, status, started_at")
    .eq("id", parsed.data.attempt_id)
    .eq("exam_id", parsed.data.exam_id)
    .eq("student_id", profile.id)
    .maybeSingle();
  if (attemptError) throw new Error(`تعذر التحقق من محاولة الاختبار: ${attemptError.message}`);
  if (!attempt) throw new Error("محاولة الاختبار غير موجودة.");
  if (attempt.status !== "in_progress") {
    redirect(`/exams/${parsed.data.exam_id}?result=1`);
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !supabaseUrl) {
    throw new Error("إعداد تصحيح الاختبار غير مكتمل.");
  }
  const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const [{ data: exam, error: examError }, { data: questions, error: questionsError }] = await Promise.all([
    adminSupabase
      .from("exams")
      .select("duration_minutes, available_until")
      .eq("id", parsed.data.exam_id)
      .maybeSingle(),
    adminSupabase
      .from("questions")
      .select("id, points")
      .eq("exam_id", parsed.data.exam_id)
      .order("position"),
  ]);
  if (examError) throw new Error(`تعذر التحقق من وقت الاختبار: ${examError.message}`);
  if (questionsError) throw new Error(`تعذر تحميل أسئلة الاختبار: ${questionsError.message}`);
  if (!exam) throw new Error("الاختبار غير موجود.");

  const deadline = Math.min(
    new Date(attempt.started_at).getTime() + exam.duration_minutes * 60 * 1000,
    exam.available_until ? new Date(exam.available_until).getTime() : Number.MAX_SAFE_INTEGER,
  );
  if (Date.now() > deadline) {
    throw new Error("انتهى وقت الاختبار.");
  }

  const questionIds = (questions ?? []).map((question) => question.id);
  const { data: keys, error: keysError } = questionIds.length
    ? await adminSupabase
        .from("question_keys")
        .select("question_id, correct_answer")
        .in("question_id", questionIds)
    : { data: [], error: null };
  if (keysError) throw new Error(`تعذر تحميل إجابات الاختبار: ${keysError.message}`);
  const keysByQuestion = new Map(
    ((keys ?? []) as Array<{ question_id: string; correct_answer: unknown }>).map((key) => [
      key.question_id,
      String(key.correct_answer),
    ]),
  );

  let totalScore = 0;
  for (const question of questions ?? []) {
    const value = formData.get(`answer_${question.id}`);
    if (typeof value !== "string" || !["1", "2", "3", "4"].includes(value)) continue;
    const correct = keysByQuestion.get(question.id) === value;
    const points = correct ? Number(question.points) : 0;
    totalScore += points;

    const { data: answer, error: answerError } = await adminSupabase
      .from("answers")
      .upsert(
        { attempt_id: attempt.id, question_id: question.id, answer: value },
        { onConflict: "attempt_id,question_id" },
      )
      .select("id")
      .single();
    if (answerError) throw new Error(`تعذر حفظ إجابتك للسؤال: ${answerError.message}`);

    const { error: gradeError } = await adminSupabase
      .from("answer_grades")
      .upsert({
        answer_id: answer.id,
        auto_score: points,
        manual_score: null,
      });
    if (gradeError) throw new Error(`تعذر تصحيح إجابتك للسؤال: ${gradeError.message}`);
  }

  const { error: attemptUpdateError } = await adminSupabase
    .from("exam_attempts")
    .update({ status: "submitted", submitted_at: new Date().toISOString() })
    .eq("id", attempt.id)
    .eq("student_id", profile.id);
  if (attemptUpdateError) throw new Error(`تعذر تسليم الاختبار: ${attemptUpdateError.message}`);

  const { error: resultError } = await adminSupabase
    .from("exam_results")
    .upsert({
      attempt_id: attempt.id,
      score: totalScore,
      feedback: "تم تصحيح الاختبار تلقائيًا.",
      published_at: new Date().toISOString(),
      graded_at: new Date().toISOString(),
    });
  if (resultError) throw new Error(`تعذر حفظ نتيجة الاختبار: ${resultError.message}`);

  revalidatePath("/dashboard");
  revalidatePath(`/exams/${parsed.data.exam_id}`);
  redirect(`/exams/${parsed.data.exam_id}?result=1`);
}

export async function markLessonComplete(formData: FormData) {
  const parsed = z.object({
    lesson_id: z.uuid(),
    course_id: z.uuid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error("طلب إكمال الدرس غير صالح.");
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  if (profile.role !== "student" || profile.status !== "active") {
    redirect(profile.status === "active" ? "/admin" : "/pending");
  }

  const supabase = await createSupabaseServerClient();
  const { data: lesson, error: lessonError } = await supabase
    .from("lessons")
    .select("id, course_sections!inner(course_id)")
    .eq("id", parsed.data.lesson_id)
    .eq("course_sections.course_id", parsed.data.course_id)
    .eq("is_published", true)
    .maybeSingle();
  if (lessonError) {
    throw new Error(`تعذر التحقق من الدرس: ${lessonError.message}`);
  }
  if (!lesson) {
    throw new Error("الدرس غير متاح لحسابك.");
  }

  const { error } = await supabase.from("lesson_progress").upsert(
    {
      student_id: profile.id,
      lesson_id: lesson.id,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id,lesson_id" },
  );
  if (error) {
    throw new Error(`تعذر حفظ تقدمك في الدرس: ${error.message}`);
  }

  revalidatePath(`/courses/${parsed.data.course_id}`);
}
