import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock3, MessageCircle } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
import { getWhatsAppContactUrl } from "@/app/components/whatsapp-contact";

export const metadata: Metadata = { title: "حالة الحساب" };
export const instant = false;

type Props = {
  searchParams: Promise<{ submitted?: string }>;
};

const statusContent = {
  pending: {
    title: "حسابك قيد المراجعة",
    body: "تم استلام بياناتك بدون إرسال بريد إلكتروني. سيراجع المدرّس طلبك وينشئ حساب الدخول يدويًا عند الموافقة. تواصل معنا عبر واتساب للمتابعة، ولا ترسل كلمة مرورك.",
    icon: Clock3,
  },
  suspended: {
    title: "حسابك موقوف مؤقتًا",
    body: "لا يمكن الدخول إلى المحتوى حاليًا. يرجى التواصل مع إدارة المنصة لمعرفة المزيد.",
    icon: Clock3,
  },
  rejected: {
    title: "تعذر تفعيل الحساب",
    body: "لم تتم الموافقة على طلب التسجيل. يمكنك التواصل مع إدارة المنصة للاستفسار.",
    icon: Clock3,
  },
} as const;

export default async function PendingPage({ searchParams }: Props) {
  const query = await searchParams;
  const isNewSubmission = query.submitted === "1";
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const profile = await getCurrentProfile();

  if (!isNewSubmission && profile?.status === "active") {
    redirect(profile.role === "student" ? "/dashboard" : "/admin");
  }

  const status = profile?.status === "suspended" || profile?.status === "rejected"
    ? profile.status
    : "pending";
  const content = statusContent[status];
  const Icon = isNewSubmission ? CheckCircle2 : content.icon;
  const whatsappMessage = profile && !isNewSubmission
    ? `السلام عليكم، أنا ${profile.full_name}، أرسلت طلب إنشاء حساب في منصة MEGA TECH. رقم الهاتف: ${profile.phone}. أرجو مراجعة الحساب وتفعيله.`
    : "السلام عليكم، أرسلت طلب إنشاء حساب طالب في منصة MEGA TECH. أرجو مراجعة بياناتي وتفعيل الحساب.";
  const whatsappUrl = getWhatsAppContactUrl(whatsappMessage);

  return (
    <main className="status-page" dir="rtl">
      <section className="status-card">
        <span className="status-icon"><Icon size={28} /></span>
        <h1>{isNewSubmission ? "تم استلام طلب التسجيل" : content.title}</h1>
        <p>{content.body}</p>
        {profile && !isNewSubmission ? (
          <p style={{ marginTop: 10 }}>
            الحساب: {profile.full_name}
            {profile.role === "student" && profile.status === "pending" ? ` · ${profile.phone}` : ""}
          </p>
        ) : null}
        {status === "pending" && whatsappUrl && (
          <a className="button button-gold" href={whatsappUrl} target="_blank" rel="noreferrer">
            <MessageCircle size={17} /> تواصل معنا لتفعيل الحساب
          </a>
        )}
        <Link className="button button-quiet" href="/login">العودة إلى تسجيل الدخول</Link>
      </section>
    </main>
  );
}
