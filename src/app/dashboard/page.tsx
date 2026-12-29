import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, GraduationCap } from "lucide-react";
import { LogoutButton } from "@/app/components/logout-button";
import { requireActiveStudent } from "@/lib/auth";
import { normalizeCourseCategory, type CourseCategory } from "@/lib/courses";
import { isMissingColumnError } from "@/lib/supabase/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerTime } from "@/lib/time";

export const metadata: Metadata = { title: "لوحة الطالب" };
export const instant = false;

type CourseSummary = {
  id: string;
  title: string;
  description: string;
  category: CourseCategory;
  grade_level: string;
};
type Enrollment = {
  id: string;
  status: "pending" | "active" | "revoked";
  courses: CourseSummary | CourseSummary[] | null;
};
type EnrollmentCourseRow = Omit<CourseSummary, "category"> & { category?: string | null };
type EnrollmentRow = {
  id: string;
  status: Enrollment["status"];
  courses: EnrollmentCourseRow | EnrollmentCourseRow[] | null;
};
type AvailableCourse = CourseSummary;
type AvailableCourseRow = Omit<AvailableCourse, "category"> & { category?: string | null };
type StudentDetails = { grade_level: string };
type Notification = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
};
type ExamSummary = {
  id: string;
  course_id: string;
  title: string;
  description: string;
  duration_minutes: number;
  available_from: string | null;
  available_until: string | null;
};

const gradeLabels: Record<string, string> = {
  beginner: "مبتدئ",
  intermediate: "متوسط",
  advanced: "متقدم",
  first_secondary: "الصف الأول الثانوي",
  second_secondary: "الصف الثاني الثانوي",
  third_secondary: "الصف الثالث الثانوي",
};

const categoryLabels: Record<AvailableCourse["category"], string> = {
  programming: "البرمجة",
  robotics: "الروبوتات",
  artificial_intelligence: "الذكاء الاصطناعي",
};

