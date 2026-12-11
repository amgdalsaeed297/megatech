"use client";

import { useEffect, useState } from "react";

export function ExamTimer({
  seconds,
  formId,
}: {
  seconds: number;
  formId: string;
}) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    if (remaining <= 0) {
      const form = document.getElementById(formId) as HTMLFormElement | null;
      form?.requestSubmit();
      return;
    }
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining, formId]);

  const minutes = Math.floor(remaining / 60);
  const secs = remaining % 60;
  return (
    <span className="status-pill" role="timer" aria-live="polite">
      الوقت المتبقي: {minutes}:{secs.toString().padStart(2, "0")}
    </span>
  );
}
