"use client";

import { useState } from "react";
import { Sun, Globe, Layout, Save } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  getDefaultPreferences,
  loadPreferences,
  savePreferences,
} from "@/lib/storage/preferences";
import { toast } from "sonner";

export default function PreferencesSettingsPage() {
  const [prefs, setPrefs] = useState(() =>
    typeof window === "undefined" ? getDefaultPreferences() : loadPreferences()
  );

  const updatePref = <K extends keyof typeof prefs>(
    key: K,
    value: (typeof prefs)[K]
  ) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  };

  const save = () => {
    savePreferences(prefs);
    toast.success("Preferences saved");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Preferences</h2>
        <p className="text-sm text-muted-foreground">
          Customize your app experience with theme, language, and notification
          settings
        </p>
      </div>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
          <CardDescription>
            Customize the look and feel of the application
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-muted-foreground" />
              Theme
            </Label>
            <Select
              value={prefs.theme}
              onValueChange={(v) =>
                updatePref("theme", v as typeof prefs.theme)
              }
            >
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Select theme" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <Layout className="h-4 w-4 text-muted-foreground" />
              Dashboard Density
            </Label>
            <Select
              value={prefs.density}
              onValueChange={(v) =>
                updatePref("density", v as typeof prefs.density)
              }
            >
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Select density" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="comfortable">Comfortable</SelectItem>
                <SelectItem value="compact">Compact</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Localization */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Localization</CardTitle>
          <CardDescription>Language and regional preferences</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              Language
            </Label>
            <Select
              value={prefs.language}
              onValueChange={(v) =>
                updatePref("language", v as typeof prefs.language)
              }
            >
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="uz">Uzbek</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notifications</CardTitle>
          <CardDescription>
            Manage how you receive updates and alerts
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div>
              <Label>Email Notifications</Label>
              <p className="text-sm text-muted-foreground">
                Receive updates via email
              </p>
            </div>
            <Switch
              checked={prefs.notifications.email}
              onCheckedChange={(v) =>
                updatePref("notifications", {
                  ...prefs.notifications,
                  email: v,
                })
              }
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div>
              <Label>Push Notifications</Label>
              <p className="text-sm text-muted-foreground">
                Receive browser push notifications
              </p>
            </div>
            <Switch
              checked={prefs.notifications.push}
              onCheckedChange={(v) =>
                updatePref("notifications", { ...prefs.notifications, push: v })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={save}>
          <Save className="mr-2 h-4 w-4" />
          Save Preferences
        </Button>
      </div>
    </div>
  );
}
