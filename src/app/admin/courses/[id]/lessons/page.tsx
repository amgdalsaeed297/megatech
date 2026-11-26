import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, Play, Plus } from "lucide-react";
import { hideLesson, saveLesson } from "@/app/actions/admin";
import { CourseFileUpload } from "@/app/components/course-file-upload";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "إدارة دروس الدورة" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; hidden?: string }>;
};

type Section = {
  id: string;
  title: string;
  position: number;
};

type Lesson = {
  id: string;
  section_id: string;
  title: string;
  description: string;
  video_path: string | null;
  is_published: boolean;
  position: number;
};

export default async function AdminLessonsPage({ params, searchParams }: Props) {
  await requireStaff();
  const { id } = await params;
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const [{ data: course, error: courseError }, { data: sections, error: sectionError }] = await Promise.all([
    supabase.from("courses").select("id, title").eq("id", id).maybeSingle(),
    supabase.from("course_sections").select("id, title, position").eq("course_id", id).order("position"),
  ]);
  if (courseError) throw new Error(`تعذر تحميل الدورة: ${courseError.message}`);
  if (sectionError) throw new Error(`تعذر تحميل أقسام الدورة: ${sectionError.message}`);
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

  const typedSections = (sections ?? []) as Section[];
  const { data: lessonRows, error: lessonError } = typedSections.length
    ? await supabase
        .from("lessons")
        .select("id, section_id, title, description, video_path, is_published, position")
        .in("section_id", typedSections.map((section) => section.id))
        .order("position")
    : { data: [], error: null };
  if (lessonError) throw new Error(`تعذر تحميل الدروس: ${lessonError.message}`);
  const lessons = (lessonRows ?? []) as Lesson[];

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>إدارة المحتوى</small></span>
        </Link>
        <div className="topbar-links">
          <Link href="/admin/courses">إدارة الدورات</Link>
          <LogoutButton />
        </div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <Link className="back-link" href="/admin/courses"><ArrowRight size={15} /> الدورات</Link>
            <h1>{course.title}</h1>
            <p>أضف أقسام الدورة ودروس الفيديو والملفات التعليمية.</p>
          </div>
          <span className="status-pill"><BookOpen size={14} /> {lessons.length} درس</span>
        </div>
        {(query.saved === "1" || query.hidden === "1") && (
          <p className="success-message" role="status">
            {query.saved === "1" ? "تم حفظ الدرس بنجاح." : "تم إخفاء الدرس عن الطلاب."}
          </p>
        )}
        <section className="dashboard-panel new-course-panel">
          <h2><Plus size={18} /> إضافة درس</h2>
          <form className="course-editor" action={saveLesson}>
            <input type="hidden" name="course_id" value={course.id} />
            <div className="course-fields-grid">
              <label className="form-field">
                <span>القسم</span>
                <select name="section_id" defaultValue="">
                  <option value="">إنشاء قسم جديد</option>
                  {typedSections.map((section) => (
                    <option key={section.id} value={section.id}>{section.title}</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>اسم القسم الجديد عند الحاجة</span>
                <input name="section_title" maxLength={120} placeholder="مثال: الوحدة الأولى" />
              </label>
            </div>
            <label className="form-field">
              <span>عنوان الدرس</span>
              <input name="title" minLength={3} maxLength={160} required />
            </label>
            <label className="form-field">
              <span>وصف الدرس</span>
              <textarea name="description" rows={3} maxLength={4000} />
            </label>
            <CourseFileUpload courseId={course.id} kind="video" />
            <label className="form-field">
              <span>أو رابط YouTube/Vimeo آمن (اختياري)</span>
              <input name="video_url" type="url" placeholder="https://www.youtube.com/watch?v=..." />
            </label>
            <CourseFileUpload courseId={course.id} kind="pdf" />
            <label className="course-public-toggle">
              <input type="checkbox" name="is_published" />
              <span>نشر الدرس للطلاب المسجلين الآن</span>
            </label>
            <StatusActionButton className="button button-gold">حفظ الدرس</StatusActionButton>
          </form>
        </section>

        <section className="course-admin-list" aria-label="أقسام ودروس الدورة">
          {typedSections.map((section) => (
            <article className="dashboard-panel course-admin-card" key={section.id}>
              <div className="course-admin-heading">
                <div>
                  <h2>{section.title}</h2>
                  <p>{lessons.filter((lesson) => lesson.section_id === section.id).length} درس</p>
                </div>
                <span className="course-icon"><BookOpen size={20} /></span>
              </div>
              <div className="lesson-admin-list">
                {lessons.filter((lesson) => lesson.section_id === section.id).map((lesson) => (
                  <div className="lesson-admin-row" key={lesson.id}>
                    <span><Play size={15} /> {lesson.title}</span>
                    <span className={`status-pill ${lesson.is_published ? "status-active" : ""}`}>
                      {lesson.is_published ? "منشور" : "مسودة"}
                    </span>
                    {lesson.is_published && (
                      <form action={hideLesson}>
                        <input type="hidden" name="lesson_id" value={lesson.id} />
                        <input type="hidden" name="course_id" value={course.id} />
                        <StatusActionButton className="small-button">إخفاء</StatusActionButton>
                      </form>
                    )}
                  </div>
                ))}
                {!lessons.some((lesson) => lesson.section_id === section.id) && (
                  <p className="dashboard-empty">لا توجد دروس في هذا القسم.</p>
                )}
              </div>
            </article>
          ))}
          {typedSections.length === 0 && (
            <div className="dashboard-empty">أضف أول درس واكتب اسم قسم جديد لإنشاء بنية الدورة.</div>
          )}
        </section>
      </main>
    </div>
  );
}
