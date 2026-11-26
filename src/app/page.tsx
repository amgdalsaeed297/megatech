import { Suspense } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  GraduationCap,
  Layers3,
  NotebookPen,
  Play,
  Sparkles,
} from "lucide-react";
import { connection } from "next/server";
import { SiteFooter } from "@/app/components/site-footer";
import { SiteHeader } from "@/app/components/site-header";
import { getWhatsAppContactUrl } from "@/app/components/whatsapp-contact";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
import { getPublicCourses, type PublicCourse } from "@/lib/supabase/public-courses";

const gradeLabels: Record<string, string> = {
  first_secondary: "الصف الأول الثانوي",
  second_secondary: "الصف الثاني الثانوي",
  third_secondary: "الصف الثالث الثانوي",
};

const features = [
  {
    icon: Play,
    title: "شرح منظم وواضح",
    description: "تعلّم المفاهيم الرياضية بترتيب يساعدك على فهم الفكرة قبل الانتقال إلى التطبيق.",
  },
  {
    icon: NotebookPen,
    title: "تدريب ومراجعة",
    description: "حوّل كل درس إلى فرصة للتدريب، واكتشف نقاط القوة والجوانب التي تحتاج إلى مراجعة.",
  },
  {
    icon: Layers3,
    title: "مسار يناسب صفك",
    description: "محتوى منظم بحسب الصف الدراسي، لتكون خطوات التعلّم أقرب إلى احتياجك.",
  },
];

