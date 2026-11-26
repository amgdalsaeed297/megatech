import Link from "next/link";

type Props = {
  subtitle: string;
  href?: string;
  className?: string;
};

export function SiteBrand({ subtitle, href = "/", className = "" }: Props) {
  return (
    <Link
      className={`brand ${className}`.trim()}
      href={href}
      aria-label="MEGA TECH - الصفحة الرئيسية"
    >
      <span className="brand-copy">
        <strong>MEGA TECH</strong>
        <small>{subtitle}</small>
      </span>
    </Link>
  );
}
