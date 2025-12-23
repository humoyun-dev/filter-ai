import { AUTH_MODE, isClerkAuth } from "../config";

export type TokenFetcher = () => Promise<string | null>;

export async function getAuthHeaders(getToken?: TokenFetcher) {
  if (!isClerkAuth) return {};
  if (!getToken) return {};
  const token = await getToken();
  if (!token) return {};
  return {
    Authorization: `Bearer ${token}`,
  };
}

export function authMode() {
  return AUTH_MODE;
}
