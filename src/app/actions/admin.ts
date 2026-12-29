"use server";

import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { getStudentLoginEmail, normalizePhone } from "@/lib/phone";
import { getVideoEmbedUrl } from "@/lib/video-embeds";
import { isMissingColumnError } from "@/lib/supabase/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const statusSchema = z.object({
  student_id: z.uuid(),
  status: z.enum(["active", "suspended", "rejected"]),
});

const createStudentSchema = z.object({
  request_id: z.uuid(),
  password: z.string().min(10, "كلمة المرور يجب ألا تقل عن 10 أحرف.").max(128),
});

const changeStudentPasswordSchema = z.object({
  student_id: z.uuid(),
  password: z.string().min(10, "كلمة المرور يجب ألا تقل عن 10 أحرف.").max(128),
});

const deleteStudentSchema = z.object({
  student_id: z.uuid(),
});

const courseSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]),
  title: z.string().trim().min(3, "عنوان الدورة قصير جدًا.").max(120),
  description: z.string().trim().max(2000),
  category: z.enum(["programming", "robotics", "artificial_intelligence"]),
  grade_level: z.enum([
    "beginner",
    "intermediate",
    "advanced",
    "first_secondary",
    "second_secondary",
    "third_secondary",
  ]),
  cover_path: z.string().trim().max(512).default(""),
  status: z.enum(["draft", "published", "archived"]),
  is_public: z.boolean(),
});

const lessonSchema = z.object({
  course_id: z.uuid(),
  section_id: z.union([z.literal(""), z.uuid()]),
  section_title: z.string().trim().max(120),
  title: z.string().trim().min(3, "عنوان الدرس قصير جدًا.").max(160),
  description: z.string().trim().max(4000),
  video_url: z.union([z.literal(""), z.url()]),
  video_path: z.string().trim().max(260).default(""),
  pdf_path: z.string().trim().max(260).default(""),
  is_published: z.boolean(),
});

const examSchema = z.object({
  course_id: z.uuid(),
  title: z.string().trim().min(3, "عنوان الاختبار قصير جدًا.").max(160),
  description: z.string().trim().max(4000),
  duration_minutes: z.coerce.number().int().min(1).max(600),
  available_from: z.string().trim().max(40).default(""),
  available_until: z.string().trim().max(40).default(""),
});

const mcqQuestionSchema = z.object({
  exam_id: z.uuid(),
  course_id: z.uuid(),
  prompt: z.string().trim().min(3, "نص السؤال قصير جدًا.").max(2000),
  option_1: z.string().trim().min(1).max(500),
  option_2: z.string().trim().min(1).max(500),
  option_3: z.string().trim().min(1).max(500),
  option_4: z.string().trim().min(1).max(500),
  correct_option: z.enum(["1", "2", "3", "4"]),
  points: z.coerce.number().min(0.25).max(100),
});

function egyptLocalDateTimeToIso(value: string) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    throw new Error("صيغة موعد الاختبار غير صالحة.");
  }

  const [, year, month, day, hour, minute] = match.map(Number);
  const localTimeAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let utcTime = localTimeAsUtc;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  for (let iteration = 0; iteration < 3; iteration += 1) {
    const parts = formatter.formatToParts(new Date(utcTime));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const formattedTimeAsUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
    );
    utcTime += localTimeAsUtc - formattedTimeAsUtc;
  }
  return new Date(utcTime).toISOString();
}

async function requireActiveSuperAdmin() {
  const actor = await getCurrentProfile();
  if (!actor) {
    redirect("/login");
  }
  if (actor.role !== "super_admin" || actor.status !== "active") {
    throw new Error("لا تملك صلاحية إدارة المنصة.");
  }
  return actor;
}

async function requireActiveCourseManager() {
  const actor = await getCurrentProfile();
  if (!actor) {
    redirect("/login");
  }
  if (
    (actor.role !== "super_admin" && actor.role !== "teacher") ||
    actor.status !== "active"
  ) {
    throw new Error("لا تملك صلاحية إدارة الدورات.");
  }
  return actor;
}

export async function createExam(formData: FormData) {
  const parsed = examSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "بيانات الاختبار غير صالحة.");
  }

  const actor = await requireActiveCourseManager();
  const supabase = await createSupabaseServerClient();
  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id")
    .eq("id", parsed.data.course_id)
    .maybeSingle();
  if (courseError) throw new Error(`تعذر التحقق من الدورة: ${courseError.message}`);
  if (!course) throw new Error("الدورة المطلوبة غير موجودة.");

  const availableFrom = egyptLocalDateTimeToIso(parsed.data.available_from);
  const availableUntil = egyptLocalDateTimeToIso(parsed.data.available_until);
  if (availableFrom && availableUntil && availableUntil <= availableFrom) {
    throw new Error("وقت انتهاء الاختبار يجب أن يأتي بعد وقت البداية.");
  }

  const { data: exam, error } = await supabase
    .from("exams")
    .insert({
      course_id: course.id,
      title: parsed.data.title,
      description: parsed.data.description,
      duration_minutes: parsed.data.duration_minutes,
      attempt_limit: 1,
      randomize_questions: false,
      questions_per_attempt: null,
      available_from: availableFrom,
      available_until: availableUntil,
      results_visible: true,
      is_published: true,
      created_by: actor.id,
    })
    .select("id")
    .single();
  if (error) throw new Error(`تعذر إنشاء الاختبار: ${error.message}`);

  revalidatePath(`/admin/courses/${course.id}/exams`);
  revalidatePath("/dashboard");
  redirect(`/admin/courses/${course.id}/exams?created=${exam.id}`);
}

