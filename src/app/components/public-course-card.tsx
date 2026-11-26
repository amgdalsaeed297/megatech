import Image from "next/image";
import { ArrowLeft, BookOpen } from "lucide-react";
import { getWhatsAppContactUrl } from "@/app/components/whatsapp-contact";
import type { PublicCourse } from "@/lib/supabase/public-courses";

const levelLabels: Record<string, string> = {
  beginner: "مستوى مبتدئ",
  intermediate: "مستوى متوسط",
  advanced: "مستوى متقدم",
  first_secondary: "الصف الأول الثانوي",
  second_secondary: "الصف الثاني الثانوي",
  third_secondary: "الصف الثالث الثانوي",
};

const categoryLabels: Record<PublicCourse["category"], string> = {
  programming: "البرمجة",
  robotics: "الروبوتات",
  artificial_intelligence: "الذكاء الاصطناعي",
};

export function PublicCourseCard({ course }: { course: PublicCourse }) {
  const whatsappUrl = getWhatsAppContactUrl(
    `السلام عليكم، أرغب في الاشتراك في دورة ${course.title}.`,
  );

  return (
    <article className="course-card">
      {course.cover_url ? (
        <div className="course-card-cover">
          <Image
            src={course.cover_url}
            alt=""
            aria-hidden="true"
            fill
            sizes="(max-width: 720px) 100vw, (max-width: 1050px) 50vw, 33vw"
            className="course-card-cover-backdrop"
          />
          <Image
            src={course.cover_url}
            alt={`غلاف دورة ${course.title}`}
            fill
            sizes="(max-width: 720px) 100vw, (max-width: 1050px) 50vw, 33vw"
            className="course-card-cover-image"
          />
        </div>
      ) : (
        <span className="course-icon"><BookOpen size={22} /></span>
      )}
      <div className="course-card-topline">
        <span className="course-category">{categoryLabels[course.category] ?? "البرمجة"}</span>
        <span className="course-level">{levelLabels[course.grade_level] ?? "مستوى تعلّم"}</span>
      </div>
      <h3>{course.title}</h3>
      <p>{course.description || "تفاصيل الدورة متاحة بعد تسجيل الدخول."}</p>
      <div className="course-meta">
        <span>مشاريع وتطبيق عملي</span>
        <span className="course-price">دورة تفاعلية</span>
      </div>
      {whatsappUrl && (
        <a className="button button-gold" href={whatsappUrl} target="_blank" rel="noreferrer">
          اسأل عن الدورة <ArrowLeft size={15} />
        </a>
      )}
    </article>
  );
}
