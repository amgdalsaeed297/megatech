import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CheckCircle2, Clock3, Eye, GraduationCap, Play } from "lucide-react";

export const metadata: Metadata = { title: "معاينة حساب الطالب" };

const demoCourses = [
  {
    title: "أساسيات الجبر",
    grade: "الصف الأول الثانوي",
    lessons: [
      { title: "مراجعة العمليات على الأعداد", duration: "12 دقيقة" },
      { title: "تبسيط المقادير الجبرية", duration: "18 دقيقة" },
      { title: "حل المعادلات الخطية", duration: "15 دقيقة" },
    ],
  },
  {
    title: "مقدمة في الهندسة",
    grade: "الصف الأول الثانوي",
    lessons: [
      { title: "الزوايا والعلاقات بينها", duration: "14 دقيقة" },
      { title: "المثلثات وخصائصها", duration: "20 دقيقة" },
    ],
  },
];

export default function GuestPreviewPage() {
  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>معاينة الطالب</small></span>
        </Link>
        <div className="topbar-links">
          <Link href="/login">تسجيل الدخول</Link>
          <Link href="/register">إنشاء حساب</Link>
        </div>
      </header>
      <main className="container dashboard-content">
        <div className="guest-demo-notice" role="note">
          <Eye size={18} />
          <span>هذه معاينة تجريبية للزوار. لا يتم إنشاء حساب أو حفظ تقدمك أو إرسال أي بيانات.</span>
        </div>
        <div className="dashboard-welcome">
          <div>
            <h1>أهلاً بك، طالبنا الزائر</h1>
            <p>استكشف شكل لوحة الطالب والدروس قبل إنشاء حسابك.</p>
          </div>
          <span className="status-pill"><CheckCircle2 size={14} /> حساب تجريبي</span>
        </div>

        <section className="dashboard-panel">
          <h2>دوراتي التجريبية</h2>
          <div className="course-grid">
            {demoCourses.map((course) => (
              <article className="course-card" key={course.title}>
                <span className="course-icon"><BookOpen size={22} /></span>
                <h3>{course.title}</h3>
                <p>محتوى تجريبي للتعرّف على طريقة عرض الدورات والدروس.</p>
                <div className="course-meta">
                  <span>{course.grade}</span>
                  <span className="course-price">معاينة</span>
                </div>
                <ul className="guest-lesson-list">
                  {course.lessons.map((lesson) => (
                    <li key={lesson.title}>
                      <span><Play size={13} /> {lesson.title}</span>
                      <small><Clock3 size={12} /> {lesson.duration}</small>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <div className="guest-demo-actions">
          <Link className="button button-gold" href="/register">إنشاء حساب طالب</Link>
          <Link className="button button-quiet" href="/">العودة إلى الرئيسية</Link>
        </div>
      </main>
    </div>
  );
}
