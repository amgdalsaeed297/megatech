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
  const phoneInput = requiredEnvironmentValue("BOOTSTRAP_ADMIN_PHONE");
  const password = requiredEnvironmentValue("BOOTSTRAP_ADMIN_PASSWORD");
  const fullName = requiredEnvironmentValue("BOOTSTRAP_ADMIN_NAME");
  const phone = normalizePhone(phoneInput);

  if (!phone) {
    throw new Error("BOOTSTRAP_ADMIN_PHONE must be a valid Egyptian or Emirati mobile number.");
  }
  if (password.length < 12) {
    throw new Error("BOOTSTRAP_ADMIN_PASSWORD must contain at least 12 characters.");
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await supabase.auth.admin.createUser({
    phone,
    password,
    phone_confirm: true,
    user_metadata: {
      full_name: fullName,
      parent_phone: phone,
      grade_level: "first_secondary",
    },
  });

  if (error) {
    throw new Error(`Could not create the administrator auth user: ${error.message}`);
  }

  const { error: bootstrapError } = await supabase.rpc(
    "bootstrap_first_super_admin",
    { target_user_id: data.user.id },
  );
  if (bootstrapError) {
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(data.user.id);
    if (cleanupError) {
      throw new Error(
        `Admin setup failed (${bootstrapError.message}) and cleanup failed (${cleanupError.message}). Remove auth user ${data.user.id} using the Supabase dashboard before retrying.`,
      );
    }
    throw new Error(`Admin setup failed; the newly created auth user was removed: ${bootstrapError.message}`);
  }

  console.info(`Super administrator created for ${phone}. Store the password securely.`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unexpected admin setup failure.";
  console.error(message);
  process.exitCode = 1;
});