export async function addMcqQuestion(formData: FormData) {
  const parsed = mcqQuestionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "بيانات السؤال غير صالحة.");
  }

  await requireActiveCourseManager();
  const supabase = await createSupabaseServerClient();
  const { data: exam, error: examError } = await supabase
    .from("exams")
    .select("id")
    .eq("id", parsed.data.exam_id)
    .eq("course_id", parsed.data.course_id)
    .maybeSingle();
  if (examError) throw new Error(`تعذر التحقق من الاختبار: ${examError.message}`);
  if (!exam) throw new Error("الاختبار المطلوب غير موجود في هذه الدورة.");

  const { count, error: countError } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("exam_id", exam.id);
  if (countError) throw new Error(`تعذر ترتيب السؤال: ${countError.message}`);

  const options = [
    { id: "1", text: parsed.data.option_1 },
    { id: "2", text: parsed.data.option_2 },
    { id: "3", text: parsed.data.option_3 },
    { id: "4", text: parsed.data.option_4 },
  ];
  const { data: question, error: questionError } = await supabase
    .from("questions")
    .insert({
      exam_id: exam.id,
      question_type: "multiple_choice",
      prompt: parsed.data.prompt,
      options,
      points: parsed.data.points,
      position: count ?? 0,
    })
    .select("id")
    .single();
  if (questionError) throw new Error(`تعذر إضافة السؤال: ${questionError.message}`);

  const { error: keyError } = await supabase
    .from("question_keys")
    .insert({
      question_id: question.id,
      correct_answer: parsed.data.correct_option,
    });
  if (keyError) throw new Error(`تم إضافة السؤال لكن تعذر حفظ الإجابة الصحيحة: ${keyError.message}`);

  revalidatePath(`/admin/courses/${parsed.data.course_id}/exams`);
  revalidatePath("/dashboard");
  redirect(`/admin/courses/${parsed.data.course_id}/exams?created=${exam.id}&question=1`);
}

