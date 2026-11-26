"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function markNotificationRead(formData: FormData) {
  const parsed = z.uuid().safeParse(formData.get("notification_id"));
  if (!parsed.success) throw new Error("معرّف التنبيه غير صالح.");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "student" || profile.status !== "active") {
    redirect(profile.status === "active" ? "/admin" : "/pending");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("recipient_id", profile.id);
  if (error) throw new Error(`تعذر تحديث حالة التنبيه: ${error.message}`);
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
