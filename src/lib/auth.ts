import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export type Profile = {
  id: string;
  full_name: string;
  phone: string;
  role: "super_admin" | "teacher" | "student";
  status: "pending" | "active" | "suspended" | "rejected";
  email: string | null;
};

export async function getCurrentProfile() {
  await connection();
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) {
      if (
        userError.name === "AuthSessionMissingError" ||
        userError.message?.toLowerCase().includes("fetch failed") ||
        userError.message?.toLowerCase().includes("network")
      ) {
        return null;
      }
      console.error("getCurrentProfile auth error:", userError);
      return null;
    }

    if (!userData.user) {
      return null;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, phone, role, status, email")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (error) {
      if (
        error.message?.toLowerCase().includes("permission denied") ||
        error.message?.toLowerCase().includes("does not exist") ||
        error.message?.toLowerCase().includes("fetch failed")
      ) {
        console.error("getCurrentProfile profile lookup error:", error);
        return null;
      }
      console.error("getCurrentProfile profile lookup error:", error);
      return null;
    }

    return (data as Profile | null) ?? null;
  } catch (error) {
    console.error("getCurrentProfile unexpected error:", error);
    return null;
  }
}

export async function requireStaff() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  if (profile.role === "student") {
    redirect(profile.status === "active" ? "/dashboard" : "/pending");
  }
  if (profile.status !== "active") {
    redirect("/pending");
  }
  return profile;
}

export async function requireSuperAdmin() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  if (profile.role !== "super_admin" || profile.status !== "active") {
    if (profile.role === "student") {
      redirect(profile.status === "active" ? "/dashboard" : "/pending");
    }
    redirect("/");
  }
  return profile;
}

export async function requireActiveStudent() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  if (profile.role !== "student") {
    redirect("/admin");
  }
  if (profile.status !== "active") {
    redirect("/pending");
  }
  return profile;
}
