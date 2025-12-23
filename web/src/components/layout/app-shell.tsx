"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Lightbulb, PlayCircle, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn, titleCase } from "@/lib/utils";
import { isClerkAuth } from "@/lib/config";
import { useMe } from "@/lib/api/user";
import { Skeleton } from "@/components/ui/skeleton";
import { UserButton } from "@clerk/nextjs";

const navItems = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/ideas", label: "Ideas", icon: Lightbulb },
  { href: "/app/pitch", label: "Pitch Training", icon: PlayCircle },
  { href: "/app/admin/vcs", label: "Admin", icon: ShieldCheck, admin: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: me, isLoading } = useMe();

  const links = navItems.filter((item) => !item.admin || me?.role === "admin");

  return (
    <div className="relative flex min-h-screen bg-gradient-to-br from-background via-white to-secondary/50 text-foreground dark:from-background dark:via-[#0c1220] dark:to-[#0c1220]">
      <div className="noise pointer-events-none absolute inset-0 opacity-40" aria-hidden />
      <aside className="hidden w-72 flex-shrink-0 border-r bg-white/70 px-4 py-6 shadow-lg shadow-primary/10 backdrop-blur-2xl dark:bg-white/5 lg:block">
        <div className="flex w-full flex-col gap-6">
          <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-white/70 px-3 py-2 shadow-sm dark:bg-white/5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">FilterAI</p>
              <p className="text-base font-semibold leading-tight">Founder Console</p>
            </div>
          </div>
          <nav className="space-y-1">
            {links.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || (pathname?.startsWith(item.href) && item.href !== "/app");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                    isActive
                      ? "bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                      : "text-muted-foreground hover:bg-primary/10 hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto space-y-2 rounded-2xl border border-white/60 bg-white/80 p-3 shadow-sm dark:border-white/10 dark:bg-white/5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Session</p>
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary" className="bg-primary/10 text-primary">
                {isClerkAuth ? "Clerk auth" : "Dev auth"}
              </Badge>
              {me?.role && <Badge variant="muted">{titleCase(me.role)}</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">
              Local dev: allow CORS origin http://localhost:3000
            </p>
          </div>
        </div>
      </aside>
      <main className="relative z-10 flex w-full flex-1 flex-col">
        <header className="flex items-center justify-between border-b bg-white/70 px-4 py-3 backdrop-blur-xl dark:bg-white/5">
          <div className="flex flex-col">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">FilterAI</p>
            <h1 className="text-lg font-semibold leading-tight">{resolveTitle(pathname)}</h1>
          </div>
          <div className="flex items-center gap-3">
            {isLoading ? (
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-4 w-24" />
              </div>
            ) : me ? (
              <div className="flex items-center gap-3">
                <div className="hidden text-right text-sm sm:block">
                  <p className="font-medium leading-tight">{me.email || me.id}</p>
                  <p className="text-xs text-muted-foreground">Role: {titleCase(me.role)}</p>
                </div>
                {isClerkAuth ? <UserButton afterSignOutUrl="/sign-in" /> : <Badge variant="secondary">Dev session</Badge>}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Badge variant="destructive">No session</Badge>
                <Button asChild size="sm" variant="outline">
                  <Link href="/sign-in">Sign in</Link>
                </Button>
              </div>
            )}
          </div>
        </header>
        <Separator className="lg:hidden" />
        <div className="flex-1 px-4 pb-8 pt-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}

function resolveTitle(pathname: string) {
  if (pathname.startsWith("/app/ideas")) return "Ideas";
  if (pathname.startsWith("/app/pitch")) return "Pitch Training";
  if (pathname.startsWith("/app/admin")) return "Admin";
  return "Dashboard";
}
