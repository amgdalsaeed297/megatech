import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Wallet } from "lucide-react";
import { reviewPayment } from "@/app/actions/admin";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { requireSuperAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "مراجعة المدفوعات" };
export const instant = false;

type Payment = {
  id: string;
  amount: number;
  method: string;
  status: "pending" | "approved" | "rejected" | "refunded";
  transaction_reference: string | null;
  receipt_path: string | null;
  created_at: string;
  profiles: { full_name: string; phone: string } | Array<{ full_name: string; phone: string }> | null;
  courses: { title: string } | Array<{ title: string }> | null;
};

const methodLabels: Record<string, string> = {
  vodafone_cash: "Vodafone Cash",
  instapay: "InstaPay",
  online_gateway: "بوابة إلكترونية",
};

export default async function PaymentsReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ reviewed?: string }>;
}) {
  await requireSuperAdmin();
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("payments")
    .select("id, amount, method, status, transaction_reference, receipt_path, created_at, profiles(full_name, phone), courses(title)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`تعذر تحميل المدفوعات: ${error.message}`);
  const records = (data ?? []) as Payment[];
  const first = <T,>(record: T | T[] | null) => Array.isArray(record) ? record[0] : record;

  const receiptPaths = [...new Set(records.flatMap((payment) => payment.receipt_path ? [payment.receipt_path] : []))];
  const receiptUrls = new Map<string, string>();
  if (receiptPaths.length) {
    const { data: receipts, error: receiptsError } = await supabase.storage
      .from("payment-receipts")
      .createSignedUrls(receiptPaths, 60 * 10);
    if (receiptsError) throw new Error(`تعذر فتح إيصالات الدفع: ${receiptsError.message}`);
    for (const receipt of receipts ?? []) {
      if (receipt.error || !receipt.path || !receipt.signedUrl) {
        throw new Error(`تعذر فتح إيصال الدفع: ${receipt.error ?? "لم يُرجع التخزين رابطًا صالحًا."}`);
      }
      receiptUrls.set(receipt.path, receipt.signedUrl);
    }
  }
  const payments = records.map((payment) => {
    const receiptUrl = payment.receipt_path ? receiptUrls.get(payment.receipt_path) : null;
    if (payment.receipt_path && !receiptUrl) {
      throw new Error("تعذر فتح إيصال الدفع: لم يُرجع التخزين رابطًا صالحًا.");
    }
    return { ...payment, receiptUrl };
  });
  const pendingCount = payments.filter((payment) => payment.status === "pending").length;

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
          <div><h1>مراجعة المدفوعات</h1><p>تحقق من مرجع التحويل والإيصال قبل اعتماد الدفع.</p></div>
          <span className="status-pill"><Wallet size={14} /> {pendingCount} قيد المراجعة</span>
        </div>
        {query.reviewed === "1" && <p className="success-message" role="status">تم تحديث حالة الدفع.</p>}
        <section className="dashboard-panel">
          <h2>سجل التحويلات</h2>
          {payments.length ? (
            <div className="student-table-wrap">
              <table className="student-table">
                <thead><tr><th>الطالب</th><th>الدورة</th><th>المبلغ</th><th>الطريقة</th><th>المرجع</th><th>الإيصال</th><th>الحالة والإجراء</th></tr></thead>
                <tbody>
                  {payments.map((payment) => {
                    const student = first(payment.profiles);
                    const course = first(payment.courses);
                    return (
                      <tr key={payment.id}>
                        <td>{student?.full_name ?? "طالب"}<br /><small dir="ltr">{student?.phone}</small></td>
                        <td>{course?.title ?? "دورة"}</td>
                        <td>{Number(payment.amount).toLocaleString("ar-EG")} د.إ</td>
                        <td>{methodLabels[payment.method] ?? payment.method}</td>
                        <td>{payment.transaction_reference ?? "—"}</td>
                        <td>{payment.receiptUrl ? <a className="receipt-link" href={payment.receiptUrl} target="_blank" rel="noreferrer">عرض الإيصال</a> : "غير متاح"}</td>
                        <td>
                          {payment.status === "pending" ? (
                            <div className="student-actions">
                              {(["approve", "reject"] as const).map((decision) => (
                                <form className="inline-form" action={reviewPayment} key={decision}>
                                  <input type="hidden" name="payment_id" value={payment.id} />
                                  <input type="hidden" name="decision" value={decision} />
                                  <StatusActionButton className={`small-button ${decision === "approve" ? "approve" : "reject"}`}>
                                    {decision === "approve" ? "اعتماد" : "رفض"}
                                  </StatusActionButton>
                                </form>
                              ))}
                            </div>
                          ) : <span className="status-pill">{payment.status === "approved" ? "معتمد" : payment.status === "rejected" ? "مرفوض" : "مسترد"}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <div className="dashboard-empty">لا توجد تحويلات مسجلة.</div>}
        </section>
      </main>
    </div>
  );
}
