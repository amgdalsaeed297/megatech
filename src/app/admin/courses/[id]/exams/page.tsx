import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, GraduationCap, Plus, Users } from "lucide-react";
import { addMcqQuestion, createExam, deleteExam } from "@/app/actions/admin";
import { DeleteExamButton } from "@/app/components/delete-exam-button";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "إدارة اختبارات الدورة" };
export const instant = false;

type Exam = {
  id: string;
  title: string;
  description: string;
  duration_minutes: number;
  available_from: string | null;
  available_until: string | null;
  is_published: boolean;
};

type Question = {
  id: string;
  prompt: string;
  options: Array<{ id: string; text: string }>;
  points: number;
  position: number;
};

type ExamAttempt = {
  id: string;
  student_id: string;
  status: "in_progress" | "submitted" | "expired";
  started_at: string;
  submitted_at: string | null;
};

type StudentProfile = {
  id: string;
  full_name: string;
  phone: string;
};

type ExamResult = {
  attempt_id: string;
  score: number;
};

type StudentAnswer = {
  id: string;
  attempt_id: string;
  question_id: string;
  answer: unknown;
  answer_grades: Array<{ auto_score: number; manual_score: number | null }> | null;
};

export default async function CourseExamsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; question?: string; deleted?: string }>;
}) {
  await requireStaff();
  const { id } = await params;
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id, title")
    .eq("id", id)
    .maybeSingle();
  if (courseError) throw new Error(`تعذر تحميل الدورة: ${courseError.message}`);
  if (!course) {
    return (
      <main className="status-page" dir="rtl">
        <section className="status-card">
          <h1>الدورة غير موجودة</h1>
          <Link className="button button-quiet" href="/admin/courses">العودة إلى الدورات</Link>
        </section>
      </main>
    );
  }

  const { data: examRows, error: examError } = await supabase
    .from("exams")
    .select("id, title, description, duration_minutes, available_from, available_until, is_published")
    .eq("course_id", id)
    .order("created_at", { ascending: false });
  if (examError) throw new Error(`تعذر تحميل الاختبارات: ${examError.message}`);
  const exams = (examRows ?? []) as Exam[];
  const selectedExam = query.created ? exams.find((exam) => exam.id === query.created) : exams[0];

  let questions: Question[] = [];
  let answerKeys = new Map<string, string>();
  let attempts: ExamAttempt[] = [];
  let attemptResults = new Map<string, ExamResult>();
  let studentProfiles = new Map<string, StudentProfile>();
  const answersByAttempt = new Map<string, StudentAnswer[]>();

  if (selectedExam) {
    const [questionResult, attemptResult] = await Promise.all([
      supabase
        .from("questions")
        .select("id, prompt, options, points, position")
        .eq("exam_id", selectedExam.id)
        .order("position"),
      supabase
        .from("exam_attempts")
        .select("id, student_id, status, started_at, submitted_at")
        .eq("exam_id", selectedExam.id)
        .order("started_at", { ascending: false }),
    ]);
    const { data: questionRows, error: questionError } = questionResult;
    if (questionError) throw new Error(`تعذر تحميل أسئلة الاختبار: ${questionError.message}`);
    questions = (questionRows ?? []) as Question[];
    if (attemptResult.error) throw new Error(`تعذر تحميل محاولات الطلاب: ${attemptResult.error.message}`);
    attempts = (attemptResult.data ?? []) as ExamAttempt[];

    const questionIds = questions.map((question) => question.id);
    if (questionIds.length) {
      const { data: keyRows, error: keyError } = await supabase
        .from("question_keys")
        .select("question_id, correct_answer")
        .in("question_id", questionIds);
      if (keyError) throw new Error(`تعذر تحميل إجابات الاختبار: ${keyError.message}`);
      answerKeys = new Map(
        ((keyRows ?? []) as Array<{ question_id: string; correct_answer: unknown }>).map((key) => [
          key.question_id,
          String(key.correct_answer),
        ]),
      );
    }

    const attemptIds = attempts.map((attempt) => attempt.id);
    if (attemptIds.length) {
      const [{ data: resultRows, error: resultError }, { data: answerRows, error: answerError }, { data: profileRows, error: profileError }] =
        await Promise.all([
          supabase.from("exam_results").select("attempt_id, score").in("attempt_id", attemptIds),
          supabase
            .from("answers")
            .select("id, attempt_id, question_id, answer, answer_grades(auto_score, manual_score)")
            .in("attempt_id", attemptIds),
          supabase
            .from("profiles")
            .select("id, full_name, phone")
            .in("id", Array.from(new Set(attempts.map((attempt) => attempt.student_id)))),
        ]);
      if (resultError) throw new Error(`تعذر تحميل نتائج الامتحان: ${resultError.message}`);
      if (answerError) throw new Error(`تعذر تحميل إجابات الطلاب: ${answerError.message}`);
      if (profileError) throw new Error(`تعذر تحميل بيانات الطلاب: ${profileError.message}`);
      attemptResults = new Map(
        ((resultRows ?? []) as ExamResult[]).map((result) => [result.attempt_id, result]),
      );
      studentProfiles = new Map(
        ((profileRows ?? []) as StudentProfile[]).map((profile) => [profile.id, profile]),
      );
      for (const answer of (answerRows ?? []) as StudentAnswer[]) {
        const list = answersByAttempt.get(answer.attempt_id) ?? [];
        list.push(answer);
        answersByAttempt.set(answer.attempt_id, list);
      }
    }
  }

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>MEGA TECH</strong><small>إدارة الاختبارات</small></span>
        </Link>
        <div className="topbar-links">
          <Link href={`/admin/courses/${id}/lessons`}>دروس الدورة</Link>
          <LogoutButton />
        </div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <Link className="back-link" href="/admin/courses"><ArrowRight size={15} /> الدورات</Link>
            <h1>اختبارات {course.title}</h1>
            <p>أنشئ اختبار MCQ وحدد الإجابات الصحيحة ومدة الامتحان.</p>
          </div>
          <span className="status-pill"><ClipboardCheck size={14} /> {exams.length} اختبار</span>
        </div>
        {query.question === "1" && <p className="success-message" role="status">تم إضافة السؤال بنجاح.</p>}
        {query.created && <p className="success-message" role="status">تم إنشاء الاختبار ونشره للطلاب المسجلين.</p>}
        {query.deleted === "1" && <p className="success-message" role="status">تم حذف الاختبار بنجاح.</p>}

        <section className="dashboard-panel">
          <h2><Plus size={18} /> إنشاء اختبار جديد</h2>
          <form className="course-editor" action={createExam}>
            <input type="hidden" name="course_id" value={id} />
            <label className="form-field"><span>عنوان الاختبار</span><input name="title" minLength={3} maxLength={160} required /></label>
            <label className="form-field"><span>تعليمات الاختبار</span><textarea name="description" rows={3} maxLength={4000} /></label>
            <div className="course-fields-grid">
              <label className="form-field"><span>مدة الاختبار بالدقائق</span><input name="duration_minutes" type="number" min={1} max={600} defaultValue={30} required /></label>
              <label className="form-field"><span>متاح من (اختياري)</span><input name="available_from" type="datetime-local" /></label>
            </div>
            <label className="form-field"><span>متاح حتى (اختياري)</span><input name="available_until" type="datetime-local" /></label>
            <StatusActionButton className="button button-gold">إنشاء ونشر الاختبار</StatusActionButton>
          </form>
        </section>

        {selectedExam && (
          <section className="dashboard-panel" style={{ marginTop: 20 }}>
            <div className="course-admin-heading">
              <h2>أسئلة الاختبار: {selectedExam.title}</h2>
              <form action={deleteExam}>
                <input type="hidden" name="exam_id" value={selectedExam.id} />
                <input type="hidden" name="course_id" value={id} />
                <DeleteExamButton examTitle={selectedExam.title} />
              </form>
            </div>
            <p className="muted-text">
              المدة: {selectedExam.duration_minutes} دقيقة
              {selectedExam.available_until ? ` · ينتهي في ${new Date(selectedExam.available_until).toLocaleString("ar-EG")}` : ""}
            </p>
            {questions.length ? (
              <div className="lesson-admin-list">
                {questions.map((question, index) => (
                  <article className="lesson-admin-row" key={question.id}>
                    <div>
                      <strong>{index + 1}. {question.prompt}</strong>
                      <p className="muted-text">{question.options.map((option) => option.text).join(" · ")}</p>
                    </div>
                    <span className="status-pill">{question.points} درجة</span>
                  </article>
                ))}
              </div>
            ) : <div className="dashboard-empty">لا توجد أسئلة بعد.</div>}

            <h2 style={{ marginTop: 24 }}>إضافة سؤال اختيار من متعدد</h2>
            <form className="course-editor" action={addMcqQuestion}>
              <input type="hidden" name="exam_id" value={selectedExam.id} />
              <input type="hidden" name="course_id" value={id} />
              <label className="form-field"><span>نص السؤال</span><textarea name="prompt" rows={3} maxLength={2000} required /></label>
              {[1, 2, 3, 4].map((number) => (
                <label className="form-field" key={number}>
                  <span>اختيار {number}</span>
                  <input name={`option_${number}`} maxLength={500} required />
                </label>
              ))}
              <div className="course-fields-grid">
                <label className="form-field">
                  <span>الإجابة الصحيحة</span>
                  <select name="correct_option" required>
                    <option value="1">اختيار 1</option>
                    <option value="2">اختيار 2</option>
                    <option value="3">اختيار 3</option>
                    <option value="4">اختيار 4</option>
                  </select>
                </label>
                <label className="form-field"><span>درجة السؤال</span><input name="points" type="number" min={0.25} max={100} step={0.25} defaultValue={1} required /></label>
              </div>
              <StatusActionButton className="button button-gold">إضافة السؤال</StatusActionButton>
            </form>
          </section>
        )}

        {selectedExam && (
          <section className="dashboard-panel exam-results-panel">
            <div className="course-admin-heading">
              <div>
                <h2><Users size={18} /> نتائج طلاب الامتحان</h2>
                <p className="muted-text">الدرجات وتوقيت التسليم وإجابات كل طالب.</p>
              </div>
              <span className="status-pill">{attempts.length} محاولة</span>
            </div>
            {attempts.length ? (
              <div className="exam-results-list">
                {attempts.map((attempt) => {
                  const profile = studentProfiles.get(attempt.student_id);
                  const result = attemptResults.get(attempt.id);
                  const attemptAnswers = answersByAttempt.get(attempt.id) ?? [];
                  const answersByQuestion = new Map(attemptAnswers.map((answer) => [answer.question_id, answer]));
                  const automaticDeadline = new Date(
                    new Date(attempt.started_at).getTime() + selectedExam.duration_minutes * 60 * 1000,
                  );
                  const examDeadline = selectedExam.available_until
                    ? new Date(selectedExam.available_until)
                    : automaticDeadline;
                  const endTime = attempt.submitted_at
                    ? new Date(attempt.submitted_at)
                    : automaticDeadline.getTime() < examDeadline.getTime()
                      ? automaticDeadline
                      : examDeadline;
                  const total = questions.reduce((sum, question) => sum + Number(question.points), 0);

                  return (
                    <article className="exam-result-card" key={attempt.id}>
                      <div className="exam-result-summary">
                        <div>
                          <strong>{profile?.full_name ?? "طالب غير معروف"}</strong>
                          {profile?.phone && <span dir="ltr">{profile.phone}</span>}
                        </div>
                        <div className="exam-result-metrics">
                          <span className={`status-pill ${attempt.status === "submitted" ? "status-active" : ""}`}>
                            {attempt.status === "submitted" ? "تم التسليم" : "قيد التنفيذ"}
                          </span>
                          <strong>{result?.score ?? "—"} / {total}</strong>
                        </div>
                      </div>
                      <div className="exam-result-timing">
                        <span>بدأ: {new Date(attempt.started_at).toLocaleString("ar-EG")}</span>
                        <span>
                          {attempt.status === "submitted" ? "انتهى وتسليم: " : "موعد الانتهاء: "}
                          {endTime.toLocaleString("ar-EG")}
                        </span>
                      </div>
                      {attemptAnswers.length ? (
                        <details className="exam-answer-details">
                          <summary>عرض إجابات الطالب</summary>
                          <div className="exam-answer-list">
                            {questions.map((question, index) => {
                              const answer = answersByQuestion.get(question.id);
                              const chosenId = answer ? String(answer.answer) : "";
                              const chosenOption = question.options.find((option) => option.id === chosenId);
                              const correctId = answerKeys.get(question.id);
                              const isCorrect = chosenId !== "" && chosenId === correctId;
                              const grade = answer?.answer_grades?.[0];
                              const score = grade
                                ? (grade.manual_score ?? grade.auto_score)
                                : 0;

                              return (
                                <div className={`exam-answer-row ${isCorrect ? "correct" : "incorrect"}`} key={question.id}>
                                  <div>
                                    <strong>{index + 1}. {question.prompt}</strong>
                                    <p>إجابة الطالب: <b>{chosenOption?.text ?? "لم تُجب"}</b></p>
                                    <small>الإجابة الصحيحة: {question.options.find((option) => option.id === correctId)?.text ?? "—"}</small>
                                  </div>
                                  <span className="status-pill">{score} / {question.points}</span>
                                </div>
                              );
                            })}
                          </div>
                        </details>
                      ) : (
                        <p className="muted-text">لا توجد إجابات مسجلة لهذه المحاولة.</p>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="dashboard-empty">لم يبدأ أي طالب الامتحان بعد.</div>
            )}
          </section>
        )}

        {exams.length > 1 && (
          <section className="dashboard-panel" style={{ marginTop: 20 }}>
            <h2>اختبارات الدورة</h2>
            <div className="lesson-admin-list">
              {exams.map((exam) => (
                <Link className="lesson-admin-row" href={`/admin/courses/${id}/exams?created=${exam.id}`} key={exam.id}>
                  <span>{exam.title}</span>
                  <span className="status-pill">{exam.duration_minutes} دقيقة</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
