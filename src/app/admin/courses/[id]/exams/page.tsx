import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, GraduationCap, Plus } from "lucide-react";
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
  if (selectedExam) {
    const { data: questionRows, error: questionError } = await supabase
      .from("questions")
      .select("id, prompt, options, points, position")
      .eq("exam_id", selectedExam.id)
      .order("position");
    if (questionError) throw new Error(`تعذر تحميل أسئلة الاختبار: ${questionError.message}`);
    questions = (questionRows ?? []) as Question[];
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
