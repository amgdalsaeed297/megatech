import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { submitExamAttempt } from "@/app/actions/student";
import { ExamTimer } from "@/app/components/exam-timer";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireActiveStudent } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerTime } from "@/lib/time";

export const metadata: Metadata = { title: "الاختبار" };
export const instant = false;

type Exam = {
  id: string;
  course_id: string;
  title: string;
  description: string;
  duration_minutes: number;
  available_from: string | null;
  available_until: string | null;
  is_published: boolean;
  results_visible: boolean;
};

type Question = {
  id: string;
  prompt: string;
  options: Array<{ id: string; text: string }>;
  points: number;
  position: number;
};

export default async function ExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const student = await requireActiveStudent();
  const { id } = await params;
  await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: exam, error: examError } = await supabase
    .from("exams")
    .select("id, course_id, title, description, duration_minutes, available_from, available_until, is_published, results_visible")
    .eq("id", id)
    .maybeSingle();
  if (examError) throw new Error(`تعذر تحميل الاختبار: ${examError.message}`);
  if (!exam || !exam.is_published) {
    return (
      <main className="status-page" dir="rtl">
        <section className="status-card"><h1>الاختبار غير متاح</h1><Link className="button button-quiet" href="/dashboard">العودة للوحة الطالب</Link></section>
      </main>
    );
  }
  const typedExam = exam as Exam;
  const now = getServerTime();
  if (typedExam.available_from && new Date(typedExam.available_from).getTime() > now) {
    return (
      <main className="status-page" dir="rtl"><section className="status-card"><h1>الاختبار لم يبدأ بعد</h1><Link className="button button-quiet" href="/dashboard">العودة للوحة الطالب</Link></section></main>
    );
  }

  const { data: enrollment, error: enrollmentError } = await supabase
    .from("enrollments")
    .select("id")
    .eq("course_id", typedExam.course_id)
    .eq("student_id", student.id)
    .eq("status", "active")
    .maybeSingle();
  if (enrollmentError) throw new Error(`تعذر التحقق من اشتراكك: ${enrollmentError.message}`);
  if (!enrollment) {
    return (
      <main className="status-page" dir="rtl"><section className="status-card"><h1>الاختبار للدورات المسجلة فقط</h1><Link className="button button-quiet" href="/dashboard">العودة للوحة الطالب</Link></section></main>
    );
  }

  const [{ data: questionRows, error: questionError }, { data: existingAttempt, error: attemptError }] = await Promise.all([
    supabase.from("questions").select("id, prompt, options, points, position").eq("exam_id", typedExam.id).order("position"),
    supabase.from("exam_attempts").select("id, status, started_at, submitted_at").eq("exam_id", typedExam.id).eq("student_id", student.id).order("started_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (questionError) throw new Error(`تعذر تحميل أسئلة الاختبار: ${questionError.message}`);
  if (attemptError) throw new Error(`تعذر تحميل محاولة الاختبار: ${attemptError.message}`);
  const questions = (questionRows ?? []) as Question[];

  let attempt = existingAttempt;
  if (!attempt) {
    const { data: startedRows, error: startError } = await supabase.rpc("start_exam", {
      target_exam_id: typedExam.id,
    });
    if (startError) throw new Error(`تعذر بدء الاختبار: ${startError.message}`);
    const started = Array.isArray(startedRows) ? startedRows[0] : null;
    if (!started) throw new Error("تعذر إنشاء محاولة الاختبار.");

    const { data: inserted, error: attemptErrorAfterStart } = await supabase
      .from("exam_attempts")
      .select("id, status, started_at, submitted_at")
      .eq("id", started.attempt_id)
      .maybeSingle();
    if (attemptErrorAfterStart) throw new Error(`تعذر تحميل محاولة الاختبار: ${attemptErrorAfterStart.message}`);
    if (!inserted) throw new Error("تم بدء الاختبار لكن تعذر تحميل محاولتك.");
    attempt = inserted;
  }

  const { data: result } = await supabase
    .from("exam_results")
    .select("score, feedback, published_at")
    .eq("attempt_id", attempt.id)
    .maybeSingle();

  const { data: answerRows } = attempt.status === "in_progress"
    ? await supabase.from("answers").select("question_id, answer").eq("attempt_id", attempt.id)
    : { data: [] };
  const savedAnswers = new Map(
    ((answerRows ?? []) as Array<{ question_id: string; answer: unknown }>).map((answer) => [answer.question_id, String(answer.answer)]),
  );

  if (attempt.status !== "in_progress" || result) {
    const total = questions.reduce((sum, question) => sum + Number(question.points), 0);
    return (
      <div className="dashboard-shell" dir="rtl">
        <header className="dashboard-topbar">
          <Link className="brand" href="/"><span className="brand-mark"><GraduationCap size={22} /></span><span className="brand-copy"><strong>MEGA TECH</strong><small>نتيجة الاختبار</small></span></Link>
          <div className="topbar-links"><Link href="/dashboard">لوحة الطالب</Link><LogoutButton /></div>
        </header>
        <main className="container dashboard-content">
          <section className="dashboard-panel" style={{ maxWidth: 700, marginInline: "auto", textAlign: "center" }}>
            <h1>{typedExam.title}</h1>
            <p className="muted-text">انتهى الاختبار وتم التصحيح تلقائيًا.</p>
            <strong style={{ display: "block", fontSize: 42, color: "var(--gold)", marginTop: 12 }}>
              {result?.score ?? 0} / {total}
            </strong>
            {result?.feedback && <p>{result.feedback}</p>}
            <Link className="button button-gold" href="/dashboard">العودة للاختبارات</Link>
          </section>
        </main>
      </div>
    );
  }

  const deadline = Math.min(
    new Date(attempt.started_at).getTime() + typedExam.duration_minutes * 60 * 1000,
    typedExam.available_until ? new Date(typedExam.available_until).getTime() : Number.MAX_SAFE_INTEGER,
  );
  const remainingSeconds = Math.max(0, Math.ceil((deadline - getServerTime()) / 1000));

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/"><span className="brand-mark"><GraduationCap size={22} /></span><span className="brand-copy"><strong>MEGA TECH</strong><small>اختبار مباشر</small></span></Link>
        <div className="topbar-links"><Link href="/dashboard"><ArrowRight size={15} /> لوحة الطالب</Link><LogoutButton /></div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div><h1>{typedExam.title}</h1><p>{typedExam.description || "أجب عن جميع الأسئلة ثم اضغط إنهاء الاختبار."}</p></div>
          <ExamTimer seconds={remainingSeconds} formId="exam-submit-form" />
        </div>
        {remainingSeconds === 0 ? (
          <section className="dashboard-panel"><p className="admin-message">انتهى وقت الاختبار.</p></section>
        ) : (
          <form id="exam-submit-form" className="exam-form" action={submitExamAttempt}>
            <input type="hidden" name="exam_id" value={typedExam.id} />
            <input type="hidden" name="attempt_id" value={attempt.id} />
            {questions.length ? questions.map((question, index) => (
              <section className="dashboard-panel exam-question" key={question.id}>
                <h2>{index + 1}. {question.prompt}</h2>
                <p className="muted-text">{question.points} درجة</p>
                <div className="exam-options">
                  {question.options.map((option) => (
                    <label key={option.id}>
                      <input
                        type="radio"
                        name={`answer_${question.id}`}
                        value={option.id}
                        defaultChecked={savedAnswers.get(question.id) === option.id}
                        required
                      />
                      <span>{option.text}</span>
                    </label>
                  ))}
                </div>
              </section>
            )) : <div className="dashboard-empty">لا توجد أسئلة في هذا الاختبار حتى الآن.</div>}
            {questions.length > 0 && <StatusActionButton className="button button-gold">إنهاء الاختبار وعرض النتيجة</StatusActionButton>}
          </form>
        )}
      </main>
    </div>
  );
}
