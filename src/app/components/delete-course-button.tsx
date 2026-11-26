"use client";

import { useFormStatus } from "react-dom";

type Props = {
  courseTitle: string;
};

export function DeleteCourseButton({ courseTitle }: Props) {
  const { pending } = useFormStatus();

  return (
    <button
      className="small-button reject"
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm(`سيتم حذف دورة "${courseTitle}" نهائيًا مع دروسها وتسجيلات الطلاب وملفاتها. لا يمكن التراجع. هل تريد المتابعة؟`)) {
          event.preventDefault();
        }
      }}
    >
      {pending ? "جارٍ الحذف..." : "حذف الدورة نهائيًا"}
    </button>
  );
}
