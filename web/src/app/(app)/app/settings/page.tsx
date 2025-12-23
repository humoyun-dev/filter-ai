"use client";

import Link from "next/link";
import {
  User,
  Shield,
  SlidersHorizontal,
  Bell,
  CreditCard,
  Plug,
  ChevronRight,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { HealthBadge } from "@/components/status/HealthBadge";

const settingsCards = [
  {
    href: "/app/settings/profile",
    icon: User,
    title: "Profile",
    description: "Manage your account details and personal information",
  },
  {
    href: "/app/settings/security",
    icon: Shield,
    title: "Security",
    description: "Password, two-factor authentication, and sessions",
  },
  {
    href: "/app/settings/preferences",
    icon: SlidersHorizontal,
    title: "Preferences",
    description: "Theme, language, and display settings",
  },
  {
    href: "/app/settings/notifications",
    icon: Bell,
    title: "Notifications",
    description: "Email and push notification preferences",
  },
  {
    href: "/app/settings/billing",
    icon: CreditCard,
    title: "Billing",
    description: "Subscription, payment methods, and invoices",
  },
  {
    href: "/app/settings/integrations",
    icon: Plug,
    title: "Integrations",
    description: "Connect third-party services and APIs",
  },
];

export default function SettingsOverviewPage() {
  return (
    <div className="space-y-6">
      {/* Quick Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">System Status</CardTitle>
          <CardDescription>Current backend connectivity</CardDescription>
        </CardHeader>
        <CardContent>
          <HealthBadge />
        </CardContent>
      </Card>

      {/* Settings Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {settingsCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.href} href={card.href}>
              <Card className="h-full transition-colors hover:bg-muted/50">
                <CardContent className="flex items-start gap-4 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Icon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium">{card.title}</h3>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                      {card.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
