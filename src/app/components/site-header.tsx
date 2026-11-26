import Link from "next/link";
import { GraduationCap, Menu } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="site-header" dir="rtl">
      <div className="container header-inner">
        <Link className="brand" href="/" aria-label="منصة الأستاذ أبو أنس - الرئيسية">
          <span className="brand-mark">
            <GraduationCap size={23} strokeWidth={1.8} />
          </span>
          <span className="brand-copy">
            <strong>الأستاذ أبو أنس</strong>
            <small>الرياضيات ببساطة</small>
          </span>
        </Link>
        <nav className="main-nav" aria-label="التنقل الرئيسي">
          <Link href="/#courses">الدورات</Link>
          <Link href="/#features">مميزات المنصة</Link>
          <Link href="/#about">عن الأستاذ</Link>
          <Link href="/#contact">تواصل معنا</Link>
        </nav>
        <div className="header-actions">
          <Link className="button button-quiet header-login" href="/login">تسجيل الدخول</Link>
          <Link className="button button-gold header-register" href="/register">أنشئ حسابك</Link>
        </div>
        <Link className="mobile-menu" href="/#courses" aria-label="اذهب إلى الدورات">
          <Menu size={23} />
        </Link>
      </div>
    </header>
  );
}
