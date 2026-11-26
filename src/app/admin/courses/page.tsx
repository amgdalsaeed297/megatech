import type { Metadata } from "next";
import Link from "next/link";
import { Archive, BookOpen, GraduationCap, Users } from "lucide-react";
import { archiveCourse, deleteCourse, saveCourse } from "@/app/actions/admin";
import { DeleteCourseButton } from "@/app/components/delete-course-button";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "إدارة الدورات" };
export const instant = false;

type Course = {
  id: string;
  title: string;
  description: string;
  grade_level: string;
  status: "draft" | "published" | "archived";
  is_public: boolean;
};

const gradeLabels: Record<string, string> = {
  first_secondary: "الصف الأول الثانوي",
  second_secondary: "الصف الثاني الثانوي",
  third_secondary: "الصف الثالث الثانوي",
};

const statusLabels: Record<Course["status"], string> = {
  draft: "مسودة",
  published: "منشورة",
  archived: "مؤرشفة",
};

function CourseFields({ course }: { course?: Course }) {
  return (
    <>
      <input type="hidden" name="id" value={course?.id ?? ""} />
      <label className="form-field">
        <span>عنوان الدورة</span>
        <input name="title" defaultValue={course?.title ?? ""} minLength={3} maxLength={120} required />
      </label>
      <label className="form-field">
        <span>وصف الدورة</span>
        <textarea name="description" rows={3} maxLength={2000} defaultValue={course?.description ?? ""} />
      </label>
      <label className="form-field">
        <span>الصف الدراسي</span>
        <select name="grade_level" defaultValue={course?.grade_level ?? "first_secondary"}>
          {Object.entries(gradeLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <div className="course-fields-grid">
        <label className="form-field">
          <span>حالة الدورة</span>
          <select name="status" defaultValue={course?.status ?? "draft"}>
            <option value="draft">مسودة</option>
            <option value="published">منشورة</option>
            <option value="archived">مؤرشفة</option>
          </select>
        </label>
        <label className="course-public-toggle">
          <input type="checkbox" name="is_public" defaultChecked={course?.is_public ?? false} />
          <span>عرض الدورة في الصفحة الرئيسية</span>
        </label>
      </div>
      <StatusActionButton className="button button-gold">حفظ الدورة</StatusActionButton>
    </>
  );
}

export default async function AdminCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; archived?: string; deleted?: string }>;
}) {
  await requireStaff();
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("courses")
    .select("id, title, description, grade_level, status, is_public")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`تعذر تحميل الدورات: ${error.message}`);
  }
  const courses = (data ?? []) as Course[];

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>لوحة المدرّس</small></span>
        </Link>
        <div className="topbar-links">
          <Link href="/admin">إدارة الطلاب</Link>
          <LogoutButton />
        </div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <h1>إدارة الدورات</h1>
            <p>أنشئ الدورات وعدّل محتواها وحالة ظهورها للطلاب.</p>
          </div>
          <span className="status-pill"><BookOpen size={14} /> {courses.length} دورة</span>
        </div>
        {(query.saved === "1" || query.archived === "1" || query.deleted === "1") && (
          <p className="success-message" role="status">
            {query.saved === "1"
              ? "تم حفظ الدورة بنجاح."
              : query.archived === "1"
                ? "تمت أرشفة الدورة وإخفاؤها من الصفحة الرئيسية."
                : "تم حذف الدورة ومحتواها."}
          </p>
        )}
        <section className="dashboard-panel new-course-panel">
          <h2>إضافة دورة جديدة</h2>
          <form className="course-editor" action={saveCourse}>
            <CourseFields />
          </form>
        </section>
        <section className="course-admin-list" aria-label="الدورات الحالية">
          {courses.map((course) => (
            <article className="dashboard-panel course-admin-card" key={course.id}>
              <div className="course-admin-heading">
                <div>
                  <h2>{course.title}</h2>
                  <p>{gradeLabels[course.grade_level] ?? "المرحلة الثانوية"} · {statusLabels[course.status]}</p>
                  <Link className="course-manage-link" href={`/admin/courses/${course.id}/lessons`}>
                    إدارة أقسام ودروس الدورة
                  </Link>
                  <Link className="course-manage-link" href={`/admin/courses/${course.id}/students`}>
                    <Users size={14} /> إضافة طلاب للدورة
                  </Link>
                </div>
                <span className="course-icon"><BookOpen size={20} /></span>
              </div>
              <form className="course-editor" action={saveCourse}>
                <CourseFields course={course} />
              </form>
              {course.status !== "archived" && (
                <form className="archive-course-form" action={archiveCourse}>
                  <input type="hidden" name="course_id" value={course.id} />
                  <StatusActionButton className="small-button reject">
                    <Archive size={14} /> أرشفة الدورة
                  </StatusActionButton>
                </form>
              )}
              <form className="archive-course-form" action={deleteCourse}>
                <input type="hidden" name="course_id" value={course.id} />
                <DeleteCourseButton courseTitle={course.title} />
              </form>
            </article>
          ))}
          {courses.length === 0 && (
            <div className="dashboard-empty">لم تُضف أي دورات بعد. أنشئ أول دورة من النموذج أعلاه.</div>
          )}
        </section>
      </main>
    </div>
  );
}
