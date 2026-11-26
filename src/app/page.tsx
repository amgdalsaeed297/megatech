import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Rocket,
  Sparkles,
} from "lucide-react";
import { SiteFooter } from "@/app/components/site-footer";
import { SiteHeader } from "@/app/components/site-header";
import { PublicCourseGrid } from "@/app/components/public-course-grid";

const learningPaths = [
  {
    icon: Code2,
    title: "البرمجة وتطوير التطبيقات",
    description: "ابدأ بالمنطق البرمجي، واكتب كودًا حقيقيًا، ثم طوّر مواقع وتطبيقات من فكرتك.",
    tag: "CODE",
  },
  {
    icon: Bot,
    title: "الروبوتات والإلكترونيات",
    description: "ركّب الدوائر، برمج المتحكمات، وشاهد أفكارك تتحرك على أرض الواقع.",
    tag: "BUILD",
  },
  {
    icon: Sparkles,
    title: "الذكاء الاصطناعي",
    description: "اكتشف كيف تتعلم الآلات، وجرّب أدوات الذكاء الاصطناعي في مشاريع مفيدة.",
    tag: "CREATE",
  },
];

export const instant = false;

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="hero-glow" aria-hidden="true" />
          <div className="container hero-inner">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot" /> تعلّم التقنية بالتجربة</span>
              <h1>من أول سطر كود، <span>لأول مشروع</span> من صنعك.</h1>
              <p>
                البرمجة والروبوتات مش مجرد دروس — دي أفكار بتتحول لحاجات حقيقية.
                اتعلّم خطوة بخطوة، وطبّق بإيدك، وابنِ مستقبل تحبه.
              </p>
              <div className="hero-actions">
                <a className="button button-gold" href="#courses">اكتشف الدورات <ArrowLeft size={17} /></a>
                <a className="button button-outline" href="/register">ابدأ رحلتك الآن</a>
              </div>
              <div className="hero-note">
                <CheckCircle2 size={16} />
                محتوى عملي • مسارات واضحة • تعلّم يناسب مستواك
              </div>
              <div className="hero-proof">
                <span><Code2 size={15} /> برمجة</span>
                <span><Cpu size={15} /> روبوتات</span>
                <span><Sparkles size={15} /> ذكاء اصطناعي</span>
              </div>
            </div>
            <div className="hero-art" aria-label="معاينة لمشروع برمجة وروبوتات">
              <div className="code-window">
                <div className="code-window-bar">
                  <span className="code-dots"><i /><i /><i /></span>
                  <span className="code-file">robot_project.py</span>
                  <span className="code-file-type">PY</span>
                </div>
                <div className="code-window-body" dir="ltr" aria-hidden="true">
                  <div><span className="code-line-number">01</span><span className="code-purple">class</span> <span className="code-cyan">MyRobot</span><span>:</span></div>
                  <div><span className="code-line-number">02</span>  <span className="code-purple">def</span> <span className="code-yellow">build</span>(self):</div>
                  <div><span className="code-line-number">03</span>    self.<span className="code-orange">led</span> = <span className="code-green">&quot;ready&quot;</span></div>
                  <div><span className="code-line-number">04</span>    <span className="code-purple">return</span> <span className="code-cyan">&quot;Let&apos;s build!&quot;</span></div>
                  <div className="code-cursor-line"><span className="code-line-number">05</span><span className="code-cursor" /></div>
                </div>
                <div className="code-window-status">
                  <span><span className="status-light" /> المشروع يعمل بنجاح</span>
                  <span>READY TO BUILD</span>
                </div>
              </div>
              <div className="floating-note top"><Bot size={17} /> فكرتك تتحول لواقع</div>
              <div className="floating-note bottom"><Rocket size={17} /> تعلّم. جرّب. ابتكر.</div>
              <div className="hero-orbit orbit-one" aria-hidden="true"><Cpu size={20} /></div>
              <div className="hero-orbit orbit-two" aria-hidden="true"><Code2 size={18} /></div>
            </div>
          </div>
          <div className="container hero-bottom">
            <span>مسارات تناسب بدايتك</span>
            <span className="hero-bottom-line" />
            <span>مشاريع من العالم الحقيقي</span>
            <span className="hero-bottom-line" />
            <span>مجتمع يحب الابتكار</span>
          </div>
        </section>

        <section className="section section-paper" id="courses">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">دورات MEGA TECH</span>
              <h2>اختار مجال يحمّسك، وابدأ تبني</h2>
              <p>دروس عملية من أول فكرة، مع مشاريع تساعدك تشوف نتيجة تعلّمك بنفسك.</p>
            </div>
            <Suspense fallback={
              <div className="course-grid" aria-busy="true" aria-live="polite">
                <div className="empty-courses"><p>جارٍ تحميل الدورات...</p></div>
              </div>
            }>
              <PublicCourseGrid limit={3} />
            </Suspense>
            <div className="course-list-more">
              <Link className="button button-outline" href="/courses">
                عرض كل الدورات <ArrowLeft size={15} />
              </Link>
            </div>
          </div>
        </section>

        <section className="section" id="features">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">مسارات تعلّم للمستقبل</span>
              <h2>مجالات تقنية تقدر تبدأ فيها من النهارده</h2>
              <p>اختار المسار الأقرب لفضولك، وخلي كل خطوة تقرّبك من مشروعك الأول.</p>
            </div>
            <div className="feature-grid">
              {learningPaths.map(({ icon: Icon, title, description, tag }) => (
                <article className="feature-card path-card" key={title}>
                  <span className="path-tag">{tag}</span>
                  <span className="feature-icon"><Icon size={22} /></span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <a href="/register" className="path-link">اكتشف المسار <ArrowLeft size={15} /></a>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-paper">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">طريقتنا في التعلّم</span>
              <h2>خطوات بسيطة، وإنجازات ملموسة</h2>
            </div>
            <div className="steps-grid">
              <article className="step-card">
                <span className="step-number">١</span>
                <h3>اختار مستواك</h3>
                <p>ابدأ من النقطة المناسبة ليك، سواء كانت أول مرة تكتب كود أو عندك خبرة سابقة.</p>
              </article>
              <article className="step-card">
                <span className="step-number">٢</span>
                <h3>اتعلّم بالتطبيق</h3>
                <p>كل مفهوم وراه تجربة أو تحدٍ صغير يخلّيك تفهم وتجرّب بنفسك.</p>
              </article>
              <article className="step-card">
                <span className="step-number">٣</span>
                <h3>اعرض مشروعك</h3>
                <p>اجمع اللي اتعلمته في مشروع تحبه وشاركه كأول إنجاز في رحلتك التقنية.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="about">
          <div className="container">
            <div className="teacher-panel mega-panel">
              <div className="teacher-mark mega-mark">
                <div className="mega-emblem"><Cpu size={42} /><span>MT</span></div>
                <span className="mega-mark-caption">IDEAS INTO REALITY</span>
              </div>
              <div className="teacher-copy">
                <span className="eyebrow">أهلاً بك في MEGA TECH</span>
                <h2>التقنية مش بعيدة — هي في إيدك.</h2>
                <p>
                  بنقدّم مساحة ممتعة وآمنة للمتعلمين عشان يستكشفوا البرمجة والروبوتات
                  والذكاء الاصطناعي. هدفنا مش الحفظ، لكن إن كل متعلم يكتسب الثقة
                  والأدوات اللي تخليه يحوّل فكرته لحاجة حقيقية.
                </p>
                <span className="teacher-signature">تعلّم بفضول. ابنِ بثقة.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="cta-section">
          <div className="container">
            <div className="cta-panel mega-cta">
              <div>
                <span className="eyebrow">جاهز تبدأ؟</span>
                <h2>المشروع اللي بتحلم بيه يبدأ بخطوة.</h2>
                <p>أنشئ حسابك واختار أول مسار ليك في عالم التقنية.</p>
              </div>
              <a className="button button-gold" href="/register">ابدأ التعلّم الآن <ArrowLeft size={16} /></a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