export async function deleteExam(formData: FormData) {
  const parsed = z.object({
    exam_id: z.uuid(),
    course_id: z.uuid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error("بيانات حذف الاختبار غير صالحة.");
  }

  await requireActiveCourseManager();
  const supabase = await createSupabaseServerClient();
  const { data: exam, error: examError } = await supabase
    .from("exams")
    .delete()
    .eq("id", parsed.data.exam_id)
    .eq("course_id", parsed.data.course_id)
    .select("id")
    .maybeSingle();
  if (examError) throw new Error(`تعذر حذف الاختبار: ${examError.message}`);
  if (!exam) throw new Error("الاختبار المطلوب غير موجود في هذه الدورة.");

  revalidatePath(`/admin/courses/${parsed.data.course_id}/exams`);
  revalidatePath("/dashboard");
  revalidatePath(`/exams/${parsed.data.exam_id}`);
  redirect(`/admin/courses/${parsed.data.course_id}/exams?deleted=1`);
}

export async function uploadCourseCover(formData: FormData) {
  await requireActiveCourseManager();

  const file = formData.get("cover");
  if (!(file instanceof File)) {
    return { error: "اختر صورة للدورة." };
  }

  const supportedTypes: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const extension = supportedTypes[file.type];
  if (!extension) {
    return { error: "اختر صورة بصيغة JPG أو PNG أو WebP." };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { error: "الحد الأقصى لحجم صورة الدورة 5 ميجابايت." };
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !supabaseUrl) {
    return { error: "إعداد رفع الصور غير مكتمل. أضف SUPABASE_SERVICE_ROLE_KEY إلى متغيرات الخادم." };
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const objectPath = `${randomUUID()}.${extension}`;
  const { error } = await adminClient.storage
    .from("course-covers")
    .upload(objectPath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return { error: `تعذر رفع الصورة: ${error.message}` };
  }
  return { path: objectPath };
}

async function requireActiveStudentReviewer() {
  const actor = await getCurrentProfile();
  if (!actor) {
    redirect("/login");
  }
  if (
    (actor.role !== "super_admin" && actor.role !== "teacher") ||
    actor.status !== "active"
  ) {
    throw new Error("لا تملك صلاحية مراجعة حسابات الطلاب.");
  }
  return actor;
}

export async function createStudentAccount(formData: FormData) {
  const parsed = createStudentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "بيانات إنشاء الحساب غير صالحة.");
  }

  const actor = await requireActiveStudentReviewer();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !supabaseUrl) {
    throw new Error("إعداد إنشاء الحسابات اليدوي غير مكتمل. أضف SUPABASE_SERVICE_ROLE_KEY إلى متغيرات الخادم السرية ثم أعد تشغيل التطبيق.");
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: request, error: requestError } = await adminClient
    .from("student_signup_requests")
    .select("id, full_name, phone, parent_phone, grade_level, status")
    .eq("id", parsed.data.request_id)
    .eq("status", "pending")
    .maybeSingle();
  if (requestError) {
    throw new Error(`تعذر تحميل طلب التسجيل: ${requestError.message}`);
  }
  if (!request) {
    throw new Error("طلب التسجيل غير موجود أو تمت مراجعته بالفعل.");
  }

  const phone = normalizePhone(request.phone);
  const parentPhone = normalizePhone(request.parent_phone);
  if (!phone || !parentPhone) {
    throw new Error("رقم الطالب أو ولي الأمر غير صالح. راجع بيانات الطلب.");
  }

  const { data: existingStudent, error: existingStudentError } = await adminClient
    .from("profiles")
    .select("id")
    .eq("phone", phone)
    .maybeSingle();
  if (existingStudentError) {
    throw new Error(`تعذر التحقق من رقم الطالب: ${existingStudentError.message}`);
  }
  if (existingStudent) {
    throw new Error("يوجد حساب مسجل بهذا الرقم بالفعل. استخدم إدارة حالة الحساب.");
  }

  const email = getStudentLoginEmail(phone);
  const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
    email,
    email_confirm: true,
    password: parsed.data.password,
    user_metadata: {
      full_name: request.full_name,
      phone,
      parent_phone: parentPhone,
      grade_level: request.grade_level,
    },
  });
  if (authError || !authData.user) {
    throw new Error(`تعذر إنشاء حساب الطالب: ${authError?.message ?? "لم يُرجع Supabase مستخدمًا."}`);
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .update({ status: "active", email: null })
    .eq("id", authData.user.id)
    .eq("role", "student")
    .select("id")
    .maybeSingle();
  if (profileError || !profile) {
    const reason = profileError?.message ?? "لم يتم إنشاء ملف الطالب.";
    const { error: cleanupError } = await adminClient.auth.admin.deleteUser(authData.user.id);
    if (cleanupError) {
      throw new Error(`تعذر تفعيل الحساب (${reason}) وتعذر تنظيفه (${cleanupError.message}).`);
    }
    throw new Error(`تعذر تفعيل الحساب؛ تم حذف الحساب غير المكتمل. ${reason}`);
  }

  const { error: reviewError } = await adminClient
    .from("student_signup_requests")
    .update({
      status: "approved",
      reviewed_at: new Date().toISOString(),
      reviewed_by: actor.id,
      auth_user_id: authData.user.id,
    })
    .eq("id", request.id)
    .eq("status", "pending");
  if (reviewError) {
    const { error: cleanupError } = await adminClient.auth.admin.deleteUser(authData.user.id);
    if (cleanupError) {
      throw new Error(`تعذر إكمال الطلب (${reviewError.message}) وتعذر تنظيف الحساب (${cleanupError.message}).`);
    }
    throw new Error(`تعذر إكمال الطلب؛ تم حذف الحساب غير المكتمل. ${reviewError.message}`);
  }

  revalidatePath("/admin");
  revalidatePath("/login");
  redirect("/admin?created=1");
}

export async function rejectStudentSignupRequest(formData: FormData) {
  const parsed = z.uuid().safeParse(formData.get("request_id"));
  if (!parsed.success) {
    throw new Error("طلب رفض التسجيل غير صالح.");
  }

  const actor = await requireActiveStudentReviewer();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !supabaseUrl) {
    throw new Error("إعداد رفض طلبات التسجيل غير مكتمل. أضف SUPABASE_SERVICE_ROLE_KEY إلى متغيرات الخادم السرية.");
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: rejectedRequest, error } = await adminClient
    .from("student_signup_requests")
    .update({
      status: "rejected",
      reviewed_at: new Date().toISOString(),
      reviewed_by: actor.id,
    })
    .eq("id", parsed.data)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`تعذر رفض طلب التسجيل: ${error.message}`);
  }
  if (!rejectedRequest) {
    throw new Error("طلب التسجيل غير موجود أو تمت مراجعتُه مسبقًا.");
  }

  revalidatePath("/admin");
  redirect("/admin?rejected=1");
}

