export function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 3.25a8.6 8.6 0 0 0-7.4 13l-1.1 4 4.1-1.08A8.6 8.6 0 1 0 12 3.25Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 8.3c.25-.55.5-.56.75-.56h.45c.16 0 .36.04.5.38l.7 1.65c.08.2.08.37-.05.56l-.5.63c-.16.18-.25.34-.1.6.15.26.68 1.12 1.48 1.8.99.84 1.82 1.1 2.08 1.22.26.12.42.1.58-.1l.73-.86c.18-.22.38-.26.63-.15l1.48.7c.26.12.43.2.49.33.06.14.06.78-.2 1.5-.26.72-1.5 1.38-2.06 1.42-.56.04-1.1.25-3.7-.83-3.14-1.3-5.13-4.55-5.28-4.76-.15-.2-1.25-1.67-1.25-3.19 0-1.52.8-2.27 1.08-2.58Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function getWhatsAppContactUrl(message?: string) {
  const whatsappNumber = (
    process.env.NEXT_PUBLIC_WHATSAPP_CONTACT || "201055880690"
  ).replace(/\D/g, "");
  if (!/^\d{10,15}$/.test(whatsappNumber)) return null;

  const url = new URL(`https://wa.me/${whatsappNumber}`);
  if (message) url.searchParams.set("text", message);
  return url.toString();
}

export function WhatsAppFloatingButton() {
  const url = getWhatsAppContactUrl();
  if (!url) return null;

  return (
    <a
      className="whatsapp-float"
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label="تواصل معنا عبر واتساب"
      title="تواصل معنا عبر واتساب"
    >
      <WhatsAppIcon />
    </a>
  );
}
