import type { Metadata } from "next";
import Link from "next/link";
import { Bell, GraduationCap } from "lucide-react";
import { publishAnnouncement } from "@/app/actions/admin";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "الإعلانات" };
export const instant = false;

type Announcement = {
  id: string;
  title: string;
  body: string;
  grade_level: string | null;
  target_profile_ids: string[] | null;
  published_at: string | null;
};

const grades: Record<string, string> = {
  first_secondary: "الصف الأول الثانوي",
  second_secondary: "الصف الثاني الثانوي",
  third_secondary: "الصف الثالث الثانوي",
};

export default async function AdminAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ published?: string }>;
}) {
  await requireStaff();
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const [{ data, error }, { data: studentRows, error: studentsError }] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, grade_level, target_profile_ids, published_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("profiles")
      .select("id, full_name, phone, students!inner(grade_level)")
      .eq("role", "student")
      .eq("status", "active")
      .order("full_name")
      .limit(1000),
  ]);
  if (error) throw new Error(`تعذر تحميل الإعلانات: ${error.message}`);
  if (studentsError) throw new Error(`تعذر تحميل قائمة الطلاب: ${studentsError.message}`);
  const students = (studentRows ?? []) as Array<{
    id: string;
    full_name: string;
    phone: string;
    students: { grade_level: string } | Array<{ grade_level: string }>;
  }>;

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>لوحة المدرّس</small></span>
        </Link>
        <div className="topbar-links"><Link href="/admin">لوحة الإدارة</Link><LogoutButton /></div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div><h1>إرسال الإشعارات</h1><p>أرسل إشعارًا لكل الطلاب أو لصف دراسي أو لطالب محدد.</p></div>
        </div>
        {query.published === "1" && <p className="success-message" role="status">تم إرسال الإشعار إلى الطلاب المستهدفين.</p>}
        <section className="dashboard-panel new-course-panel">
          <h2><Bell size={18} /> إشعار جديد</h2>
          <form className="course-editor" action={publishAnnouncement}>
            <label className="form-field"><span>عنوان الإشعار</span><input name="title" minLength={3} maxLength={120} required /></label>
            <label className="form-field"><span>نص الإشعار</span><textarea name="body" rows={4} minLength={3} maxLength={4000} required /></label>
            <label className="form-field">
              <span>إرسال إلى</span>
              <select name="audience" defaultValue="all">
                <option value="all">جميع الطلاب النشطين</option>
                <option value="grade">صف دراسي محدد</option>
                <option value="student">طالب محدد</option>
              </select>
            </label>
            <label className="form-field">
              <span>الصف الدراسي (عند اختيار صف دراسي)</span>
              <select name="grade_level" defaultValue="">
                <option value="">اختر الصف</option>
                {Object.entries(grades).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>الطالب (عند اختيار طالب محدد)</span>
              <select name="target_student_id" defaultValue="">
                <option value="">اختر الطالب</option>
                {students.map((student) => {
                  const details = Array.isArray(student.students) ? student.students[0] : student.students;
                  return (
                    <option key={student.id} value={student.id}>
                      {student.full_name} — {student.phone} ({grades[details?.grade_level ?? ""] ?? "—"})
                    </option>
                  );
                })}
              </select>
            </label>
            <StatusActionButton className="button button-gold">إرسال الإشعار</StatusActionButton>
          </form>
        </section>
        <section className="course-admin-list">
          {((data ?? []) as Announcement[]).map((announcement) => (
            <article className="dashboard-panel course-admin-card" key={announcement.id}>
              <div className="course-admin-heading">
                <div>
                  <h2>{announcement.title}</h2>
                  <p>
                    {announcement.target_profile_ids?.length
                      ? "طالب محدد"
                      : announcement.grade_level
                        ? grades[announcement.grade_level]
                        : "كل الطلاب"}
                  </p>
                </div>
                <span className="course-icon"><Bell size={19} /></span>
              </div>
              <p>{announcement.body}</p>
              {announcement.published_at && <small className="muted-text">{new Date(announcement.published_at).toLocaleString("ar-EG")}</small>}
            </article>
          ))}
          {!data?.length && <div className="dashboard-empty">لم يتم نشر إعلانات بعد.</div>}
        </section>
      </main>
    </div>
  );
}
