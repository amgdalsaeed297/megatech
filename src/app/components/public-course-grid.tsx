import { connection } from "next/server";
import { CircleHelp } from "lucide-react";
import { PublicCourseCard } from "@/app/components/public-course-card";
import { getPublicCourses, type PublicCourse } from "@/lib/supabase/public-courses";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export async function PublicCourseGrid({ limit }: { limit?: number }) {
  await connection();

  if (!isSupabaseConfigured()) {
    return (
      <div className="course-grid">
        <div className="empty-courses">
          <CircleHelp size={25} />
          <p>سيتم عرض الدورات التي تنشرها إدارة MEGA TECH هنا.</p>
        </div>
      </div>
    );
  }

  let courses: PublicCourse[];
  try {
    courses = await getPublicCourses(limit);
  } catch (error) {
    console.error(
      "تعذر تحميل الدورات المنشورة:",
      error instanceof Error ? error.message : error,
    );

    return (
      <div className="course-grid">
        <div className="empty-courses" role="alert">
          <CircleHelp size={25} />
          <p>تعذر تحميل الدورات حاليًا. جرّب تحديث الصفحة أو تواصل مع إدارة MEGA TECH.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="course-grid">
      {courses.length ? (
        courses.map((course) => <PublicCourseCard course={course} key={course.id} />)
      ) : (
        <div className="empty-courses">
          <CircleHelp size={25} />
          <p>الدورات الجديدة قيد التجهيز. سجّل حسابك ليوصلك كل جديد.</p>
        </div>
      )}
    </div>
  );
}
