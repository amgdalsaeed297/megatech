import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, GraduationCap, Users } from "lucide-react";
import { addStudentToCourse } from "@/app/actions/admin";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "إضافة طلاب للدورة" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ added?: string }>;
};

type Student = {
  id: string;
  full_name: string;
  phone: string;
  students: Array<{ grade_level: string }> | null;
};

type Enrollment = {
  student_id: string;
  status: "pending" | "active" | "revoked";
};

const gradeLabels: Record<string, string> = {
  first_secondary: "الأول الثانوي",
  second_secondary: "الثاني الثانوي",
  third_secondary: "الثالث الثانوي",
};

const enrollmentLabels: Record<Enrollment["status"], string> = {
  pending: "طلب قيد المراجعة",
  active: "مسجل",
  revoked: "مرفوض سابقًا",
};

export default async function CourseStudentsPage({ params, searchParams }: Props) {
  await requireStaff();
  const { id } = await params;
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id, title, grade_level, status")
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

  const [{ data: studentRows, error: studentsError }, { data: enrollmentRows, error: enrollmentsError }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, students!inner(grade_level)")
      .eq("role", "student")
      .eq("status", "active")
      .eq("students.grade_level", course.grade_level)
      .order("full_name"),
    supabase
      .from("enrollments")
      .select("student_id, status")
      .eq("course_id", course.id),
  ]);
  if (studentsError) throw new Error(`تعذر تحميل الطلاب: ${studentsError.message}`);
  if (enrollmentsError) throw new Error(`تعذر تحميل تسجيلات الدورة: ${enrollmentsError.message}`);

  const students = (studentRows ?? []) as Student[];
  const enrollments = (enrollmentRows ?? []) as Enrollment[];
  const statusByStudent = new Map(enrollments.map(({ student_id, status }) => [student_id, status]));
  const eligibleStudents = students.filter((student) => statusByStudent.get(student.id) !== "active");

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>إدارة الدورة</small></span>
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
            <h1>طلاب دورة {course.title}</h1>
            <p>أضف طالبًا نشطًا من {gradeLabels[course.grade_level] ?? "الصف الدراسي"} إلى الدورة.</p>
          </div>
          <span className="status-pill"><Users size={14} /> {enrollments.filter(({ status }) => status === "active").length} طالب مسجل</span>
        </div>

        {query.added === "1" && (
          <p className="success-message" role="status">تمت إضافة الطالب إلى الدورة بنجاح.</p>
        )}

        <section className="dashboard-panel">
          <h2>إضافة طالب</h2>
          {course.status !== "published" ? (
            <p className="form-message" role="alert">انشر الدورة أولًا حتى تتمكن من إضافة الطلاب إليها.</p>
          ) : eligibleStudents.length ? (
            <form className="course-editor" action={addStudentToCourse}>
              <input type="hidden" name="course_id" value={course.id} />
              <label className="form-field">
                <span>الطالب — الحسابات النشطة المطابقة للصف فقط</span>
                <select name="student_id" required defaultValue="">
                  <option value="" disabled>اختر طالبًا</option>
                  {eligibleStudents.map((student) => {
                    const enrollmentStatus = statusByStudent.get(student.id);
                    return (
                      <option key={student.id} value={student.id}>
                        {student.full_name} — {student.phone}
                        {enrollmentStatus ? ` (${enrollmentLabels[enrollmentStatus]})` : ""}
                      </option>
                    );
                  })}
                </select>
              </label>
              <StatusActionButton className="button button-gold">إضافة الطالب للدورة</StatusActionButton>
            </form>
          ) : (
            <div className="dashboard-empty">لا يوجد طلاب نشطون غير مسجلين في هذه الدورة من نفس الصف.</div>
          )}
        </section>

        <section className="dashboard-panel">
          <h2>طلاب الدورة</h2>
          {enrollments.length ? (
            <div className="student-table-wrap">
              <table className="student-table">
                <thead>
                  <tr><th>حالة التسجيل</th><th>الطالب</th><th>رقم الهاتف</th></tr>
                </thead>
                <tbody>
                  {students.filter((student) => statusByStudent.has(student.id)).map((student) => (
                    <tr key={student.id}>
                      <td><span className="status-pill">{enrollmentLabels[statusByStudent.get(student.id)!]}</span></td>
                      <td>{student.full_name}</td>
                      <td dir="ltr">{student.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="dashboard-empty">لم تتم إضافة أي طلاب إلى الدورة بعد.</div>
          )}
        </section>
      </main>
    </div>
  );
}
