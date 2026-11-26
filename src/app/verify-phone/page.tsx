import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { AuthAside } from "@/app/components/auth-aside";
import { VerifyPhoneForm } from "@/app/components/verify-phone-form";

export const metadata: Metadata = { title: "تأكيد رقم الهاتف" };
export const instant = false;

export default async function VerifyPhonePage() {
  const cookieStore = await cookies();
  const phone = cookieStore.get("abo-waql-pending-phone")?.value;

  return (
    <div className="auth-shell" dir="rtl">
      <AuthAside
        eyebrow="خطوة أمان إضافية"
        title="أكد رقم هاتفك."
        description="أرسلنا رمز تحقق إلى الهاتف الذي استخدمته في التسجيل."
      />
      <main className="auth-main">
        <div className="auth-card">
          <h2>تأكيد رقم الهاتف</h2>
          <p className="auth-card-intro">
            {phone
              ? `أدخل الرمز المرسل إلى الرقم المنتهي بـ ${phone.slice(-4)}.`
              : "أدخل رمز التحقق المرسل إلى رقم الهاتف المسجل."}
          </p>
          {phone ? (
            <VerifyPhoneForm />
          ) : (
            <Link className="button button-gold auth-submit" href="/register">
              إعادة بدء التسجيل
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
