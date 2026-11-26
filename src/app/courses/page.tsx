import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter } from "@/app/components/site-footer";
import { SiteHeader } from "@/app/components/site-header";
import { PublicCourseGrid } from "@/app/components/public-course-grid";

export const metadata: Metadata = { title: "الدورات" };
export const instant = false;

export default function CoursesPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="section section-paper">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">دورات MEGA TECH</span>
              <h1>اختار دورتك وابدأ التعلّم</h1>
              <p>تصفّح الدورات المنشورة في البرمجة والروبوتات والذكاء الاصطناعي.</p>
            </div>
            <Suspense fallback={
              <div className="course-grid" aria-busy="true" aria-live="polite">
                <div className="empty-courses"><p>جارٍ تحميل الدورات...</p></div>
              </div>
            }>
              <PublicCourseGrid />
            </Suspense>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
