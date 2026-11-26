const youtubeHosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);
const vimeoHosts = new Set([
  "vimeo.com",
  "www.vimeo.com",
  "player.vimeo.com",
]);

export function getVideoEmbedUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;

    if (youtubeHosts.has(url.hostname)) {
      const pathParts = url.pathname.split("/").filter(Boolean);
      const id = url.hostname === "youtu.be"
        ? pathParts[0]
        : url.pathname === "/watch"
          ? url.searchParams.get("v")
          : ["embed", "shorts", "live"].includes(pathParts[0] ?? "")
            ? pathParts[1]
            : null;
      return id && /^[\w-]{11}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`
        : null;
    }

    if (url.hostname === "drive.google.com") {
      const pathMatch = url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)/);
      const id = pathMatch?.[1] ??
        (url.pathname === "/open" ? url.searchParams.get("id") : null);
      return id && /^[A-Za-z0-9_-]{10,200}$/.test(id)
        ? `https://drive.google.com/file/d/${id}/preview`
        : null;
    }

    if (vimeoHosts.has(url.hostname)) {
      const id = url.pathname.split("/").filter(Boolean).find((part) => /^\d+$/.test(part));
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }

  return null;
}
