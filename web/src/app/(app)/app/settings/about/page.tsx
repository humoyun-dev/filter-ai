"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AboutSettingsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>About FilterAI</CardTitle>
        <CardDescription>Version and helpful links.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm">Version: 0.1.0 dashboard edition</p>
        <p className="text-sm text-muted-foreground">Docs: see README and backend specs in /server/docs.</p>
      </CardContent>
    </Card>
  );
}
