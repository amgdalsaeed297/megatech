import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/app/components/auth-form";
import { SiteBrand } from "@/app/components/site-brand";

export const metadata: Metadata = { title: "تسجيل الدخول" };

export default function LoginPage() {
  return (
    <div className="auth-shell" dir="rtl">
      <aside className="auth-aside">
        <SiteBrand subtitle="برمجة • روبوتات • ذكاء اصطناعي" />
        <div className="auth-aside-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> سعيدون بعودتك</span>
          <h1>مشروعك القادم يبدأ بخطوة.</h1>
          <p>سجّل دخولك وواصل التعلّم وصناعة أفكارك التقنية.</p>
        </div>
        <div className="auth-aside-foot">مساحة آمنة لمشاريعك وتقدّمك</div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <h2>تسجيل الدخول</h2>
          <p className="auth-card-intro">استخدم رقم هاتفك وكلمة المرور للعودة إلى دوراتك ومشاريعك.</p>
          <AuthForm mode="login" />
          <p className="auth-card-intro" style={{ textAlign: "center", marginTop: 16, marginBottom: 0 }}>
            تريد تجربة المنصة؟ <Link href="/guest" style={{ color: "#9a6e2b", fontWeight: 700 }}>ادخل كزائر</Link>
          </p>
          <p className="auth-card-intro" style={{ textAlign: "center", marginTop: 16, marginBottom: 0 }}>
            <Link href="/" style={{ color: "#9a6e2b", fontWeight: 700 }}>العودة إلى الرئيسية</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
