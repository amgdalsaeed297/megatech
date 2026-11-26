import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { getSupabaseCredentials } from "./shared";

export type PublicCourse = {
  id: string;
  title: string;
  description: string;
  grade_level: string;
};

export async function getPublicCourses() {
  const { url, key } = getSupabaseCredentials();
  return getCachedPublicCourses(url, key);
}

async function getCachedPublicCourses(url: string, key: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("public-courses");

  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await supabase
    .from("courses")
    .select("id, title, description, grade_level")
    .eq("status", "published")
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(3);

  if (error) {
    throw new Error(`تعذر تحميل الدورات المنشورة: ${error.message}`);
  }

  return (data ?? []) as PublicCourse[];
}
