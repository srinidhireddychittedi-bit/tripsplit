const BASE = "http://same-origin.invalid";

/**
 * Returns `target` only if it is a path on this site, otherwise "/".
 * Parses with the URL standard so that tricks such as "//host", "/\host" or
 * embedded tabs cannot redirect elsewhere.
 */
export function safeRedirectPath(target: string | null): string {
  if (!target?.startsWith("/")) return "/";
  const url = new URL(target, BASE);
  const path = url.pathname + url.search + url.hash;
  return url.origin === BASE && !path.startsWith("//") ? path : "/";
}
