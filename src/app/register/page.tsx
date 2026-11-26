import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/app/components/auth-form";

export const metadata: Metadata = { title: "إنشاء حساب طالب" };

export default function RegisterPage() {
  return (
    <div className="auth-shell" dir="rtl">
      <aside className="auth-aside">
        <Link className="brand" href="/">
          <span className="brand-mark">∑</span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>الرياضيات ببساطة</small></span>
        </Link>
        <div className="auth-aside-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> حسابك الدراسي</span>
          <h1>ابدأ رحلتك في الرياضيات.</h1>
          <p>أرسل بياناتك فقط، وسيراجعها المدرّس وينشئ حساب الدخول يدويًا عند الموافقة.</p>
        </div>
        <div className="auth-aside-foot">بياناتك محفوظة وفق صلاحيات آمنة</div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <h2>إنشاء حساب طالب</h2>
          <p className="auth-card-intro">لا نطلب بريدًا إلكترونيًا أو كلمة مرور هنا. أنشئ طلبًا برقم هاتف مصري أو إماراتي، ثم راجع المدرّس لإنشاء حسابك.</p>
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
