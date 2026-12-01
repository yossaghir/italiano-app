const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

/**
 * Prefixes a root-relative static asset path with NEXT_PUBLIC_BASE_PATH
 * so assets resolve both at localhost:3000 and https://<user>.github.io/<repo>/.
 */
export function withBasePath(assetPath: string): string {
  if (!assetPath) return BASE_PATH || "/";
  if (/^(https?:|data:|blob:)/i.test(assetPath)) return assetPath;
  const normalized = assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
  if (!BASE_PATH) return normalized;
  if (normalized === BASE_PATH || normalized.startsWith(`${BASE_PATH}/`)) {
    return normalized;
  }
  return `${BASE_PATH}${normalized}`;
}
