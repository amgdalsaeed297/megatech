import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { WhatsAppIcon } from "@/app/components/whatsapp-contact";

export function SiteFooter() {
  const whatsappNumber = (
    process.env.NEXT_PUBLIC_WHATSAPP_CONTACT || "201055880690"
  ).replace(/\D/g, "");
  const hasWhatsappNumber = whatsappNumber && /^\d{10,15}$/.test(whatsappNumber);

  return (
    <footer className="site-footer" dir="rtl">
      <div className="container footer-main">
        <div className="footer-brand">
          <Link className="brand" href="/">
            <span className="brand-mark">
              <GraduationCap size={22} />
            </span>
            <span className="brand-copy">
              <strong>الأستاذ أبو أنس</strong>
              <small>الرياضيات ببساطة</small>
            </span>
          </Link>
          <p>مساحة تعليمية تساعدك على بناء فهم واثق للرياضيات، خطوة بخطوة.</p>
        </div>
        <div>
          <h3>روابط مهمة</h3>
          <Link href="/#courses">الدورات</Link>
          <Link href="/register">إنشاء حساب طالب</Link>
          <Link href="/login">تسجيل الدخول</Link>
          <Link href="/privacy">سياسة الخصوصية</Link>
          <Link href="/terms">الشروط والأحكام</Link>
        </div>
        <div id="contact">
          <h3>تواصل معنا</h3>
          {hasWhatsappNumber ? (
            <>
              <p>للاستفسارات ومتابعة التسجيل، تواصل مع إدارة المنصة.</p>
              <a className="footer-contact" href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">
                <WhatsAppIcon />
                تواصل عبر واتساب
              </a>
            </>
          ) : (
            <p>سيتم عرض قناة التواصل الرسمية بعد ضبطها من إدارة المنصة.</p>
          )}
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© منصة الأستاذ أبو أنس</span>
        <span>جميع الحقوق محفوظة</span>
      </div>
    </footer>
  );
}
