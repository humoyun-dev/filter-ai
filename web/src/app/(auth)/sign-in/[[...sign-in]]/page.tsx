import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { AUTH_MODE } from "@/lib/config";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SignInPage() {
  if (AUTH_MODE !== "clerk") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>Dev auth mode active</CardTitle>
            <CardDescription>
              Authentication is disabled because <code className="rounded bg-muted px-1 py-0.5">NEXT_PUBLIC_AUTH_MODE</code>{" "}
              is set to <strong>dev</strong>. You can jump straight into the app.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button asChild className="w-full">
              <Link href="/app">Go to app</Link>
            </Button>
            <p className="text-sm text-muted-foreground">
              Switch <code className="rounded bg-muted px-1 py-0.5">NEXT_PUBLIC_AUTH_MODE</code> to{" "}
              <code className="rounded bg-muted px-1 py-0.5">clerk</code> and provide Clerk keys to enable sign-in.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <SignIn
        appearance={{ variables: { colorPrimary: "#0284c7" } }}
        signUpUrl="/sign-up"
        afterSignInUrl="/app"
        redirectUrl="/app"
      />
    </div>
  );
}
