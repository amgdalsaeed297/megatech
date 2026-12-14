import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, Play } from "lucide-react";
import { markLessonComplete } from "@/app/actions/student";
import { FullscreenVideoFrame } from "@/app/components/fullscreen-video-frame";
import { LogoutButton } from "@/app/components/logout-button";
import { StatusActionButton } from "@/app/components/status-action-button";
import { getWhatsAppContactUrl, WhatsAppIcon } from "@/app/components/whatsapp-contact";
import { requireActiveStudent } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getVideoEmbedUrl } from "@/lib/video-embeds";

export const metadata: Metadata = { title: "دروس الدورة" };
export const instant = false;

type Props = {
  params: Promise<{ id: string }>;
};

type Section = { id: string; title: string; position: number };
type Lesson = {
  id: string;
  section_id: string;
  title: string;
  description: string;
  video_path: string | null;
  position: number;
};
type Attachment = {
  id: string;
  lesson_id: string;
  title: string;
  storage_path: string;
};
type Progress = { lesson_id: string; completed_at: string | null };

export default async function CourseLessonsPage({ params }: Props) {
  const { id } = await params;
  const student = await requireActiveStudent();
  const supabase = await createSupabaseServerClient();
  const [{ data: course, error: courseError }, { data: enrollment, error: enrollmentError }, { data: studentDetails, error: studentError }] = await Promise.all([
    supabase.from("courses").select("id, title, description, grade_level").eq("id", id).maybeSingle(),
    supabase.from("enrollments").select("id, status").eq("course_id", id).eq("student_id", student.id).maybeSingle(),
    supabase.from("students").select("grade_level").eq("profile_id", student.id).maybeSingle(),
  ]);
  if (courseError) throw new Error(`تعذر تحميل الدورة: ${courseError.message}`);
  if (enrollmentError) throw new Error(`تعذر التحقق من تسجيل الدورة: ${enrollmentError.message}`);
  if (!course) notFound();
  if (studentError) throw new Error(`تعذر التحقق من مستوى المتعلم: ${studentError.message}`);
  if (!studentDetails || studentDetails.grade_level !== course.grade_level) notFound();

  if (enrollment?.status !== "active") {
    const { data: pendingEnrollment, error: pendingEnrollmentError } = await supabase
      .from("enrollments")
      .select("status")
      .eq("course_id", id)
      .eq("student_id", student.id)
      .eq("status", "pending")
      .maybeSingle();
    if (pendingEnrollmentError) throw new Error(`تعذر تحميل طلب الالتحاق: ${pendingEnrollmentError.message}`);
    const whatsappUrl = getWhatsAppContactUrl(
      `السلام عليكم، أرغب في الاشتراك في دورة ${course.title}. اسمي ${student.full_name}.`,
    );

    return (
      <div className="dashboard-shell" dir="rtl">
        <header className="dashboard-topbar">
          <Link className="brand" href="/">
            <span className="brand-mark"><GraduationCap size={22} /></span>
            <span className="brand-copy"><strong>MEGA TECH</strong><small>الدورات التعليمية</small></span>
          </Link>
          <div className="topbar-links"><Link href="/dashboard">لوحة الطالب</Link><LogoutButton /></div>
        </header>
        <main className="container dashboard-content">
          <Link className="back-link" href="/dashboard"><ArrowRight size={15} /> لوحة الطالب</Link>
          <section className="dashboard-panel course-purchase-panel">
            <span className="course-icon"><BookOpen size={23} /></span>
            <h1>{course.title}</h1>
            <p>{course.description}</p>
            {enrollment?.status === "pending" && pendingEnrollment && (
              <p className="success-message">طلبك قيد المراجعة. تواصل مع الإدارة عبر واتساب لمتابعة الاشتراك.</p>
            )}
            {enrollment?.status === "revoked" && (
              <p className="admin-message">لم يتم تفعيل اشتراكك السابق. تواصل مع الإدارة عبر واتساب للمساعدة.</p>
            )}
            {whatsappUrl && (
              <a className="button button-gold" href={whatsappUrl} target="_blank" rel="noreferrer">
                <WhatsAppIcon /> تواصل للاشتراك عبر واتساب
              </a>
            )}
            <p className="auth-card-intro" style={{ marginTop: 16 }}>يُفعّل الوصول إلى محتوى الدورة يدويًا من الإدارة بعد تأكيد الاشتراك.</p>
          </section>
        </main>
      </div>
    );
  }

  const { data: sectionRows, error: sectionError } = await supabase
    .from("course_sections")
    .select("id, title, position")
    .eq("course_id", id)
    .order("position");
  if (sectionError) throw new Error(`تعذر تحميل أقسام الدورة: ${sectionError.message}`);
  const sections = (sectionRows ?? []) as Section[];
  const sectionIds = sections.map((section) => section.id);
  const { data: lessonRows, error: lessonError } = sectionIds.length
    ? await supabase
        .from("lessons")
        .select("id, section_id, title, description, video_path, position")
        .in("section_id", sectionIds)
        .eq("is_published", true)
        .order("position")
    : { data: [], error: null };
  if (lessonError) throw new Error(`تعذر تحميل الدروس: ${lessonError.message}`);
  const lessons = (lessonRows ?? []) as Lesson[];
  const lessonIds = lessons.map((lesson) => lesson.id);
  const [{ data: progressRows, error: progressError }, { data: attachmentRows, error: attachmentError }] = lessonIds.length
    ? await Promise.all([
        supabase.from("lesson_progress").select("lesson_id, completed_at").eq("student_id", student.id).in("lesson_id", lessonIds),
        supabase.from("lesson_attachments").select("id, lesson_id, title, storage_path").in("lesson_id", lessonIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  if (progressError) throw new Error(`تعذر تحميل تقدم الدروس: ${progressError.message}`);
  if (attachmentError) throw new Error(`تعذر تحميل مرفقات الدروس: ${attachmentError.message}`);
  const completed = new Set(((progressRows ?? []) as Progress[]).filter((row) => row.completed_at).map((row) => row.lesson_id));
  const attachments = (attachmentRows ?? []) as Attachment[];
  const totalLessons = lessons.length;
  const completedCount = lessons.filter((lesson) => completed.has(lesson.id)).length;
  const progressPercent = totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0;

  const signedUrls = new Map<string, string>();
  const signedGroups = [
    {
      paths: lessons.flatMap((lesson) =>
        lesson.video_path && !lesson.video_path.startsWith("https://") ? [lesson.video_path] : [],
      ),
      expiresIn: 4 * 60 * 60,
    },
    {
      paths: attachments.map((attachment) => attachment.storage_path),
      expiresIn: 60 * 15,
    },
  ];
  for (const { paths, expiresIn } of signedGroups) {
    if (!paths.length) continue;
    const { data: signedFiles, error: signedFilesError } = await supabase.storage
      .from("course-materials")
      .createSignedUrls(paths, expiresIn);
    if (signedFilesError) {
      throw new Error(`تعذر إنشاء روابط آمنة لمحتوى الدورة: ${signedFilesError.message}`);
    }
    for (const file of signedFiles ?? []) {
      if (file.error || !file.path || !file.signedUrl) {
        throw new Error(`تعذر إنشاء رابط آمن لمحتوى الدورة: ${file.error ?? "لم يُرجع التخزين رابطًا صالحًا."}`);
      }
      signedUrls.set(file.path, file.signedUrl);
    }
  }

  const attachmentsByLesson = new Map<string, Attachment[]>();
  for (const attachment of attachments) {
    const lessonAttachments = attachmentsByLesson.get(attachment.lesson_id) ?? [];
    lessonAttachments.push(attachment);
    attachmentsByLesson.set(attachment.lesson_id, lessonAttachments);
  }
  const securedLessons = lessons.map((lesson) => {
    const videoEmbed = lesson.video_path?.startsWith("https://")
      ? getVideoEmbedUrl(lesson.video_path)
      : null;
    const videoUrl = lesson.video_path && !lesson.video_path.startsWith("https://")
      ? signedUrls.get(lesson.video_path) ?? null
      : null;
    if (lesson.video_path && !lesson.video_path.startsWith("https://") && !videoUrl) {
      throw new Error(`تعذر إنشاء رابط فيديو آمن للدرس "${lesson.title}".`);
    }
    const lessonAttachments = (attachmentsByLesson.get(lesson.id) ?? []).map((attachment) => {
      const url = signedUrls.get(attachment.storage_path);
      if (!url) throw new Error(`تعذر إنشاء رابط آمن للمرفق "${attachment.title}".`);
      return { ...attachment, url };
    });
    return { ...lesson, videoUrl, videoEmbed, attachments: lessonAttachments };
  });

  return (
    <div className="dashboard-shell" dir="rtl">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><GraduationCap size={22} /></span>
          <span className="brand-copy"><strong>MEGA TECH</strong><small>مساحة الطالب</small></span>
        </Link>
        <div className="topbar-links">
          <Link href="/dashboard">لوحة الطالب</Link>
          <LogoutButton />
        </div>
      </header>
      <main className="container dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <Link className="back-link" href="/dashboard"><ArrowRight size={15} /> دوراتي</Link>
            <h1>{course.title}</h1>
            <p>{course.description}</p>
          </div>
          <div className="progress-summary">
            <span>{completedCount} من {totalLessons} دروس</span>
            <strong>{progressPercent}%</strong>
          </div>
        </div>
        <div className="progress-track" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${progressPercent}%` }} />
        </div>
        {securedLessons.length ? (
          <div className="lesson-section-list">
            {sections.map((section) => {
              const sectionLessons = securedLessons.filter((lesson) => lesson.section_id === section.id);
              if (!sectionLessons.length) return null;
              return (
                <section className="dashboard-panel lesson-section" key={section.id}>
                  <h2><BookOpen size={18} /> {section.title}</h2>
                  {sectionLessons.map((lesson) => (
                    <article className="lesson-card" key={lesson.id}>
                      <div className="lesson-heading">
                        <div>
                          <h3>{lesson.title}</h3>
                          {lesson.description && <p>{lesson.description}</p>}
                        </div>
                        {completed.has(lesson.id) && <span className="completed-mark"><CheckCircle2 size={17} /> مكتمل</span>}
                      </div>
                      {(lesson.videoUrl || lesson.videoEmbed) && (
                        <FullscreenVideoFrame
                          className={
                            lesson.videoUrl
                              ? "lesson-video-frame-file"
                              : lesson.videoEmbed?.startsWith("https://drive.google.com/")
                                ? "lesson-video-frame-drive"
                                : ""
                          }
                          showFullscreenButton={Boolean(lesson.videoUrl || lesson.videoEmbed)}
                        >
                          {lesson.videoUrl && (
                            <video className="lesson-video" controls playsInline preload="metadata" controlsList="nodownload" src={lesson.videoUrl}>
                              متصفحك لا يدعم تشغيل الفيديو.
                            </video>
                          )}
                          {lesson.videoEmbed && (
                            <iframe
                              className="lesson-embed"
                              src={lesson.videoEmbed}
                              title={lesson.title}
                              loading="lazy"
                              referrerPolicy="strict-origin-when-cross-origin"
                              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                              allowFullScreen
                            />
                          )}
                          <div className="lesson-video-watermark" aria-hidden="true">
                            <span>MEGA TECH · {student.full_name}</span>
                            <span>MEGA TECH · {student.full_name}</span>
                            <span>MEGA TECH · {student.full_name}</span>
                            <span>MEGA TECH · {student.full_name}</span>
                          </div>
                        </FullscreenVideoFrame>
                      )}
                      {lesson.attachments.length > 0 && (
                        <div className="lesson-attachments">
                          {lesson.attachments.map((attachment) => (
                            <a className="button button-quiet" href={attachment.url} key={attachment.id} target="_blank" rel="noreferrer">
                              <BookOpen size={15} /> {attachment.title}
                            </a>
                          ))}
                        </div>
                      )}
                      {!completed.has(lesson.id) && (
                        <form action={markLessonComplete}>
                          <input type="hidden" name="lesson_id" value={lesson.id} />
                          <input type="hidden" name="course_id" value={course.id} />
                          <StatusActionButton className="small-button approve">تحديد كمكتمل</StatusActionButton>
                        </form>
                      )}
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
        ) : (
          <div className="dashboard-empty"><Play size={22} /> لا توجد دروس منشورة في هذه الدورة حتى الآن.</div>
        )}
      </main>
    </div>
  );
}