export async function changeStudentPassword(formData: FormData) {
  const parsed = changeStudentPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "بيانات تغيير كلمة المرور غير صالحة.");
  }

  await requireActiveStudentReviewer();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !supabaseUrl) {
    throw new Error("إعداد إدارة كلمات المرور غير مكتمل. أضف SUPABASE_SERVICE_ROLE_KEY إلى متغيرات الخادم السرية.");
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: student, error: studentError } = await adminClient
    .from("profiles")
    .select("id")
    .eq("id", parsed.data.student_id)
    .eq("role", "student")
    .maybeSingle();

  if (studentError) {
    throw new Error(`تعذر التحقق من حساب الطالب: ${studentError.message}`);
  }
  if (!student) {
    throw new Error("حساب الطالب غير موجود.");
  }

  const { error: passwordError } = await adminClient.auth.admin.updateUserById(
    student.id,
    { password: parsed.data.password },
  );
  if (passwordError) {
    throw new Error(`تعذر تغيير كلمة مرور الطالب: ${passwordError.message}`);
  }

  revalidatePath("/admin");
  redirect("/admin?passwordChanged=1");
}

export async function deleteStudentAccount(formData: FormData) {
  const parsed = deleteStudentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error("طلب حذف حساب الطالب غير صالح.");
  }

  await requireActiveStudentReviewer();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !supabaseUrl) {
    throw new Error("إعداد حذف الحسابات غير مكتمل. أضف SUPABASE_SERVICE_ROLE_KEY إلى متغيرات الخادم السرية.");
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: student, error: studentError } = await adminClient
    .from("profiles")
    .select("id")
    .eq("id", parsed.data.student_id)
    .eq("role", "student")
    .maybeSingle();

  if (studentError) {
    throw new Error(`تعذر التحقق من حساب الطالب: ${studentError.message}`);
  }
  if (!student) {
    throw new Error("حساب الطالب غير موجود.");
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(student.id);
  if (deleteError) {
    throw new Error(`تعذر حذف حساب الطالب: ${deleteError.message}`);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/courses");
  revalidatePath("/admin/enrollments");
  revalidatePath("/admin/payments");
  revalidatePath("/dashboard");
  redirect("/admin?studentDeleted=1");
}

export async function changeStudentStatus(formData: FormData) {
  const parsed = statusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error("طلب تحديث حالة الطالب غير صالح.");
  }

  await requireActiveStudentReviewer();

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !supabaseUrl) {
    throw new Error("إعداد إدارة الحسابات غير مكتمل. أضف SUPABASE_SERVICE_ROLE_KEY إلى متغيرات الخادم السرية.");
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: student, error: studentError } = await adminClient
    .from("profiles")
    .select("id")
    .eq("id", parsed.data.student_id)
    .eq("role", "student")
    .maybeSingle();

  if (studentError) {
    throw new Error(`تعذر التحقق من حساب الطالب: ${studentError.message}`);
  }
  if (!student) {
    throw new Error("حساب الطالب غير موجود.");
  }

  const { error: authError } = await adminClient.auth.admin.updateUserById(
    student.id,
    { ban_duration: parsed.data.status === "active" ? "none" : "876000h" },
  );
  if (authError) {
    throw new Error(`تعذر تحديث دخول حساب الطالب: ${authError.message}`);
  }

  const { error: profileError } = await adminClient
    .from("profiles")
    .update({ status: parsed.data.status })
    .eq("id", student.id)
    .eq("role", "student");
  if (profileError) {
    throw new Error(`تم تحديث دخول الطالب لكن تعذر تحديث حالته في المنصة: ${profileError.message}`);
  }

  const notificationText: Record<string, { title: string; body: string }> = {
    active: {
      title: "تم تفعيل حسابك",
      body: "يمكنك الآن تسجيل الدخول ومتابعة الدورات المتاحة لك.",
    },
    suspended: {
      title: "تم تعليق الحساب",
      body: "يرجى التواصل مع إدارة المنصة لمزيد من المعلومات.",
    },
    rejected: {
      title: "تحديث طلب التسجيل",
      body: "تعذر قبول طلب التسجيل. يرجى التواصل مع إدارة المنصة.",
    },
  };
  const { error: notificationError } = await adminClient.from("notifications").insert({
    recipient_id: student.id,
    ...notificationText[parsed.data.status],
  });
  if (notificationError) {
    console.error("تعذر إرسال التنبيه الداخلي بعد تحديث حالة الطالب:", notificationError.message);
  }

  revalidatePath("/admin");
  revalidatePath("/pending");
  redirect(`/admin?statusChanged=${parsed.data.status}`);
}