export const instant = false;

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="container hero-inner">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot" /> منصة تعليمية للمرحلة الثانوية</span>
              <h1>أهلاً بك في منصة الأستاذ <span>أبو أنس</span></h1>
              <p>طريقك للتفوق في الرياضيات يبدأ من هنا. تعلّم بفهم، وتدرّب بثقة، واجعل لكل مسألة طريقًا واضحًا للحل.</p>
              <div className="hero-actions">
                <a className="button button-gold" href="#courses">اكتشف الدورات <ArrowLeft size={17} /></a>
                <a className="button button-outline" href="/register">ابدأ رحلتك الآن</a>
                <a className="button button-outline" href="/guest">تجربة المنصة كزائر</a>
              </div>
              <div className="hero-note">
                <CheckCircle2 size={16} />
                تسجيل آمن، وتفعيل الحسابات يتم من إدارة المنصة
              </div>
            </div>
            <div className="hero-art" aria-label="رسم رياضي توضيحي">
              <div className="math-card">
                <div className="math-card-head">
                  <span>فكّر فيها خطوة بخطوة</span>
                  <span>رياضيات</span>
                </div>
                <div className="math-card-body">
                  <div>
                    <span>∫ f(x) dx</span>
                    <small>الفهم أولًا، ثم الحل</small>
                  </div>
                </div>
                <div className="math-equation">إذا كان <strong>f′(x) = 2x</strong>، فماذا تستنتج؟</div>
              </div>
              <div className="floating-note top"><Sparkles size={16} /> تعلّم بفهم</div>
              <div className="floating-note bottom"><BookOpen size={16} /> خطوة واضحة كل مرة</div>
            </div>
          </div>
        </section>

        <section className="section section-paper" id="courses">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">الدورات التعليمية</span>
              <h2>اختر صفك وابدأ من الأساس</h2>
              <p>تظهر هنا الدورات التي تنشرها إدارة المنصة للطلاب.</p>
            </div>
            <Suspense fallback={
              <div className="course-grid" aria-busy="true" aria-live="polite">
                <div className="empty-courses"><p>جارٍ تحميل الدورات...</p></div>
              </div>
            }>
              <PublicCourses />
            </Suspense>
          </div>
        </section>

        <section className="section" id="features">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">تعلّم بطريقة أفضل</span>
              <h2>فهمٌ يبني ثقة، وتدريبٌ يصنع فرقًا</h2>
              <p>رحلة تعليمية منظمة تساعدك على الاقتراب من الرياضيات بثقة ووضوح.</p>
            </div>
            <div className="feature-grid">
              {features.map(({ icon: Icon, title, description }) => (
                <article className="feature-card" key={title}>
                  <span className="feature-icon"><Icon size={22} /></span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-paper">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">رحلتك التعليمية</span>
              <h2>ثلاث خطوات نحو تعلّم أكثر تنظيمًا</h2>
            </div>
            <div className="steps-grid">
              <article className="step-card">
                <span className="step-number">١</span>
                <h3>أنشئ حسابك</h3>
                <p>أرسل بياناتك الدراسية، ثم انتظر مراجعة طلب التسجيل من إدارة المنصة.</p>
              </article>
              <article className="step-card">
                <span className="step-number">٢</span>
                <h3>ابدأ التعلّم</h3>
                <p>بعد تفعيل حسابك، ستتمكن من متابعة الدورات المتاحة والمصرّح بها لك.</p>
              </article>
              <article className="step-card">
                <span className="step-number">٣</span>
                <h3>تابع تقدّمك</h3>
                <p>تدرّب بانتظام وراجع الدروس والواجبات والنتائج من حسابك الشخصي.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="about">
          <div className="container">
            <div className="teacher-panel">
              <div className="teacher-mark"><GraduationCap /></div>
              <div className="teacher-copy">
                <span className="eyebrow">عن المنصة</span>
                <h2>منصة الأستاذ أبو أنس للرياضيات</h2>
                <p>مساحة تعليمية للمرحلة الثانوية، هدفها تقديم الرياضيات بأسلوب واضح ومنظم، ومساعدة الطالب على بناء أساس قوي في المفاهيم والتطبيقات.</p>
                <span className="teacher-signature">أهلاً بك في رحلتك التعليمية</span>
              </div>
            </div>
          </div>
        </section>

        <section className="cta-section">
          <div className="container">
            <div className="cta-panel">
              <div>
                <h2>جاهز تبدأ؟</h2>
                <p>أنشئ حسابك وأرسل طلب التسجيل لمراجعته من الإدارة.</p>
              </div>
              <a className="button button-gold" href="/register">إنشاء حساب طالب <ArrowLeft size={16} /></a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

async function PublicCourses() {
  await connection();
  let courses: PublicCourse[] = [];

  if (isSupabaseConfigured()) {
    try {
      courses = await getPublicCourses();
    } catch (error) {
      console.error(
        "تعذر تحميل الدورات المنشورة:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  return (
    <div className="course-grid">
      {courses.length > 0 ? courses.map((course) => {
        const whatsappUrl = getWhatsAppContactUrl(
          `السلام عليكم، أرغب في الاشتراك في دورة ${course.title}.`,
        );
        return (
          <article className="course-card" key={course.id}>
            <span className="course-icon"><BookOpen size={22} /></span>
            <h3>{course.title}</h3>
            <p>{course.description || "تفاصيل الدورة متاحة بعد تسجيل الدخول."}</p>
            <div className="course-meta">
              <span>{gradeLabels[course.grade_level] ?? "المرحلة الثانوية"}</span>
              <span className="course-price">للاشتراك عبر واتساب</span>
            </div>
            {whatsappUrl && (
              <a className="button button-gold" href={whatsappUrl} target="_blank" rel="noreferrer">
                تواصل للاشتراك عبر واتساب
              </a>
            )}
          </article>
        );
      }) : (
        <div className="empty-courses">
          <CircleHelp size={25} />
          <p>
            {isSupabaseConfigured()
              ? "لا توجد دورات منشورة حاليًا. تابع المنصة لمعرفة الدورات الجديدة."
              : "سيتم عرض الدورات التي تنشرها الإدارة هنا بعد ربط قاعدة بيانات المنصة."}
          </p>
        </div>
      )}
    </div>
  );
}
