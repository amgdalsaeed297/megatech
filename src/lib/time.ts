import "server-only";

export function getServerTime(): number {
  return Date.now();
}
