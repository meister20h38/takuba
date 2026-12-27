/**
 * Resolves a public static asset path against Vite's `import.meta.env.BASE_URL`
 * so assets work both locally (`/`) and on GitHub Pages subpaths (`/<repo>/`).
 */
export function assetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const normalizedPath = relativePath.replace(/^\/+/, "");
  return `${normalizedBase}${normalizedPath}`;
}
