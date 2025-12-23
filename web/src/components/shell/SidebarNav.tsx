import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Lightbulb, Mic2, Building2, Settings, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/ideas", label: "Ideas", icon: Lightbulb },
  { href: "/app/pitch", label: "Pitch Training", icon: Mic2 },
  { href: "/app/admin/vcs", label: "VC Directory", icon: Building2 },
  { href: "/app/activity", label: "Activity", icon: Activity, optional: true },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function SidebarNav({ collapsed }: { collapsed?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-1">
      {links.map((link) => {
        if (link.optional) return null;
        const Icon = link.icon;
        const active =
          pathname === link.href || (pathname?.startsWith(link.href) && link.href !== "/app");
        return (
          <Button
            key={link.href}
            asChild
            variant={active ? "secondary" : "ghost"}
            className={cn(
              "w-full justify-start gap-3",
              collapsed && "px-2 justify-center",
              active && "bg-primary/10 text-primary",
            )}
          >
            <Link href={link.href}>
              <Icon className="h-4 w-4" />
              {!collapsed && link.label}
            </Link>
          </Button>
        );
      })}
    </nav>
  );
}
