"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { getStudentLoginEmail, normalizePhone } from "@/lib/phone";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export type AuthActionState = {
  message?: string;
  errors?: Record<string, string[] | undefined>;
};

const signupSchema = z.object({
  full_name: z.string().trim().min(3, "اكتب الاسم الثلاثي على الأقل.").max(100),
  phone: z.string().trim().min(8, "أدخل رقم هاتف صحيحًا."),
  parent_phone: z.string().trim().min(8, "أدخل رقم هاتف ولي الأمر."),
  grade_level: z.enum(
    ["beginner", "intermediate", "advanced"],
    "اختر مستوى خبرتك.",
  ),
  consent: z.literal("on", "يجب الموافقة على سياسة الخصوصية."),
});

const loginSchema = z.object({
  phone: z.string().trim().min(8, "أدخل رقم هاتف صحيحًا."),
  password: z.string().min(1, "أدخل كلمة المرور."),
});

export async function signup(
  _previousState: AuthActionState | undefined,
  formData: FormData,
): Promise<AuthActionState | never> {
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      message: "راجع البيانات المدخلة وحاول مرة أخرى.",
    };
  }

  const phone = normalizePhone(parsed.data.phone);
  const parentPhone = normalizePhone(parsed.data.parent_phone);
  if (!phone || !parentPhone) {
    return { message: "أدخل رقمَي هاتف مصريين أو إماراتيين صحيحين." };
  }
  if (!isSupabaseConfigured()) {
    return {
      message: "التسجيل غير متاح حاليًا. يجب على إدارة المنصة إعداد Supabase أولًا.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("student_signup_requests").insert({
    full_name: parsed.data.full_name,
    phone,
    parent_phone: parentPhone,
    grade_level: parsed.data.grade_level,
  });

  if (error) {
    if (
      error.code === "PGRST205" &&
      error.message.includes("student_signup_requests")
    ) {
      return {
        message:
          "التسجيل غير مفعّل في قاعدة البيانات بعد. يجب تطبيق ترحيل 202611050005_manual_student_signup_requests.sql من Supabase SQL Editor.",
      };
    }
    if (error.code === "23505") {
      return { message: "يوجد طلب تسجيل غير مكتمل بهذا الرقم بالفعل. تواصل مع المدرّس عبر واتساب." };
    }
    return {
      message: `تعذر إرسال طلب التسجيل: ${error.message}`,
    };
  }
  redirect("/pending?submitted=1");
}

