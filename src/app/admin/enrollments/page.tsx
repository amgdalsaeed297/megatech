import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Users } from "lucide-react";
import { reviewEnrollment } from "@/app/actions/admin";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireSuperAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "طلبات الالتحاق" };
export const instant = false;

type Request = {
  id: string;
  student_id: string;
  course_id: string;
  enrolled_at: string;
  profiles: { full_name: string; phone: string } | Array<{ full_name: string; phone: string }> | null;
  courses: { title: string } | Array<{ title: string }> | null;
};

export default async function EnrollmentRequestsPage() {
  await requireSuperAdmin();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("enrollments")
    .select("id, student_id, course_id, enrolled_at, profiles(full_name, phone), courses(title)")
    .eq("status", "pending")
    .order("enrolled_at", { ascending: true })
    .limit(200);
  if (error) throw new Error(`تعذر تحميل طلبات الالتحاق: ${error.message}`);
  const requests = (data ?? []) as Request[];
  const first = <T,>(record: T | T[] | null) => Array.isArray(record) ? record[0] : record;

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>إدارة المنصة</small></span>
        </Link>
        <div className="topbar-links"><Link href="/admin">لوحة الإدارة</Link><LogoutButton /></div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div><h1>طلبات الالتحاق</h1><p>راجع طلبات الالتحاق ووافق عليها أو ارفضها.</p></div>
          <span className="status-pill"><Users size={14} /> {requests.length} طلب معلق</span>
        </div>
        <section className="dashboard-panel">
          <h2>الطلبات المعلقة</h2>
          {requests.length ? (
            <div className="student-table-wrap">
              <table className="student-table">
                <thead><tr><th>الطالب</th><th>رقم الهاتف</th><th>الدورة</th><th>تاريخ الطلب</th><th>الإجراء</th></tr></thead>
                <tbody>
                  {requests.map((request) => {
                    const student = first(request.profiles);
                    const course = first(request.courses);
                    return (
                      <tr key={request.id}>
                        <td>{student?.full_name ?? "طالب"}</td>
                        <td dir="ltr">{student?.phone ?? "—"}</td>
                        <td>{course?.title ?? "دورة"}</td>
                        <td>{new Date(request.enrolled_at).toLocaleDateString("ar-EG")}</td>
                        <td>
                          <div className="student-actions">
                            {(["approve", "reject"] as const).map((decision) => (
                              <form className="inline-form" action={reviewEnrollment} key={decision}>
                                <input type="hidden" name="enrollment_id" value={request.id} />
                                <input type="hidden" name="decision" value={decision} />
                                <StatusActionButton className={`small-button ${decision === "approve" ? "approve" : "reject"}`}>
                                  {decision === "approve" ? "قبول" : "رفض"}
                                </StatusActionButton>
                              </form>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <div className="dashboard-empty">لا توجد طلبات التحاق معلقة.</div>}
        </section>
      </main>
    </div>
  );
}
