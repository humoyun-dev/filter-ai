"use client";

// Clerk auth is optional; guard the hook to keep dev mode working without Clerk.
/* eslint-disable react-hooks/rules-of-hooks */

import { useAuth } from "@clerk/nextjs";
import { isClerkAuth } from "../config";
import type { TokenFetcher } from "./auth";

export function useApiAuth(): { getToken?: TokenFetcher; isLoaded: boolean } {
  if (!isClerkAuth) {
    return { getToken: undefined, isLoaded: true };
  }
  const { getToken, isLoaded } = useAuth();
  return { getToken: getToken as TokenFetcher, isLoaded };
}
