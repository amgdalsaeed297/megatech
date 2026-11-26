import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { normalizeCourseCategory, type CourseCategory } from "@/lib/courses";
import { isMissingColumnError } from "./errors";
import { getSupabaseCredentials } from "./shared";

export type PublicCourse = {
  id: string;
  title: string;
  description: string;
  category: CourseCategory;
  grade_level: string;
  cover_path: string | null;
  cover_url: string | null;
};

type CourseRow = {
  id: string;
  title: string;
  description: string;
  category?: string | null;
  grade_level: string;
  cover_path?: string | null;
};

export async function getPublicCourses(limit?: number) {
  const { url, key } = getSupabaseCredentials();
  return getCachedPublicCourses(url, key, limit);
}

async function getCachedPublicCourses(url: string, key: string, limit?: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag("public-courses");

  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const queryCoursesWithCategory = () => {
    let query = supabase
      .from("courses")
      .select("id, title, description, category, grade_level, cover_path")
      .eq("status", "published")
      .eq("is_public", true)
      .order("created_at", { ascending: false });

    if (limit !== undefined) {
      query = query.limit(limit);
    }

    return query;
  };
  const queryCoursesWithoutCategory = () => {
    let query = supabase
      .from("courses")
      .select("id, title, description, grade_level, cover_path")
      .eq("status", "published")
      .eq("is_public", true)
      .order("created_at", { ascending: false });
    if (limit !== undefined) {
      query = query.limit(limit);
    }

    return query;
  };

  let rows: CourseRow[] | null;
  const initialResult = await queryCoursesWithCategory();
  if (initialResult.error && isMissingColumnError(initialResult.error, "category")) {
    const fallback = await queryCoursesWithoutCategory();
    if (fallback.error) {
      throw new Error(`تعذر تحميل الدورات المنشورة: ${fallback.error.message}`);
    }
    rows = fallback.data;
  } else if (initialResult.error) {
    throw new Error(`تعذر تحميل الدورات المنشورة: ${initialResult.error.message}`);
  } else {
    rows = initialResult.data;
  }

  return (rows ?? []).map((course) => {
    const coverPath = course.cover_path ?? null;
    const coverUrl = coverPath
      ? supabase.storage.from("course-covers").getPublicUrl(coverPath).data.publicUrl
      : null;

    return {
      ...course,
      category: normalizeCourseCategory(course.category),
      cover_path: coverPath,
      cover_url: coverUrl,
    };
  });
}
