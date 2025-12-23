"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function BillingSettingsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing</CardTitle>
        <CardDescription>Pricing is coming soon.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Beta access is free. Growth plan with real LLM calls and team seats will be announced later.
        </p>
        <Button variant="outline">Join waitlist</Button>
      </CardContent>
    </Card>
  );
}
