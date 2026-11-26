"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  resendPhoneVerification,
  verifyPhone,
  type AuthActionState,
} from "@/app/actions/auth";

const initialState: AuthActionState = {};

export function VerifyPhoneForm() {
  const [verifyState, verifyAction, verifying] = useActionState(verifyPhone, initialState);
  const [resendState, resendAction, resending] = useActionState(
    resendPhoneVerification,
    initialState,
  );

  return (
    <div className="auth-form">
      <form className="auth-form" action={verifyAction}>
        <label className="form-field">
          <span>رمز التحقق</span>
          <input
            name="token"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="أدخل الرمز المكوّن من 6 أرقام"
            required
          />
        </label>
        {verifyState?.message && (
          <p className="form-message" role="alert">{verifyState.message}</p>
        )}
        <button className="button button-gold auth-submit" type="submit" disabled={verifying}>
          {verifying ? "جارٍ التحقق..." : "تأكيد رقم الهاتف"}
        </button>
      </form>
      <form action={resendAction}>
        <input type="hidden" name="resend" value="true" />
        {resendState?.message && (
          <p className="form-message" role="status">{resendState.message}</p>
        )}
        <button className="text-button" type="submit" disabled={resending}>
          {resending ? "جارٍ الإرسال..." : "إعادة إرسال رمز التحقق"}
        </button>
      </form>
      <p className="auth-switch">
        <Link href="/register">العودة إلى التسجيل</Link>
      </p>
    </div>
  );
}
