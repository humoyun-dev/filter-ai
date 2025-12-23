"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  LayoutDashboard,
  Lightbulb,
  Mic2,
  Plus,
  Settings,
  User,
} from "lucide-react";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();

  // Handle keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  const runCommand = (command: () => void) => {
    onOpenChange(false);
    command();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Quick Actions">
          <CommandItem
            onSelect={() => runCommand(() => router.push("/app/ideas/new"))}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create New Idea
          </CommandItem>
          <CommandItem
            onSelect={() => runCommand(() => router.push("/app/pitch/new"))}
          >
            <Plus className="mr-2 h-4 w-4" />
            New Pitch Session
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => runCommand(() => router.push("/app"))}>
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Dashboard
          </CommandItem>
          <CommandItem
            onSelect={() => runCommand(() => router.push("/app/ideas"))}
          >
            <Lightbulb className="mr-2 h-4 w-4" />
            Ideas
          </CommandItem>
          <CommandItem
            onSelect={() => runCommand(() => router.push("/app/pitch"))}
          >
            <Mic2 className="mr-2 h-4 w-4" />
            Pitch Training
          </CommandItem>
          <CommandItem
            onSelect={() => runCommand(() => router.push("/app/settings"))}
          >
            <Settings className="mr-2 h-4 w-4" />
            Settings
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Account">
          <CommandItem
            onSelect={() =>
              runCommand(() => router.push("/app/settings/profile"))
            }
          >
            <User className="mr-2 h-4 w-4" />
            Profile
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
