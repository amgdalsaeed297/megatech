import type { Metadata } from "next";
import Link from "next/link";
import { Archive, BookOpen, GraduationCap, Users } from "lucide-react";
import { archiveCourse, deleteCourse, saveCourse } from "@/app/actions/admin";
import { DeleteCourseButton } from "@/app/components/delete-course-button";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireStaff } from "@/lib/auth";
import { CourseCoverUpload } from "@/app/components/course-cover-upload";
import { normalizeCourseCategory, type CourseCategory } from "@/lib/courses";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isMissingColumnError } from "@/lib/supabase/errors";

export const metadata: Metadata = { title: "إدارة الدورات" };
export const instant = false;

type Course = {
  id: string;
  title: string;
  description: string;
  category: CourseCategory;
  grade_level: string;
  cover_path: string | null;
  status: "draft" | "published" | "archived";
  is_public: boolean;
};

const gradeLabels: Record<string, string> = {
  beginner: "مبتدئ",
  intermediate: "متوسط",
  advanced: "متقدم",
  first_secondary: "الصف الأول الثانوي",
  second_secondary: "الصف الثاني الثانوي",
  third_secondary: "الصف الثالث الثانوي",
};

const legacyGradeLabels: Record<string, string> = {
  first_secondary: gradeLabels.first_secondary,
  second_secondary: gradeLabels.second_secondary,
  third_secondary: gradeLabels.third_secondary,
};

const categoryLabels: Record<Course["category"], string> = {
  programming: "البرمجة",
  robotics: "الروبوتات",
  artificial_intelligence: "الذكاء الاصطناعي",
};

const statusLabels: Record<Course["status"], string> = {
  draft: "مسودة",
  published: "منشورة",
  archived: "مؤرشفة",
};

function CourseFields({
  course,
  legacySchema,
}: {
  course?: Course;
  legacySchema: boolean;
}) {
  const availableGrades = legacySchema ? legacyGradeLabels : gradeLabels;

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
        <span>المستوى</span>
        <select
          name="grade_level"
          defaultValue={course?.grade_level ?? (legacySchema ? "first_secondary" : "beginner")}
        >
          {Object.entries(availableGrades).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      {legacySchema ? (
        <>
          <input type="hidden" name="category" value={course?.category ?? "programming"} />
          <p className="admin-message">
            قاعدة البيانات الحالية لا تدعم تصنيف المجال؛ طبّق ترحيلات MEGA TECH لتفعيل التصنيفات والمستويات الجديدة.
          </p>
        </>
      ) : (
        <label className="form-field">
          <span>المجال التقني</span>
          <select name="category" defaultValue={course?.category ?? "programming"}>
            <option value="programming">البرمجة</option>
            <option value="robotics">الروبوتات</option>
            <option value="artificial_intelligence">الذكاء الاصطناعي</option>
          </select>
        </label>
      )}
      <CourseCoverUpload initialPath={course?.cover_path ?? ""} />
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
  searchParams: Promise<{ saved?: string; archived?: string; deleted?: string; legacy?: string }>;
}) {
  await requireStaff();
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const initialResult = await supabase
    .from("courses")
    .select("id, title, description, category, grade_level, cover_path, status, is_public")
    .order("created_at", { ascending: false });

  let legacySchema = false;
  let courseRows: Array<Omit<Course, "category"> & { category?: string | null }> | null;
  if (initialResult.error && isMissingColumnError(initialResult.error, "category")) {
    legacySchema = true;
    const fallback = await supabase
      .from("courses")
      .select("id, title, description, grade_level, cover_path, status, is_public")
      .order("created_at", { ascending: false });
    if (fallback.error) {
      throw new Error(`تعذر تحميل الدورات: ${fallback.error.message}`);
    }
    courseRows = fallback.data;
  } else if (initialResult.error) {
    throw new Error(`تعذر تحميل الدورات: ${initialResult.error.message}`);
  } else {
    courseRows = initialResult.data;
  }

  const courses: Course[] = (courseRows ?? []).map((course) => ({
      ...course,
      category: normalizeCourseCategory(course.category),
      cover_path: course.cover_path ?? null,
    }));

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>MEGA TECH</strong><small>مساحة المدرّس</small></span>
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
        {query.legacy === "1" && (
          <p className="admin-message" role="status">
            تم الحفظ، لكن قاعدة البيانات القديمة لا تحفظ تصنيف المجال. طبّق ترحيلات MEGA TECH لتفعيل التصنيفات الجديدة.
          </p>
        )}
        <section className="dashboard-panel new-course-panel">
          <h2>إضافة دورة جديدة</h2>
          <form className="course-editor" action={saveCourse}>
            <CourseFields legacySchema={legacySchema} />
          </form>
        </section>
        <section className="course-admin-list" aria-label="الدورات الحالية">
          {courses.map((course) => (
            <article className="dashboard-panel course-admin-card" key={course.id}>
              <div className="course-admin-heading">
                <div>
                  <h2>{course.title}</h2>
                  <p>{categoryLabels[course.category] ?? "البرمجة"} · {gradeLabels[course.grade_level] ?? "مستوى تعلّم"} · {statusLabels[course.status]}</p>
                <div className="course-action-links">
                  <Link className="course-manage-link" href={`/admin/courses/${course.id}/lessons`}>
                    إدارة الدروس
                  </Link>
                  <Link className="course-manage-link" href={`/admin/courses/${course.id}/exams`}>
                    الاختبارات والنتائج
                  </Link>
                  <Link className="course-manage-link" href={`/admin/courses/${course.id}/students`}>
                    <Users size={14} /> إضافة طلاب
                  </Link>
                </div>
                </div>
                <span className="course-icon"><BookOpen size={20} /></span>
              </div>
              <form className="course-editor" action={saveCourse}>
                <CourseFields course={course} legacySchema={legacySchema} />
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
