export function joinApiUrl(base: string, path: string) {
  if (!path) return base.replace(/\/+$/, "");
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path.replace(/([^:]\/)\/+/g, "$1");
  }
  try {
    const normalized = path.replace(/^\/\//, "/");
    return new URL(normalized, base).toString().replace(/([^:]\/)\/+/g, "$1");
  } catch {
    const cleanBase = base.replace(/\/+$/, "");
    const cleanPath = path.replace(/^\/+/, "");
    return `${cleanBase}/${cleanPath}`;
  }
}