export async function saveCourse(formData: FormData) {
  const parsed = courseSchema.safeParse({
    ...Object.fromEntries(formData),
    is_public: formData.get("is_public") === "on",
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "بيانات الدورة غير صالحة.");
  }

  const actor = await requireActiveCourseManager();
  const supabase = await createSupabaseServerClient();
  const { id, ...course } = parsed.data;
  const courseData = { ...course, price: 0 };
  const legacyCourseData = {
    title: course.title,
    description: course.description,
    grade_level: course.grade_level,
    cover_path: course.cover_path,
    price: 0,
    status: course.status,
    is_public: course.is_public,
  };
  let legacySchema = false;

  if (id) {
    let { data, error } = await supabase
      .from("courses")
      .update(courseData)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error && isMissingColumnError(error, "category")) {
      legacySchema = true;
      ({ data, error } = await supabase
        .from("courses")
        .update(legacyCourseData)
        .eq("id", id)
        .select("id")
        .maybeSingle());
    }
    if (error) {
      throw new Error(`تعذر حفظ الدورة: ${error.message}`);
    }
    if (!data) {
      throw new Error("لم يتم العثور على الدورة المطلوبة.");
    }
  } else {
    let { error } = await supabase
      .from("courses")
      .insert({ ...courseData, created_by: actor.id });
    if (error && isMissingColumnError(error, "category")) {
      legacySchema = true;
      ({ error } = await supabase
        .from("courses")
        .insert({ ...legacyCourseData, created_by: actor.id }));
    }
    if (error) {
      throw new Error(`تعذر إنشاء الدورة: ${error.message}`);
    }
  }

  updateTag("public-courses");
  revalidatePath("/");
  revalidatePath("/admin/courses");
  redirect(`/admin/courses?saved=1${legacySchema ? "&legacy=1" : ""}`);
}

export async function archiveCourse(formData: FormData) {
  const parsed = z.uuid().safeParse(formData.get("course_id"));
  if (!parsed.success) {
    throw new Error("معرّف الدورة غير صالح.");
  }
  await requireActiveCourseManager();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("courses")
    .update({ status: "archived", is_public: false })
    .eq("id", parsed.data)
    .select("id")
    .maybeSingle();
  if (error) {
    throw new Error(`تعذر أرشفة الدورة: ${error.message}`);
  }
  if (!data) {
    throw new Error("لم يتم العثور على الدورة المطلوبة.");
  }

  updateTag("public-courses");
  revalidatePath("/");
  revalidatePath("/admin/courses");
  redirect("/admin/courses?archived=1");
}

export async function deleteCourse(formData: FormData) {
  const parsed = z.uuid().safeParse(formData.get("course_id"));
  if (!parsed.success) {
    throw new Error("معرّف الدورة غير صالح.");
  }
  await requireActiveCourseManager();

  const supabase = await createSupabaseServerClient();
  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id, title")
    .eq("id", parsed.data)
    .maybeSingle();
  if (courseError) {
    throw new Error(`تعذر التحقق من الدورة قبل حذفها: ${courseError.message}`);
  }
  if (!course) {
    throw new Error("الدورة المطلوبة غير موجودة.");
  }

  const storage = supabase.storage.from("course-materials");
  const objectPaths: string[] = [];
  for (const folder of ["videos", "materials"]) {
    let offset = 0;
    while (true) {
      const { data: files, error } = await storage.list(`${course.id}/${folder}`, {
        limit: 1000,
        offset,
      });
      if (error) {
        throw new Error(`تعذر جرد ملفات الدورة قبل حذفها: ${error.message}`);
      }

      const objects = (files ?? []).filter((file) => file.id !== null);
      objectPaths.push(...objects.map((file) => `${course.id}/${folder}/${file.name}`));
      if (!files || files.length < 1000) {
        break;
      }
      offset += files.length;
    }
  }

  for (let index = 0; index < objectPaths.length; index += 100) {
    const { error } = await storage.remove(objectPaths.slice(index, index + 100));
    if (error) {
      throw new Error(`تعذر حذف ملفات الدورة؛ لم يتم حذف بيانات الدورة. ${error.message}`);
    }
  }

  const { data: deletedCourse, error: deleteError } = await supabase
    .from("courses")
    .delete()
    .eq("id", course.id)
    .select("id")
    .maybeSingle();
  if (deleteError) {
    throw new Error(`تعذر حذف بيانات الدورة بعد حذف ملفاتها: ${deleteError.message}`);
  }
  if (!deletedCourse) {
    throw new Error("لم يتم حذف الدورة؛ ربما تغيرت صلاحياتك أثناء العملية.");
  }

  updateTag("public-courses");
  revalidatePath("/");
  revalidatePath("/admin/courses");
  revalidatePath("/dashboard");
  redirect("/admin/courses?deleted=1");
}

