import { createClient } from "@supabase/supabase-js";
import { loadEnvConfig } from "@next/env";
import { normalizePhone } from "../src/lib/phone";

loadEnvConfig(process.cwd());

function requiredEnvironmentValue(name: string) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function main() {
  const url = requiredEnvironmentValue("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRoleKey = requiredEnvironmentValue("SUPABASE_SERVICE_ROLE_KEY");
  const phoneInput = requiredEnvironmentValue("BOOTSTRAP_TEACHER_PHONE");
  const email = requiredEnvironmentValue("BOOTSTRAP_TEACHER_EMAIL").toLowerCase();
  const password = requiredEnvironmentValue("BOOTSTRAP_TEACHER_PASSWORD");
  const fullName = requiredEnvironmentValue("BOOTSTRAP_TEACHER_NAME");
  const phone = normalizePhone(phoneInput);

  if (!phone) {
    throw new Error("BOOTSTRAP_TEACHER_PHONE must be a valid Egyptian or Emirati mobile number.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("BOOTSTRAP_TEACHER_EMAIL must be a valid email address.");
  }
  if (password.length < 12) {
    throw new Error("BOOTSTRAP_TEACHER_PASSWORD must contain at least 12 characters.");
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    email_confirm: true,
    phone,
    phone_confirm: true,
    password,
    user_metadata: {
      full_name: fullName,
      email,
      parent_phone: phone,
      grade_level: "first_secondary",
    },
  });

  if (error) {
    throw new Error(`Could not create the teacher auth user: ${error.message}`);
  }

  const { error: studentRecordError } = await supabase
    .from("students")
    .delete()
    .eq("profile_id", data.user.id);
  if (studentRecordError) {
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(data.user.id);
    if (cleanupError) {
      throw new Error(
        `Teacher setup failed (${studentRecordError.message}) and cleanup failed (${cleanupError.message}). Remove auth user ${data.user.id} using the Supabase dashboard before retrying.`,
      );
    }
    throw new Error(`Teacher setup failed; the new auth user was removed: ${studentRecordError.message}`);
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .update({ role: "teacher", status: "active", email })
    .eq("id", data.user.id)
    .eq("role", "student")
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (profileError || !profile) {
    const failure = profileError?.message ?? "The pending student profile was not found.";
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(data.user.id);
    if (cleanupError) {
      throw new Error(
        `Teacher setup failed (${failure}) and cleanup failed (${cleanupError.message}). Remove auth user ${data.user.id} using the Supabase dashboard before retrying.`,
      );
    }
    throw new Error(`Teacher setup failed; the new auth user was removed: ${failure}`);
  }

  console.info(`Teacher account created for ${email} (${phone}). Store the password securely.`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unexpected teacher setup failure.";
  console.error(message);
  process.exitCode = 1;
});
