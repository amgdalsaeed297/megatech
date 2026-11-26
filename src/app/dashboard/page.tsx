import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, GraduationCap } from "lucide-react";
import { LogoutButton } from "@/app/components/logout-button";
import { requireActiveStudent } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "لوحة الطالب" };
export const instant = false;

type Enrollment = {
  id: string;
  status: "pending" | "active" | "revoked";
  courses: {
    id: string;
    title: string;
    description: string;
    grade_level: string;
  } | Array<{
    id: string;
    title: string;
    description: string;
    grade_level: string;
  }> | null;
};
type AvailableCourse = {
  id: string;
  title: string;
  description: string;
  grade_level: string;
};
type StudentDetails = { grade_level: string };
type Notification = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
};

const gradeLabels: Record<string, string> = {
  first_secondary: "الصف الأول الثانوي",
  second_secondary: "الصف الثاني الثانوي",
  third_secondary: "الصف الثالث الثانوي",
};

export default async function StudentDashboardPage() {
  const profile = await requireActiveStudent();
  const supabase = await createSupabaseServerClient();
  const { data: studentDetails, error: studentError } = await supabase
    .from("students")
    .select("grade_level")
    .eq("profile_id", profile.id)
    .maybeSingle();
  if (studentError) throw new Error(`تعذر تحميل الصف الدراسي: ${studentError.message}`);
  if (!studentDetails) throw new Error("لم يتم العثور على الصف الدراسي لحساب الطالب.");
  const gradeLevel = (studentDetails as StudentDetails).grade_level;

  const [{ data: enrollmentRows, error: enrollmentError }, { data: notificationRows, error: notificationError }, { data: courseRows, error: coursesError }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("id, status, courses!inner(id, title, description, grade_level)")
      .eq("student_id", profile.id)
      .eq("courses.grade_level", gradeLevel)
      .order("enrolled_at", { ascending: false }),
    supabase
      .from("notifications")
      .select("id, title, body, href, read_at")
      .eq("recipient_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("courses")
      .select("id, title, description, grade_level")
      .eq("grade_level", gradeLevel)
      .eq("status", "published")
      .eq("is_public", true)
      .order("created_at", { ascending: false }),
  ]);
  if (enrollmentError) throw new Error(`تعذر تحميل الدورات المسجل بها الطالب: ${enrollmentError.message}`);
  if (notificationError) throw new Error(`تعذر تحميل إشعارات الطالب: ${notificationError.message}`);
  if (coursesError) throw new Error(`تعذر تحميل الدورات المتاحة: ${coursesError.message}`);
  const enrollments = (enrollmentRows ?? []) as Enrollment[];
  const activeEnrollments = enrollments.filter((enrollment) => enrollment.status === "active");
  const enrollmentStatusByCourse = new Map(
    enrollments.flatMap((enrollment) => {
      const course = Array.isArray(enrollment.courses) ? enrollment.courses[0] : enrollment.courses;
      return course ? [[course.id, enrollment.status] as const] : [];
    }),
  );
  const availableCourses = (courseRows ?? []) as AvailableCourse[];
  const notifications = (notificationRows ?? []) as Notification[];

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>مساحة الطالب</small></span>
        </Link>
        <div className="topbar-links">
          <Link href="/">الرئيسية</Link>
          <Link href="/dashboard#available-courses">الدورات المتاحة</Link>
          <Link href="/notifications">الإشعارات</Link>
          <LogoutButton />
        </div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <h1>أهلاً يا {profile.full_name}</h1>
            <p>هذه مساحتك لمتابعة الدورات التي تم تفعيلها لحسابك.</p>
          </div>
          <span className="status-pill">حساب نشط</span>
        </div>
        <section className="dashboard-panel">
          <h2>دوراتي</h2>
          {activeEnrollments.length ? (
            <div className="course-grid">
              {activeEnrollments.flatMap(({ id, courses }) => {
                const course = Array.isArray(courses) ? courses[0] : courses;
                return course ? [(
                  <article className="course-card" key={id}>
                    <span className="course-icon"><BookOpen size={22} /></span>
                    <h3><Link href={`/courses/${course.id}`}>{course.title}</Link></h3>
                    <p>{course.description || "لا يوجد وصف مضاف لهذه الدورة بعد."}</p>
                    <div className="course-meta">
                      <span>{gradeLabels[course.grade_level] ?? "المرحلة الثانوية"}</span>
                      <span className="course-price">دورة مفعلة</span>
                    </div>
                  </article>
                )] : [];
              })}
            </div>
          ) : (
            <div className="dashboard-empty">
              لا توجد دورات مفعلة لحسابك حتى الآن. اختَر دورة من القائمة التالية لعرض تفاصيلها والتسجيل.
            </div>
          )}
        </section>
        <section className="dashboard-panel" id="available-courses">
          <h2>الدورات المتاحة للتسجيل</h2>
          <p className="auth-card-intro">
            تظهر الدورات المنشورة والمخصصة لصفك الدراسي. تواصل مع الإدارة عبر واتساب للاشتراك.
          </p>
          {availableCourses.length ? (
            <div className="course-grid">
              {availableCourses.map((course) => {
                const enrollmentStatus = enrollmentStatusByCourse.get(course.id);
                return (
                  <article className="course-card" key={course.id}>
                    <span className="course-icon"><BookOpen size={22} /></span>
                    <h3>{course.title}</h3>
                    <p>{course.description || "تفاصيل الدورة متاحة من صفحة الدورة."}</p>
                    <div className="course-meta">
                      <span>{gradeLabels[course.grade_level] ?? "المرحلة الثانوية"}</span>
                    </div>
                    {enrollmentStatus === "active" ? (
                      <Link className="button button-quiet" href={`/courses/${course.id}`}>افتح الدورة</Link>
                    ) : enrollmentStatus === "pending" ? (
                      <>
                        <span className="status-pill">طلبك قيد المراجعة</span>
                        <Link className="button button-quiet" href={`/courses/${course.id}`}>متابعة الطلب</Link>
                      </>
                    ) : enrollmentStatus === "revoked" ? (
                      <>
                        <span className="status-pill">تم رفض طلب سابق؛ تواصل مع الإدارة</span>
                        <Link className="button button-quiet" href={`/courses/${course.id}`}>تفاصيل الدورة</Link>
                      </>
                    ) : (
                      <Link className="button button-gold" href={`/courses/${course.id}`}>التفاصيل والاشتراك عبر واتساب</Link>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="dashboard-empty">
              لا توجد دورات منشورة ومفتوحة لصفك حاليًا. تابع لوحة الطالب بعد نشر المدرّس دورة جديدة.
            </div>
          )}
        </section>
        <section className="dashboard-panel notifications-preview">
          <div className="dashboard-section-heading">
            <h2>آخر الإشعارات</h2>
            <Link href="/notifications">عرض الكل</Link>
          </div>
          {notifications.length ? notifications.map((notification) => (
            <article className="notification-preview-row" key={notification.id}>
              <span className={`notification-dot ${notification.read_at ? "" : "unread"}`} />
              <div>
                <strong>{notification.title}</strong>
                <p>{notification.body}</p>
              </div>
              {notification.href && <Link href={notification.href}>عرض</Link>}
            </article>
          )) : <div className="dashboard-empty">لا توجد إشعارات جديدة.</div>}
        </section>
      </main>
    </div>
  );
}
