"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function markLessonComplete(formData: FormData) {
  const parsed = z.object({
    lesson_id: z.uuid(),
    course_id: z.uuid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error("طلب إكمال الدرس غير صالح.");
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  if (profile.role !== "student" || profile.status !== "active") {
    redirect(profile.status === "active" ? "/admin" : "/pending");
  }

  const supabase = await createSupabaseServerClient();
  const { data: lesson, error: lessonError } = await supabase
    .from("lessons")
    .select("id, course_sections!inner(course_id)")
    .eq("id", parsed.data.lesson_id)
    .eq("course_sections.course_id", parsed.data.course_id)
    .eq("is_published", true)
    .maybeSingle();
  if (lessonError) {
    throw new Error(`تعذر التحقق من الدرس: ${lessonError.message}`);
  }
  if (!lesson) {
    throw new Error("الدرس غير متاح لحسابك.");
  }

  const { error } = await supabase.from("lesson_progress").upsert(
    {
      student_id: profile.id,
      lesson_id: lesson.id,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id,lesson_id" },
  );
  if (error) {
    throw new Error(`تعذر حفظ تقدمك في الدرس: ${error.message}`);
  }

  revalidatePath(`/courses/${parsed.data.course_id}`);
}
