import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/app/components/auth-form";
import { SiteBrand } from "@/app/components/site-brand";

export const metadata: Metadata = { title: "إنشاء حساب متعلم" };

export default function RegisterPage() {
  return (
    <div className="auth-shell" dir="rtl">
      <aside className="auth-aside">
        <SiteBrand subtitle="برمجة • روبوتات • ذكاء اصطناعي" />
        <div className="auth-aside-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> ابدأ من هنا</span>
          <h1>فكرتك الأولى تستحق أن تُبنى.</h1>
          <p>أنشئ حسابك، اختر مستواك، وخلي فريقنا يساعدك تبدأ أول مشروع.</p>
        </div>
        <div className="auth-aside-foot">بياناتك محفوظة وفق صلاحيات آمنة</div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <h2>انضم إلى MEGA TECH</h2>
          <p className="auth-card-intro">أرسل بياناتك ومستواك، وسيراجع فريقنا طلبك لتفعيل حسابك.</p>
          <AuthForm mode="signup" />
          <p className="auth-card-intro" style={{ textAlign: "center", marginTop: 16, marginBottom: 0 }}>
            تريد تجربة المنصة أولًا؟ <Link href="/guest" style={{ color: "#9a6e2b", fontWeight: 700 }}>ادخل كزائر</Link>
          </p>
          <p className="auth-card-intro" style={{ textAlign: "center", marginTop: 16, marginBottom: 0 }}>
            <Link href="/" style={{ color: "#9a6e2b", fontWeight: 700 }}>العودة إلى الرئيسية</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
