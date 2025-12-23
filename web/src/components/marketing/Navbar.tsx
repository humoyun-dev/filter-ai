"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";

export function Navbar() {
  return (
    <motion.header
      className="flex items-center justify-between gap-6 rounded-full border border-border/70 bg-white/80 px-4 py-3 shadow-sm backdrop-blur-xl dark:bg-white/5"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <BrandLogo showWordmark />
      <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground sm:flex">
        <Link href="#features" className="hover:text-foreground">
          Features
        </Link>
        <Link href="#how-it-works" className="hover:text-foreground">
          How it works
        </Link>
        <Link href="#pricing" className="hover:text-foreground">
          Pricing
        </Link>
        <Link href="#faq" className="hover:text-foreground">
          FAQ
        </Link>
      </nav>
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/sign-in">Sign in</Link>
        </Button>
        <Button asChild size="sm" className="shadow-lg shadow-primary/20">
          <Link href="/app/pitch/new">Get started</Link>
        </Button>
      </div>
    </motion.header>
  );
}
