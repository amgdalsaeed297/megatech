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
        <Link className="mobile-menu" href="/#courses" aria-label="اذهب إلى الدورات">
          <Menu size={23} />
        </Link>
      </div>
    </header>
  );
}
