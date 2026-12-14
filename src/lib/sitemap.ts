/** sitemap.xml and canonical URLs. The site's public address comes from VITE_SITE_URL
 * (set at build time, e.g. https://lexarta.co); without it the sitemap uses the
 * address the request came in on and pages get no canonical tag. */

export const SITE_URL = (
  (import.meta.env["VITE_SITE_URL"] as string | undefined) ?? ""
)
  .trim()
  .replace(/\/+$/, "");

/** The server answers /about/ with a redirect to /about, so canonical URLs have no trailing slash. */
export function canonicalPath(path: string): string {
  const p = path.split(/[?#]/)[0] || "/";
  return p === "/" ? "/" : p.replace(/\/+$/, "");
}

export function canonicalUrl(path: string): string | null {
  return SITE_URL ? SITE_URL + canonicalPath(path) : null;
}

const xmlEscape = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function buildSitemap(origin: string, paths: string[]): string {
  const base = origin.replace(/\/+$/, "");
  const urls = [...new Set(paths.map(canonicalPath))]
    .sort()
    .map((p) => `  <url><loc>${xmlEscape(base + p)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Public address for a request: VITE_SITE_URL, else the host and scheme the request used. */
export function requestOrigin(request: Request): string {
  if (SITE_URL) return SITE_URL;
  const url = new URL(request.url);
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    url.protocol.replace(":", "");
  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    url.host;
  return `${proto}://${host}`;
}
