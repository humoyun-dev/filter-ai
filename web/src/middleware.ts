import { NextResponse } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

// Middleware kept minimal to avoid redirect loops; actual protection handled in app layout.
export default clerkMiddleware(() => {
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};
