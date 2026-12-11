"use client";

import { useFormStatus } from "react-dom";

export function DeleteExamButton({ examTitle }: { examTitle: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      className="small-button reject"
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm(`سيتم حذف اختبار "${examTitle}" نهائيًا مع أسئلته ونتائج الطلاب. هل تريد المتابعة؟`)) {
          event.preventDefault();
        }
      }}
    >
      {pending ? "جارٍ الحذف..." : "حذف الاختبار"}
    </button>
  );
}
