import { SiteBrand } from "@/app/components/site-brand";

type Props = {
  eyebrow: string;
  title: string;
  description: string;
};

export function AuthAside({ eyebrow, title, description }: Props) {
  return (
    <aside className="auth-aside">
      <SiteBrand subtitle="برمجة • روبوتات • ذكاء اصطناعي" />
      <div className="auth-aside-copy">
        <span className="eyebrow"><span className="eyebrow-dot" /> {eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="auth-aside-foot">مساحة آمنة لمشاريعك وتقدّمك</div>
    </aside>
  );
}