export async function login(
  _previousState: AuthActionState | undefined,
  formData: FormData,
): Promise<AuthActionState | never> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      message: "أدخل رقم الهاتف وكلمة المرور بصورة صحيحة.",
    };
  }

  const identifier = parsed.data.phone.trim();
  const emailResult = identifier.includes("@") ? z.email().safeParse(identifier) : null;
  const phone = emailResult ? null : normalizePhone(identifier);
  if (!emailResult?.success && !phone) {
    return { message: "أدخل رقم هاتف مصريًا أو إماراتيًا أو بريد المدرّس." };
  }
  if (!isSupabaseConfigured()) {
    return {
      message: "تسجيل الدخول غير متاح حاليًا. يجب على إدارة المنصة إعداد Supabase أولًا.",
    };
  }

  const supabase = await createSupabaseServerClient();
  let signInResult = emailResult?.success
    ? await supabase.auth.signInWithPassword({
        email: emailResult.data.toLowerCase(),
        password: parsed.data.password,
      })
    : phone
      ? await supabase.auth.signInWithPassword({
        email: getStudentLoginEmail(phone),
        password: parsed.data.password,
      })
      : null;
  if (!signInResult) {
    return { message: "أدخل رقم هاتف مصريًا أو إماراتيًا أو بريد المدرّس." };
  }
  if (signInResult.error?.code === "invalid_credentials" && phone) {
    signInResult = await supabase.auth.signInWithPassword({
      phone,
      password: parsed.data.password,
    });
  }
  if (signInResult.error) {
    const errorCode = signInResult.error.code;
    console.error("Supabase sign-in failed:", {
      code: errorCode,
      status: signInResult.error.status,
      message: signInResult.error.message,
    });

    const message = errorCode === "email_not_confirmed"
      ? "البريد الإلكتروني غير مؤكد في Supabase. يجب على إدارة المنصة تأكيد البريد ثم إعادة المحاولة."
      : errorCode === "phone_not_confirmed"
        ? "رقم الهاتف غير مؤكد في Supabase. يجب على إدارة المنصة تأكيد الرقم ثم إعادة المحاولة."
        : errorCode === "user_banned"
          ? "هذا الحساب موقوف في خدمة تسجيل الدخول. تواصل مع إدارة المنصة."
          : errorCode === "over_request_rate_limit"
            ? "محاولات تسجيل الدخول كثيرة. انتظر قليلًا ثم حاول مرة أخرى."
            : errorCode === "email_provider_disabled"
              ? "تسجيل الدخول بالبريد معطل في إعدادات Supabase. تواصل مع إدارة المنصة."
              : errorCode === "phone_provider_disabled"
                ? "تسجيل الدخول برقم الهاتف معطل في إعدادات Supabase. تواصل مع إدارة المنصة."
                : errorCode === "invalid_credentials" || errorCode === "user_not_found"
                  ? "لم يقبل Supabase بيانات الدخول. تأكد أن حساب المدرّس أُنشئ في مشروع Supabase نفسه، وأن البريد وكلمة المرور صحيحان."
                    : signInResult.error.status === undefined
                      ? "تعذر الوصول إلى Supabase. تحقق من اتصال الإنترنت ومن NEXT_PUBLIC_SUPABASE_URL ومفتاح Supabase في .env.local، وأنهما من المشروع نفسه، ثم أعد تشغيل التطبيق."
                      : `رفضت خدمة تسجيل الدخول الطلب (HTTP ${signInResult.error.status}${errorCode ? `، الرمز ${errorCode}` : ""}). راجع سجل الخادم للحصول على تفاصيل الخطأ.`;

    return { message };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error(
      `تم تسجيل الدخول لكن تعذر التحقق من الحساب${userError ? `: ${userError.message}` : "."}`,
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(`تعذر قراءة حالة الحساب: ${profileError.message}`);
  }
  if (!profile) {
    return { message: "لم يكتمل إعداد ملف الحساب. تواصل مع إدارة المنصة." };
  }
  if (profile.status !== "active") {
    redirect("/pending");
  }
  redirect(profile.role === "student" ? "/dashboard" : "/admin");
}

const verificationSchema = z.object({
  token: z.string().regex(/^\d{6}$/, "أدخل رمز التحقق المكوّن من 6 أرقام."),
});

export async function verifyPhone(
  _previousState: AuthActionState | undefined,
  formData: FormData,
): Promise<AuthActionState | never> {
  const parsed = verificationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { message: parsed.error.flatten().fieldErrors.token?.[0] };
  }

  const cookieStore = await cookies();
  const phone = cookieStore.get("abo-waql-pending-phone")?.value;
  if (!phone) {
    return { message: "انتهت صلاحية طلب التحقق. أعد إرسال طلب التسجيل." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({
    phone,
    token: parsed.data.token,
    type: "sms",
  });
  if (error || !data.user) {
    return { message: "تعذر التحقق من رقم الهاتف. راجع الرمز وحاول مرة أخرى." };
  }

  if (data.session) {
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) {
      throw new Error(`تم التحقق لكن تعذر إنهاء الجلسة: ${signOutError.message}`);
    }
  }

  cookieStore.set("abo-waql-pending-phone", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/verify-phone",
    maxAge: 0,
  });
  redirect("/pending?submitted=1");
}

export async function resendPhoneVerification(
  _previousState: AuthActionState | undefined,
  formData: FormData,
): Promise<AuthActionState> {
  if (formData.get("resend") !== "true") {
    return { message: "طلب إعادة الإرسال غير صالح." };
  }

  const cookieStore = await cookies();
  const phone = cookieStore.get("abo-waql-pending-phone")?.value;
  if (!phone) {
    return { message: "انتهت صلاحية طلب التحقق. أعد إرسال طلب التسجيل." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({ type: "sms", phone });
  if (error) {
    return { message: `تعذر إرسال رمز جديد: ${error.message}` };
  }
  return { message: "تم إرسال رمز تحقق جديد إلى هاتفك." };
}

export async function logout() {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    throw new Error(`تعذر تسجيل الخروج: ${error.message}`);
  }
  redirect("/login");
}