export async function saveLesson(formData: FormData) {
  const parsed = lessonSchema.safeParse({
    ...Object.fromEntries(formData),
    is_published: formData.get("is_published") === "on",
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "بيانات الدرس غير صالحة.");
  }
  if (parsed.data.video_url && !getVideoEmbedUrl(parsed.data.video_url)) {
    redirect(`/admin/courses/${parsed.data.course_id}/lessons?videoError=1`);
  }

  await requireActiveCourseManager();
  const supabase = await createSupabaseServerClient();
  let sectionId = parsed.data.section_id;

  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id")
    .eq("id", parsed.data.course_id)
    .maybeSingle();
  if (courseError) {
    throw new Error(`تعذر التحقق من الدورة: ${courseError.message}`);
  }
  if (!course) {
    throw new Error("الدورة المطلوبة غير موجودة.");
  }

  const videoPath = parsed.data.video_path;
  const pdfPath = parsed.data.pdf_path;
  if (videoPath && !new RegExp(`^${course.id}/videos/[0-9a-f-]{36}\\.(mp4|webm)$`, "i").test(videoPath)) {
    throw new Error("مسار ملف الفيديو غير صالح لهذه الدورة.");
  }
  if (pdfPath && !new RegExp(`^${course.id}/materials/[0-9a-f-]{36}\\.pdf$`, "i").test(pdfPath)) {
    throw new Error("مسار ملف PDF غير صالح لهذه الدورة.");
  }
  if (videoPath && parsed.data.video_url) {
    throw new Error("اختر ملف فيديو مرفوعًا أو رابط فيديو خارجيًا، وليس الاثنين معًا.");
  }
  for (const storagePath of [videoPath, pdfPath].filter(Boolean)) {
    const { error } = await supabase.storage
      .from("course-materials")
      .createSignedUrl(storagePath, 60);
    if (error) {
      throw new Error(`تعذر التحقق من الملف المرفوع: ${error.message}`);
    }
  }

  if (sectionId) {
    const { data: section, error } = await supabase
      .from("course_sections")
      .select("id")
      .eq("id", sectionId)
      .eq("course_id", course.id)
      .maybeSingle();
    if (error) {
      throw new Error(`تعذر التحقق من القسم: ${error.message}`);
    }
    if (!section) {
      throw new Error("القسم المحدد لا يتبع هذه الدورة.");
    }
  } else {
    const sectionTitle = parsed.data.section_title.trim();
    if (sectionTitle.length < 2) {
      redirect(`/admin/courses/${course.id}/lessons?sectionError=1`);
    }
    const { count, error: countError } = await supabase
      .from("course_sections")
      .select("id", { count: "exact", head: true })
      .eq("course_id", course.id);
    if (countError) {
      throw new Error(`تعذر ترتيب القسم الجديد: ${countError.message}`);
    }
    const { data: section, error } = await supabase
      .from("course_sections")
      .insert({
        course_id: course.id,
        title: sectionTitle,
        position: count ?? 0,
      })
      .select("id")
      .single();
    if (error) {
      throw new Error(`تعذر إنشاء القسم: ${error.message}`);
    }
    sectionId = section.id;
  }

  const { count, error: lessonCountError } = await supabase
    .from("lessons")
    .select("id", { count: "exact", head: true })
    .eq("section_id", sectionId);
  if (lessonCountError) {
    throw new Error(`تعذر ترتيب الدرس: ${lessonCountError.message}`);
  }
  const { data: lesson, error: lessonError } = await supabase.from("lessons").insert({
    section_id: sectionId,
    title: parsed.data.title,
    description: parsed.data.description,
    video_path: videoPath || parsed.data.video_url || null,
    is_published: parsed.data.is_published,
    position: count ?? 0,
  }).select("id").single();
  if (lessonError) {
    throw new Error(`تعذر حفظ الدرس: ${lessonError.message}`);
  }
  if (pdfPath) {
    const { error } = await supabase.from("lesson_attachments").insert({
      lesson_id: lesson.id,
      title: parsed.data.title,
      storage_path: pdfPath,
      content_type: "application/pdf",
    });
    if (error) {
      throw new Error(`تم حفظ الدرس لكن تعذر ربط ملف PDF: ${error.message}`);
    }
  }

  revalidatePath(`/admin/courses/${course.id}/lessons`);
  revalidatePath(`/courses/${course.id}`);
  revalidatePath("/");
  redirect(`/admin/courses/${course.id}/lessons?saved=1`);
}

export async function hideLesson(formData: FormData) {
  const parsed = z.object({ lesson_id: z.uuid(), course_id: z.uuid() }).safeParse(
    Object.fromEntries(formData),
  );
  if (!parsed.success) {
    throw new Error("طلب إخفاء الدرس غير صالح.");
  }
  await requireActiveCourseManager();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("lessons")
    .update({ is_published: false })
    .eq("id", parsed.data.lesson_id)
    .eq("course_sections.course_id", parsed.data.course_id)
    .select("id, course_sections!inner(course_id)")
    .maybeSingle();
  if (error) {
    throw new Error(`تعذر إخفاء الدرس: ${error.message}`);
  }
  if (!data) {
    throw new Error("لم يتم العثور على الدرس المطلوب.");
  }
  revalidatePath(`/admin/courses/${parsed.data.course_id}/lessons`);
  revalidatePath(`/courses/${parsed.data.course_id}`);
  redirect(`/admin/courses/${parsed.data.course_id}/lessons?hidden=1`);
}

