"use client";

import { useState } from "react";
import { User, Mail, AtSign, Save } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useMe } from "@/lib/api/user";
import { toast } from "sonner";

const DISPLAY_NAME_KEY = "filterai-display-name";

export default function ProfileSettingsPage() {
  const { data: me } = useMe();
  const [displayName, setDisplayName] = useState(
    typeof window === "undefined"
      ? ""
      : localStorage.getItem(DISPLAY_NAME_KEY) || ""
  );

  const save = () => {
    localStorage.setItem(DISPLAY_NAME_KEY, displayName);
    toast.success("Display name saved");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Profile</h2>
        <p className="text-sm text-muted-foreground">
          Manage your personal information and account details
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account Information</CardTitle>
          <CardDescription>
            Your account details from the authentication provider
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <AtSign className="h-4 w-4 text-muted-foreground" />
              User ID
            </Label>
            <Input value={me?.id || "dev-user"} readOnly className="bg-muted" />
          </div>
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              Email
            </Label>
            <Input
              value={me?.email || "dev@localhost"}
              readOnly
              className="bg-muted"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Display Settings</CardTitle>
          <CardDescription>
            Customize how your name appears in the app
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label className="flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              Display Name
            </Label>
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your display name"
            />
            <p className="text-xs text-muted-foreground">
              This name is stored locally and will be used across the app
            </p>
          </div>
          <Button onClick={save}>
            <Save className="mr-2 h-4 w-4" />
            Save Changes
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
