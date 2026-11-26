"use client";

import { useFormStatus } from "react-dom";

type Props = {
  studentName: string;
};

export function DeleteStudentButton({ studentName }: Props) {
  const { pending } = useFormStatus();

  return (
    <button
      className="small-button reject"
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm(`سيتم حذف حساب الطالب "${studentName}" نهائيًا وكل تسجيلاته. هل تريد المتابعة؟`)) {
          event.preventDefault();
        }
      }}
    >
      {pending ? "جارٍ الحذف..." : "حذف الحساب"}
    </button>
  );
}
