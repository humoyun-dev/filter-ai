import Link from "next/link";
import { Github, Linkedin, Twitter } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";

export function Footer() {
  return (
    <footer className="mt-12 border-t border-border/60 py-10">
      <div className="container mx-auto flex flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between">
        <BrandLogo />
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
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
        </div>
        <div className="flex items-center gap-3 text-muted-foreground">
          <Link href="https://github.com" className="hover:text-foreground" aria-label="GitHub">
            <Github className="h-5 w-5" />
          </Link>
          <Link href="https://twitter.com" className="hover:text-foreground" aria-label="Twitter">
            <Twitter className="h-5 w-5" />
          </Link>
          <Link href="https://linkedin.com" className="hover:text-foreground" aria-label="LinkedIn">
            <Linkedin className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