export default async function StudentDashboardPage() {
  const profile = await requireActiveStudent();
  const supabase = await createSupabaseServerClient();
  const { data: studentDetails, error: studentError } = await supabase
    .from("students")
    .select("grade_level")
    .eq("profile_id", profile.id)
    .maybeSingle();
  if (studentError) throw new Error(`تعذر تحميل مستوى التعلّم: ${studentError.message}`);
  if (!studentDetails) throw new Error("لم يتم العثور على مستوى التعلّم لحساب المتعلم.");
  const gradeLevel = (studentDetails as StudentDetails).grade_level;

  const getEnrollmentsWithCategory = () => supabase
      .from("enrollments")
      .select("id, status, courses!inner(id, title, description, category, grade_level)")
      .eq("student_id", profile.id)
      .eq("courses.grade_level", gradeLevel)
      .order("enrolled_at", { ascending: false });
  const getEnrollmentsWithoutCategory = () => supabase
      .from("enrollments")
      .select("id, status, courses!inner(id, title, description, grade_level)")
      .eq("student_id", profile.id)
      .eq("courses.grade_level", gradeLevel)
      .order("enrolled_at", { ascending: false });
  const getAvailableCoursesWithCategory = () => supabase
      .from("courses")
      .select("id, title, description, category, grade_level")
      .eq("grade_level", gradeLevel)
      .eq("status", "published")
      .eq("is_public", true)
      .order("created_at", { ascending: false });
  const getAvailableCoursesWithoutCategory = () => supabase
      .from("courses")
      .select("id, title, description, grade_level")
      .eq("grade_level", gradeLevel)
      .eq("status", "published")
      .eq("is_public", true)
      .order("created_at", { ascending: false });

  const [initialEnrollmentResult, notificationResult, initialCoursesResult] = await Promise.all([
    getEnrollmentsWithCategory(),
    supabase
      .from("notifications")
      .select("id, title, body, href, read_at")
      .eq("recipient_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(5),
    getAvailableCoursesWithCategory(),
  ]);
  let enrollmentRows: EnrollmentRow[] | null = initialEnrollmentResult.data;
  let enrollmentError = initialEnrollmentResult.error;
  if (enrollmentError && isMissingColumnError(enrollmentError, "category")) {
    const fallback = await getEnrollmentsWithoutCategory();
    enrollmentRows = fallback.data;
    enrollmentError = fallback.error;
  }
  let courseRows: AvailableCourseRow[] | null = initialCoursesResult.data;
  let coursesError = initialCoursesResult.error;
  if (coursesError && isMissingColumnError(coursesError, "category")) {
    const fallback = await getAvailableCoursesWithoutCategory();
    courseRows = fallback.data;
    coursesError = fallback.error;
  }
  const { data: notificationRows, error: notificationError } = notificationResult;
  if (enrollmentError) throw new Error(`تعذر تحميل الدورات المسجل بها الطالب: ${enrollmentError.message}`);
  if (notificationError) throw new Error(`تعذر تحميل إشعارات الطالب: ${notificationError.message}`);
  if (coursesError) throw new Error(`تعذر تحميل الدورات المتاحة: ${coursesError.message}`);
  const normalizeEnrollmentCourse = (
    course: EnrollmentCourseRow,
  ) => ({
    ...course,
    category: normalizeCourseCategory(course.category),
  });
  const enrollments = (enrollmentRows ?? []).map((enrollment) => {
    const courses = Array.isArray(enrollment.courses)
      ? enrollment.courses.map(normalizeEnrollmentCourse)
      : enrollment.courses
        ? normalizeEnrollmentCourse(enrollment.courses)
        : null;
    return { ...enrollment, courses };
  });
  const activeEnrollments = enrollments.filter((enrollment) => enrollment.status === "active");
  const activeCourseIds = activeEnrollments.flatMap((enrollment) => {
    const course = Array.isArray(enrollment.courses) ? enrollment.courses[0] : enrollment.courses;
    return course ? [course.id] : [];
  });
  const { data: examRows, error: examError } = activeCourseIds.length
    ? await supabase
        .from("exams")
        .select("id, course_id, title, description, duration_minutes, available_from, available_until")
        .in("course_id", activeCourseIds)
        .eq("is_published", true)
        .order("created_at", { ascending: false })
    : { data: [], error: null };
  if (examError) throw new Error(`تعذر تحميل الاختبارات: ${examError.message}`);
  const now = getServerTime();
  const exams = ((examRows ?? []) as ExamSummary[]).filter((exam) =>
    (!exam.available_from || new Date(exam.available_from).getTime() <= now) &&
    (!exam.available_until || new Date(exam.available_until).getTime() >= now),
  );
  const enrollmentStatusByCourse = new Map(
    enrollments.flatMap((enrollment) => {
      const course = Array.isArray(enrollment.courses) ? enrollment.courses[0] : enrollment.courses;
      return course ? [[course.id, enrollment.status] as const] : [];
    }),
  );
  const availableCourses: AvailableCourse[] = (courseRows ?? []).map((course) => ({
    ...course,
    category: normalizeCourseCategory(course.category),
  }));
  const notifications = (notificationRows ?? []) as Notification[];

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>MEGA TECH</strong><small>مساحة الطالب</small></span>
        </Link>
        <div className="topbar-links">
          <Link href="/">الرئيسية</Link>
          <Link href="/dashboard#available-courses">الدورات المتاحة</Link>
          <Link href="/dashboard#exams">الاختبارات</Link>
          <Link href="/notifications">الإشعارات</Link>
          <LogoutButton />
        </div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <h1>أهلاً يا {profile.full_name}</h1>
            <p>مساحتك لمتابعة مساراتك ودوراتك التقنية.</p>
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
                      <span>{categoryLabels[course.category] ?? "البرمجة"} · {gradeLabels[course.grade_level] ?? "مستوى تعلّم"}</span>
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
            تظهر الدورات المنشورة المناسبة لمستواك. تواصل مع الإدارة عبر واتساب للاشتراك.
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
                      <span>{categoryLabels[course.category] ?? "البرمجة"} · {gradeLabels[course.grade_level] ?? "مستوى تعلّم"}</span>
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
              لا توجد دورات منشورة لمستواك حاليًا. تابع لوحة الطالب بعد نشر دورة جديدة.
            </div>
          )}
        </section>
        <section className="dashboard-panel" id="exams">
          <h2>الاختبارات</h2>
          {exams.length ? (
            <div className="course-grid">
              {exams.map((exam) => (
                <article className="course-card" key={exam.id}>
                  <span className="course-icon"><GraduationCap size={22} /></span>
                  <h3>{exam.title}</h3>
                  <p>{exam.description || "اختبار تفاعلي من اختيار من متعدد."}</p>
                  <div className="course-meta">
                    <span>{exam.duration_minutes} دقيقة</span>
                    {exam.available_until && <span>{new Date(exam.available_until).toLocaleString("ar-EG")}</span>}
                  </div>
                  <Link className="button button-gold" href={`/exams/${exam.id}`}>بدء الاختبار</Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty">لا توجد اختبارات متاحة حاليًا.</div>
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
