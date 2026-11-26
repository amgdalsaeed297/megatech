import Link from "next/link";

type Props = {
  eyebrow: string;
  title: string;
  description: string;
};

export function AuthAside({ eyebrow, title, description }: Props) {
  return (
    <aside className="auth-aside">
      <Link className="brand" href="/">
        <span className="brand-mark">∑</span>
        <span className="brand-copy"><strong>الأستاذ أبو أنس</strong><small>الرياضيات ببساطة</small></span>
      </Link>
      <div className="auth-aside-copy">
        <span className="eyebrow"><span className="eyebrow-dot" /> {eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="auth-aside-foot">منصة الأستاذ أبو أنس · الرياضيات</div>
    </aside>
  );
}
