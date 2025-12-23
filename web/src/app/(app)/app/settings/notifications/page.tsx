"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { loadPreferences, savePreferences } from "@/lib/storage/preferences";

export default function NotificationsSettingsPage() {
  const [prefs, setPrefs] = useState(() => (typeof window === "undefined" ? loadPreferences() : loadPreferences()));

  const update = (key: "email" | "push", val: boolean) => {
    const next = { ...prefs, notifications: { ...prefs.notifications, [key]: val } };
    setPrefs(next);
  };

  const save = () => savePreferences(prefs);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>Toggle placeholders stored locally.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <Label>Email alerts</Label>
            <p className="text-sm text-muted-foreground">Score finished, matches ready.</p>
          </div>
          <Switch checked={prefs.notifications.email} onCheckedChange={(v) => update("email", v)} />
        </div>
        <div className="flex items-center justify-between">
          <div>
            <Label>Push alerts</Label>
            <p className="text-sm text-muted-foreground">Browser push (placeholder).</p>
          </div>
          <Switch checked={prefs.notifications.push} onCheckedChange={(v) => update("push", v)} />
        </div>
        <Button onClick={save}>Save</Button>
      </CardContent>
    </Card>
  );
}
