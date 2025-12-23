const PUBLIC_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

// Use internal service name for server-side requests inside docker-compose
const INTERNAL_API_BASE =
  typeof window === "undefined"
    ? process.env.API_BASE_URL_INTERNAL ?? undefined
    : undefined;

export const API_BASE_URL = INTERNAL_API_BASE ?? PUBLIC_API_BASE;

export const AUTH_MODE = process.env.NEXT_PUBLIC_AUTH_MODE ?? "dev";

export const isClerkAuth = AUTH_MODE === "clerk";

export const DEFAULT_PAGE_SIZE = 20;
