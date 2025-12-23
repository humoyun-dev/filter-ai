"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { isClerkAuth, API_BASE_URL } from "@/lib/config";

export default function SecuritySettingsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Security</CardTitle>
        <CardDescription>Authentication mode and session details.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Auth mode</p>
            <p className="text-sm text-muted-foreground">
              {isClerkAuth ? "Clerk JWT attached to API requests." : "Dev mode, no Authorization header."}
            </p>
          </div>
          <Badge variant={isClerkAuth ? "secondary" : "outline"}>{isClerkAuth ? "Clerk" : "Dev"}</Badge>
        </div>
        <div>
          <p className="text-sm font-medium">API base</p>
          <p className="text-sm text-muted-foreground">{API_BASE_URL}</p>
        </div>
      </CardContent>
    </Card>
  );
}
