"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup, type AuthActionState } from "@/app/actions/auth";

const initialState: AuthActionState = {};

type Props = {
  mode: "login" | "signup";
};

const gradeLabels: Record<string, string> = {
  first_secondary: "الصف الأول الثانوي",
  second_secondary: "الصف الثاني الثانوي",
  third_secondary: "الصف الثالث الثانوي",
};

export function AuthForm({ mode }: Props) {
  const action = mode === "signup" ? signup : login;
  const [state, formAction, pending] = useActionState(action, initialState);
  const isSignup = mode === "signup";

  return (
    <form className="auth-form" action={formAction} noValidate>
      {isSignup && (
        <label className="form-field">
          <span>الاسم بالكامل</span>
          <input name="full_name" autoComplete="name" placeholder="الاسم الثلاثي" required />
          {state?.errors?.full_name?.[0] && <small className="field-error">{state.errors.full_name[0]}</small>}
        </label>
      )}
      <label className="form-field">
        <span>{isSignup ? "رقم هاتف الطالب" : "رقم الهاتف أو بريد المدرّس"}</span>
        <input
          name="phone"
          type={isSignup ? "tel" : "text"}
          inputMode={isSignup ? "tel" : "text"}
          autoComplete={isSignup ? "tel" : "username"}
          placeholder={isSignup ? "مصري 01xxxxxxxxx أو إماراتي 05xxxxxxxx" : "رقم هاتف الطالب أو المدرّس، أو بريد المدرّس"}
          required
        />
        {state?.errors?.phone?.[0] && <small className="field-error">{state.errors.phone[0]}</small>}
      </label>
      {isSignup && (
        <>
          <label className="form-field">
            <span>رقم هاتف ولي الأمر</span>
            <input name="parent_phone" type="tel" inputMode="tel" placeholder="مصر 01xxxxxxxxx أو الإمارات 05xxxxxxxx" required />
            {state?.errors?.parent_phone?.[0] && <small className="field-error">{state.errors.parent_phone[0]}</small>}
          </label>
          <label className="form-field">
            <span>الصف الدراسي</span>
            <select name="grade_level" defaultValue="" required>
              <option value="" disabled>اختر صفك الدراسي</option>
              {Object.entries(gradeLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            {state?.errors?.grade_level?.[0] && <small className="field-error">{state.errors.grade_level[0]}</small>}
          </label>
        </>
      )}
      {!isSignup && (
        <label className="form-field">
          <span>كلمة المرور</span>
          <input name="password" type="password" autoComplete="current-password" required />
          {state?.errors?.password?.[0] && <small className="field-error">{state.errors.password[0]}</small>}
        </label>
      )}
      {isSignup && (
        <label className="consent-field">
          <input type="checkbox" name="consent" required />
          <span>أؤكد صحة بيانات التواصل، وأوافق على مراجعة المدرّس للطلب وإنشاء الحساب يدويًا عند الموافقة.</span>
        </label>
      )}
      {state?.message && <p className="form-message" role="alert">{state.message}</p>}
      <button className="button button-gold auth-submit" type="submit" disabled={pending}>
        {pending ? "جارٍ الإرسال..." : isSignup ? "إرسال طلب التسجيل" : "تسجيل الدخول"}
      </button>
      <p className="auth-switch">
        {isSignup ? "لديك حساب بالفعل؟ " : "ليس لديك حساب؟ "}
        <Link href={isSignup ? "/login" : "/register"}>
          {isSignup ? "سجّل الدخول" : "أنشئ حسابًا"}
        </Link>
      </p>
    </form>
  );
}
