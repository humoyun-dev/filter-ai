"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  User,
  Shield,
  SlidersHorizontal,
  Bell,
  CreditCard,
  Plug,
  Info,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/app/settings", label: "Overview", icon: Settings },
  { href: "/app/settings/profile", label: "Profile", icon: User },
  { href: "/app/settings/security", label: "Security", icon: Shield },
  {
    href: "/app/settings/preferences",
    label: "Preferences",
    icon: SlidersHorizontal,
  },
  { href: "/app/settings/notifications", label: "Notifications", icon: Bell },
  { href: "/app/settings/billing", label: "Billing", icon: CreditCard },
  { href: "/app/settings/integrations", label: "Integrations", icon: Plug },
  { href: "/app/settings/about", label: "About", icon: Info },
];

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account, preferences, and integrations
        </p>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        {/* Sidebar Navigation */}
        <nav className="lg:w-56 shrink-0">
          <div className="flex flex-row gap-1 overflow-x-auto pb-2 lg:flex-col lg:gap-1 lg:pb-0">
            {navItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/app/settings" &&
                  pathname.startsWith(item.href));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors whitespace-nowrap",
                    isActive
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Content */}
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}
