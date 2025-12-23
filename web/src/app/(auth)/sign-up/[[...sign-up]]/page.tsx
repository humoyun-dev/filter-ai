import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { AUTH_MODE } from "@/lib/config";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SignUpPage() {
  if (AUTH_MODE !== "clerk") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>Dev auth mode active</CardTitle>
            <CardDescription>
              Sign-up is skipped because <code className="rounded bg-muted px-1 py-0.5">NEXT_PUBLIC_AUTH_MODE</code> is{" "}
              <strong>dev</strong>. Jump to the app or switch to Clerk mode.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button asChild className="w-full">
              <Link href="/app">Go to app</Link>
            </Button>
            <p className="text-sm text-muted-foreground">
              Set <code className="rounded bg-muted px-1 py-0.5">NEXT_PUBLIC_AUTH_MODE=clerk</code> and Clerk keys to enable
              hosted auth.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <SignUp
        appearance={{ variables: { colorPrimary: "#0284c7" } }}
        signInUrl="/sign-in"
        afterSignUpUrl="/app"
        redirectUrl="/app"
      />
    </div>
  );
}
