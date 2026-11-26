import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/app/components/auth-form";

export const metadata: Metadata = { title: "تسجيل الدخول" };

export default function LoginPage() {
  return (
    <div className="auth-shell" dir="rtl">
      <aside className="auth-aside">
        <Link className="brand" href="/">
          <span className="brand-mark">∑</span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>الرياضيات ببساطة</small></span>
        </Link>
        <div className="auth-aside-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> مرحبًا بعودتك</span>
          <h1>خطوتك القادمة تبدأ من هنا.</h1>
          <p>سجّل الدخول إلى حسابك لمتابعة المحتوى المتاح لك بعد تفعيل الحساب.</p>
        </div>
        <div className="auth-aside-foot">منصة الأستاذ أبو أنس · الرياضيات</div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <h2>تسجيل الدخول</h2>
          <p className="auth-card-intro">يدخل الطالب برقم هاتفه المصري أو الإماراتي وكلمة المرور التي أعطاها له المدرّس. ويمكن للمدرّس الدخول ببريده أو رقم هاتفه المؤكد.</p>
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
