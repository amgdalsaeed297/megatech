import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Users } from "lucide-react";
import {
  changeStudentPassword,
  changeStudentStatus,
  createStudentAccount,
  deleteStudentAccount,
  rejectStudentSignupRequest,
} from "@/app/actions/admin";
import { DeleteStudentButton } from "@/app/components/delete-student-button";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "إدارة الطلاب" };
export const instant = false;

type StudentRequest = {
  id: string;
  full_name: string;
  phone: string;
  status: "pending" | "active" | "suspended" | "rejected";
  created_at: string;
  students: Array<{ grade_level: string }> | null;
};

type SignupRequest = {
  id: string;
  full_name: string;
  phone: string;
  parent_phone: string;
  grade_level: string;
  created_at: string;
};

const statusLabels: Record<StudentRequest["status"], string> = {
  pending: "قيد المراجعة",
  active: "نشط",
  suspended: "موقوف",
  rejected: "مرفوض",
};

const gradeLabels: Record<string, string> = {
  beginner: "مبتدئ",
  intermediate: "متوسط",
  advanced: "متقدم",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; rejected?: string; passwordChanged?: string; studentDeleted?: string; statusChanged?: string }>;
}) {
  const query = await searchParams;
  const admin = await requireStaff();
  const canCreateStudentAccounts = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const supabase = await createSupabaseServerClient();
  const [{ data, error }, { count: pendingCount, error: countError }, { data: requestRows, error: requestError }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, status, created_at, students(grade_level)")
      .eq("role", "student")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "student")
      .eq("status", "pending"),
    supabase
      .from("student_signup_requests")
      .select("id, full_name, phone, parent_phone, grade_level, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const students = (data ?? []) as StudentRequest[];
  const signupRequests = (requestRows ?? []) as SignupRequest[];

  if (error) {
    console.error("تعذر تحميل قائمة الطلاب:", error.message);
  }
  if (countError) {
    console.error("تعذر تحميل عدد طلبات التسجيل:", countError.message);
  }
  if (requestError) {
    console.error("تعذر تحميل طلبات إنشاء الحساب:", requestError.message);
  }

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>MEGA TECH</strong><small>{admin.role === "teacher" ? "مساحة المدرّس" : "لوحة الإدارة"}</small></span>
        </Link>
        <div className="topbar-links">
          <span>{admin.role === "teacher" ? "فريق MEGA TECH" : "إدارة MEGA TECH"}</span>
          <Link href="/admin/courses">إدارة الدورات</Link>
          <Link href="/admin/announcements">إرسال الإشعارات</Link>
          {admin.role === "super_admin" && (
            <>
              <Link href="/admin/enrollments">طلبات الالتحاق</Link>
            </>
          )}
          <Link href="/">عرض الموقع</Link>
          <LogoutButton />
        </div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <h1>إدارة الطلاب</h1>
            <p>راجع طلبات التسجيل وتحكّم في حالة حسابات الطلاب.</p>
          </div>
          <span className="status-pill"><Users size={14} /> {(pendingCount ?? 0) + signupRequests.length} طلب قيد المراجعة</span>
        </div>
        {query.created === "1" && (
          <p className="success-message" role="status">
            تم إنشاء حساب الطالب وتفعيله. سلّمه كلمة المرور المؤقتة التي اخترتها بطريقة خاصة.
          </p>
        )}
        {query.rejected === "1" && (
          <p className="success-message" role="status">تم رفض طلب التسجيل.</p>
        )}
        {query.passwordChanged === "1" && (
          <p className="success-message" role="status">تم تغيير كلمة مرور الطالب.</p>
        )}
        {query.studentDeleted === "1" && (
          <p className="success-message" role="status">تم حذف حساب الطالب نهائيًا.</p>
        )}
        {query.statusChanged === "active" && (
          <p className="success-message" role="status">تم تفعيل حساب الطالب ويمكنه تسجيل الدخول الآن.</p>
        )}
        {query.statusChanged === "suspended" && (
          <p className="success-message" role="status">تم إيقاف حساب الطالب ومنع تسجيل الدخول مؤقتًا.</p>
        )}
        {query.statusChanged === "rejected" && (
          <p className="success-message" role="status">تم رفض حساب الطالب ومنع تسجيل الدخول.</p>
        )}
        <section className="dashboard-panel">
          <h2>طلبات إنشاء حساب جديد ({signupRequests.length})</h2>
          {signupRequests.length ? (
            <div className="student-table-wrap">
              <table className="student-table">
                <thead>
                  <tr>
                    <th>الطالب</th>
                    <th>هاتف الطالب</th>
                    <th>هاتف ولي الأمر</th>
                    <th>المستوى</th>
                    <th>تاريخ الطلب</th>
                    <th>مراجعة الطلب</th>
                  </tr>
                </thead>
                <tbody>
                  {signupRequests.map((request) => (
                    <tr key={request.id}>
                      <td>{request.full_name}</td>
                      <td dir="ltr">{request.phone}</td>
                      <td dir="ltr">{request.parent_phone}</td>
                      <td>{gradeLabels[request.grade_level] ?? "—"}</td>
                      <td>{new Date(request.created_at).toLocaleDateString("ar-EG")}</td>
                      <td>
                        <div className="signup-review-actions">
                          {canCreateStudentAccounts ? (
                            <form className="student-actions" action={createStudentAccount}>
                              <input type="hidden" name="request_id" value={request.id} />
                              <input
                                className="small-input"
                                name="password"
                                type="password"
                                minLength={10}
                                maxLength={128}
                                autoComplete="new-password"
                                placeholder="كلمة مرور الطالب (10 أحرف+)"
                                aria-label={`كلمة مرور الطالب ${request.full_name}`}
                                required
                              />
                              <StatusActionButton className="small-button approve">تفعيل</StatusActionButton>
                            </form>
                          ) : (
                            <span className="form-message" role="alert">إعداد الخادم مطلوب لإنشاء الحساب</span>
                          )}
                          <form action={rejectStudentSignupRequest}>
                            <input type="hidden" name="request_id" value={request.id} />
                            <StatusActionButton className="small-button reject">رفض</StatusActionButton>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="dashboard-empty">لا توجد طلبات جديدة لإنشاء الحسابات.</div>
          )}
          {canCreateStudentAccounts ? (
            <p className="auth-card-intro">عند التفعيل، اختر كلمة مرور من 10 أحرف على الأقل وسلّمها للطالب بطريقة خاصة. يسجل الطالب الدخول برقم هاتفه وكلمة المرور؛ لا يُرسل النظام بريدًا إلكترونيًا.</p>
          ) : (
            <p className="form-message" role="alert">
              إنشاء الحسابات اليدوي غير مهيأ بعد. أضف SUPABASE_SERVICE_ROLE_KEY إلى متغيرات الخادم السرية ثم أعد تشغيل التطبيق؛ لا تضعه ضمن NEXT_PUBLIC_*.
            </p>
          )}
        </section>
        <section className="dashboard-panel">
          <h2>حسابات الطلاب</h2>
          {students.length ? (
            <div className="student-table-wrap">
              <table className="student-table">
                <thead>
                  <tr>
                    <th>الطالب</th>
                    <th>الهاتف</th>
                    <th>الصف</th>
                    <th>الحالة</th>
                    <th>تاريخ التسجيل</th>
                    <th>الإجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => {
                    const details = student.students?.[0];
                    return (
                      <tr key={student.id}>
                        <td>{student.full_name}</td>
                        <td dir="ltr">{student.phone}</td>
                        <td>{details ? gradeLabels[details.grade_level] : "—"}</td>
                        <td><span className="status-pill">{statusLabels[student.status]}</span></td>
                        <td>{new Date(student.created_at).toLocaleDateString("ar-EG")}</td>
                        <td>
                          <div className="student-actions">
                            <form className="student-actions" action={changeStudentPassword}>
                              <input type="hidden" name="student_id" value={student.id} />
                              <input
                                className="small-input"
                                name="password"
                                type="password"
                                minLength={10}
                                maxLength={128}
                                autoComplete="new-password"
                                placeholder="كلمة مرور جديدة (10 أحرف+)"
                                aria-label={`كلمة مرور جديدة للطالب ${student.full_name}`}
                                required
                              />
                              <StatusActionButton className="small-button approve">تغيير كلمة المرور</StatusActionButton>
                            </form>
                            {student.status !== "active" && (
                              <form className="inline-form" action={changeStudentStatus}>
                                <input type="hidden" name="student_id" value={student.id} />
                                <input type="hidden" name="status" value="active" />
                                <StatusActionButton className="small-button approve">تفعيل</StatusActionButton>
                              </form>
                            )}
                            {student.status === "active" && (
                              <form className="inline-form" action={changeStudentStatus}>
                                <input type="hidden" name="student_id" value={student.id} />
                                <input type="hidden" name="status" value="suspended" />
                                <StatusActionButton className="small-button">إيقاف</StatusActionButton>
                              </form>
                            )}
                            {student.status === "pending" && (
                              <form className="inline-form" action={changeStudentStatus}>
                                <input type="hidden" name="student_id" value={student.id} />
                                <input type="hidden" name="status" value="rejected" />
                                <StatusActionButton className="small-button reject">رفض</StatusActionButton>
                              </form>
                            )}
                            <form className="inline-form" action={deleteStudentAccount}>
                              <input type="hidden" name="student_id" value={student.id} />
                              <DeleteStudentButton studentName={student.full_name} />
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="dashboard-empty">لا توجد حسابات طلاب مسجلة حتى الآن.</div>
          )}
        </section>
      </main>
    </div>
  );
}
