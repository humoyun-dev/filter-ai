import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";
import { useApiAuth } from "./use-api-auth";
import { API_BASE_URL, isClerkAuth } from "../config";
import { UserSchema } from "../schemas/user";
import type { TokenFetcher } from "./auth";

async function fetchMe(getToken?: TokenFetcher) {
  const data = await apiFetch("/me", { getToken });
  return UserSchema.parse(data);
}

export function useMe() {
  const { getToken, isLoaded } = useApiAuth();
  const devUser = { id: "dev-user", role: "user", email: "dev@localhost", created_at: undefined };
  const isLocalApi =
    API_BASE_URL.includes("localhost") || API_BASE_URL.includes("127.0.0.1");
  const shouldFetch = isClerkAuth && isLoaded && !isLocalApi;

  return useQuery({
    queryKey: ["me", isClerkAuth ? "clerk" : "dev"],
    queryFn: async () => {
      if (!shouldFetch) return devUser;
      try {
        return await fetchMe(getToken);
      } catch {
        // Fallback for dev/backends that return incompatible shapes.
        return devUser;
      }
    },
    enabled: shouldFetch,
    initialData: devUser,
    retry: false,
  });
}
