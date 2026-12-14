import Link from "next/link";
import { Menu } from "lucide-react";
import { SiteBrand } from "@/app/components/site-brand";

export function SiteHeader() {
  return (
    <header className="site-header" dir="rtl">
      <div className="container header-inner">
        <SiteBrand subtitle="برمجة • روبوتات • ذكاء اصطناعي" />
        <nav className="main-nav" aria-label="التنقل الرئيسي">
          <Link href="/courses">الدورات</Link>
          <Link href="/#features">مسارات التعلّم</Link>
          <Link href="/#about">عن MEGA TECH</Link>
          <Link href="/#contact">تواصل معنا</Link>
        </nav>
        <div className="header-actions">
          <Link className="button button-quiet header-login" href="/login">تسجيل الدخول</Link>
          <Link className="button button-gold header-register" href="/register">أنشئ حسابك</Link>
        </div>
        <details className="mobile-menu">
          <summary aria-label="فتح قائمة التنقل">
            <Menu size={23} />
          </summary>
          <nav aria-label="التنقل على الهاتف">
            <Link href="/courses">الدورات</Link>
            <Link href="/#features">مسارات التعلّم</Link>
            <Link href="/#about">عن MEGA TECH</Link>
            <Link href="/#contact">تواصل معنا</Link>
            <Link href="/register">أنشئ حسابك</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
