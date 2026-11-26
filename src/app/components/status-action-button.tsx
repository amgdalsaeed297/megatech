"use client";

import { useFormStatus } from "react-dom";

type Props = {
  children: React.ReactNode;
  className: string;
};

export function StatusActionButton({ children, className }: Props) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={pending}>
      {pending ? "جارٍ الحفظ..." : children}
    </button>
  );
}