export async function reviewPayment(formData: FormData) {
  const parsed = z.object({
    payment_id: z.uuid(),
    decision: z.enum(["approve", "reject"]),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("طلب مراجعة الدفع غير صالح.");
  await requireActiveSuperAdmin();

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("review_course_payment", {
    target_payment_id: parsed.data.payment_id,
    approve_payment: parsed.data.decision === "approve",
  });
  if (error) throw new Error(`تعذر مراجعة الدفع: ${error.message}`);

  revalidatePath("/admin/payments");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/");
  redirect("/admin/payments?reviewed=1");
}

export async function addStudentToCourse(formData: FormData) {
  const parsed = z.object({
    course_id: z.uuid(),
    student_id: z.uuid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error("بيانات إضافة الطالب إلى الدورة غير صالحة.");
  }

  await requireActiveCourseManager();
  const supabase = await createSupabaseServerClient();
  const [{ data: course, error: courseError }, { data: student, error: studentError }] = await Promise.all([
    supabase
      .from("courses")
      .select("id, status, grade_level")
      .eq("id", parsed.data.course_id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id, role, status, students(grade_level)")
      .eq("id", parsed.data.student_id)
      .maybeSingle(),
  ]);

  if (courseError) throw new Error(`تعذر التحقق من الدورة: ${courseError.message}`);
  if (studentError) throw new Error(`تعذر التحقق من حساب الطالب: ${studentError.message}`);
  if (!course || course.status !== "published") {
    throw new Error("يجب نشر الدورة قبل إضافة الطلاب إليها.");
  }
  if (!student || student.role !== "student" || student.status !== "active") {
    throw new Error("يمكن إضافة الطلاب ذوي الحسابات النشطة فقط.");
  }

  const studentDetails = Array.isArray(student.students) ? student.students[0] : student.students;
  if (!studentDetails || studentDetails.grade_level !== course.grade_level) {
    throw new Error("مستوى المتعلم لا يطابق مستوى الدورة.");
  }

  const { data: existingEnrollment, error: enrollmentCheckError } = await supabase
    .from("enrollments")
    .select("id, status")
    .eq("course_id", course.id)
    .eq("student_id", student.id)
    .maybeSingle();
  if (enrollmentCheckError) {
    throw new Error(`تعذر التحقق من تسجيل الطالب: ${enrollmentCheckError.message}`);
  }
  if (existingEnrollment?.status === "active") {
    throw new Error("الطالب مسجل بالفعل في هذه الدورة.");
  }

  const enrollmentQuery = existingEnrollment
    ? supabase
        .from("enrollments")
        .update({ status: "active" })
        .eq("id", existingEnrollment.id)
    : supabase.from("enrollments").insert({
        course_id: course.id,
        student_id: student.id,
        status: "active",
      });
  const { error: saveError } = await enrollmentQuery;
  if (saveError) {
    throw new Error(`تعذر إضافة الطالب إلى الدورة: ${saveError.message}`);
  }

  revalidatePath(`/admin/courses/${course.id}/students`);
  revalidatePath("/dashboard");
  revalidatePath(`/courses/${course.id}`);
  redirect(`/admin/courses/${course.id}/students?added=1`);
}

export async function reviewEnrollment(formData: FormData) {
  const parsed = z.object({
    enrollment_id: z.uuid(),
    decision: z.enum(["approve", "reject"]),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("طلب مراجعة الالتحاق غير صالح.");
  const actor = await requireActiveSuperAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: enrollment, error: loadError } = await supabase
    .from("enrollments")
    .select("id, student_id, course_id, courses!inner(status, grade_level)")
    .eq("id", parsed.data.enrollment_id)
    .eq("status", "pending")
    .maybeSingle();
  if (loadError) throw new Error(`تعذر تحميل طلب الالتحاق: ${loadError.message}`);
  if (!enrollment) throw new Error("طلب الالتحاق غير موجود أو تمت مراجعته بالفعل.");

  const courseDetails = Array.isArray(enrollment.courses) ? enrollment.courses[0] : enrollment.courses;
  if (!courseDetails || courseDetails.status !== "published") {
    throw new Error("يمكن مراجعة طلبات الدورات المنشورة فقط.");
  }
  const [{ data: studentProfile, error: profileError }, { data: studentDetails, error: studentError }] = await Promise.all([
    supabase.from("profiles").select("status, role").eq("id", enrollment.student_id).maybeSingle(),
    supabase.from("students").select("grade_level").eq("profile_id", enrollment.student_id).maybeSingle(),
  ]);
  if (profileError) throw new Error(`تعذر التحقق من حالة حساب الطالب: ${profileError.message}`);
  if (studentError) throw new Error(`تعذر التحقق من صف الطالب: ${studentError.message}`);
  if (studentProfile?.role !== "student" || studentProfile.status !== "active" ||
      studentDetails?.grade_level !== courseDetails.grade_level) {
    throw new Error("لا يمكن اعتماد الطلب؛ تحقق من تفعيل حساب الطالب وصفه الدراسي.");
  }

  const nextStatus = parsed.data.decision === "approve" ? "active" : "revoked";
  const { data: updatedEnrollment, error } = await supabase
    .from("enrollments")
    .update({ status: nextStatus })
    .eq("id", enrollment.id)
    .eq("status", "pending");
  if (error) throw new Error(`تعذر تحديث حالة الالتحاق: ${error.message}`);
  if (!updatedEnrollment) {
    const { data: confirmed, error: verifyError } = await supabase
      .from("enrollments")
      .select("id")
      .eq("id", enrollment.id)
      .eq("status", nextStatus)
      .maybeSingle();
    if (verifyError) throw new Error(`تعذر التحقق من تحديث طلب الالتحاق: ${verifyError.message}`);
    if (!confirmed) throw new Error("تمت مراجعة الطلب من جهة أخرى. أعد تحميل الصفحة.");
  }

  const { error: notificationError } = await supabase.from("notifications").insert({
    recipient_id: enrollment.student_id,
    title: nextStatus === "active" ? "تم قبول طلب الالتحاق" : "تحديث طلب الالتحاق",
    body: nextStatus === "active" ? "يمكنك الآن فتح الدورة من لوحة الطالب." : "تعذر قبول طلب الالتحاق. تواصل مع الإدارة للمساعدة.",
    href: nextStatus === "active" ? `/courses/${enrollment.course_id}` : "/dashboard",
  });
  if (notificationError) {
    throw new Error(`تم تحديث حالة الالتحاق لكن تعذر إرسال التنبيه: ${notificationError.message}`);
  }
  const { error: logError } = await supabase.from("activity_logs").insert({
    actor_id: actor.id,
    action: `enrollment_${nextStatus}`,
    entity_type: "enrollment",
    entity_id: enrollment.id,
  });
  if (logError) throw new Error(`تمت المراجعة لكن تعذر تسجيلها في سجل النشاط: ${logError.message}`);

  revalidatePath("/admin/enrollments");
  revalidatePath("/dashboard");
  revalidatePath(`/courses/${enrollment.course_id}`);
  redirect("/admin/enrollments?reviewed=1");
}

export async function publishAnnouncement(formData: FormData) {
  const parsed = z.object({
    title: z.string().trim().min(3).max(120),
    body: z.string().trim().min(3).max(4000),
    audience: z.enum(["all", "grade", "student"]),
    grade_level: z.union([
      z.literal(""),
      z.enum(["beginner", "intermediate", "advanced"]),
    ]),
    target_student_id: z.union([z.literal(""), z.uuid()]),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "بيانات الإعلان غير صالحة.");
  }
  if (parsed.data.audience === "grade" && !parsed.data.grade_level) {
    throw new Error("اختر مستوى التعلّم المستهدف.");
  }
  if (parsed.data.audience === "student" && !parsed.data.target_student_id) {
    throw new Error("اختر الطالب المستهدف.");
  }

  const actor = await requireActiveCourseManager();
  const supabase = await createSupabaseServerClient();
  if (parsed.data.audience === "student") {
    const { data: targetStudent, error: studentError } = await supabase
      .from("profiles")
      .select("id, students!inner(grade_level)")
      .eq("id", parsed.data.target_student_id)
      .eq("role", "student")
      .eq("status", "active")
      .maybeSingle();
    if (studentError) throw new Error(`تعذر التحقق من الطالب المستهدف: ${studentError.message}`);
    if (!targetStudent) throw new Error("الطالب المحدد غير موجود أو حسابه غير نشط.");

    const { data: announcement, error: announcementError } = await supabase
      .from("announcements")
      .insert({
        title: parsed.data.title,
        body: parsed.data.body,
        target_profile_ids: [targetStudent.id],
        is_published: true,
        published_at: new Date().toISOString(),
        created_by: actor.id,
      })
      .select("id")
      .single();
    if (announcementError) throw new Error(`تعذر حفظ الإشعار: ${announcementError.message}`);

    const { error: notificationError } = await supabase.from("notifications").insert({
      recipient_id: targetStudent.id,
      title: parsed.data.title,
      body: parsed.data.body,
      href: "/notifications",
    });
    if (notificationError) {
      const { error: cleanupError } = await supabase
        .from("announcements")
        .delete()
        .eq("id", announcement.id);
      if (cleanupError) {
        throw new Error(
          `تعذر إرسال الإشعار: ${notificationError.message}. وتعذر حذف الإعلان غير المرسل: ${cleanupError.message}`,
        );
      }
      throw new Error(`تعذر إرسال الإشعار: ${notificationError.message}`);
    }

    const { error: logError } = await supabase.from("activity_logs").insert({
      actor_id: actor.id,
      action: "announcement_published",
      entity_type: "announcement",
      entity_id: announcement.id,
      details: { target_profile_id: targetStudent.id },
    });
    if (logError) throw new Error(`تم إرسال الإشعار لكن تعذر تسجيله في سجل النشاط: ${logError.message}`);
  } else {
    const { error } = await supabase.rpc("publish_announcement", {
      target_title: parsed.data.title,
      target_body: parsed.data.body,
      target_grade_level: parsed.data.audience === "grade" ? parsed.data.grade_level : null,
    });
    if (error) throw new Error(`تعذر إرسال الإشعار: ${error.message}`);
  }
  revalidatePath("/admin/announcements");
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  redirect("/admin/announcements?published=1");
}
