import type { Metadata } from "next";
import { Hero } from "@/components/marketing/Hero";
import { FeatureGrid } from "@/components/marketing/FeatureGrid";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { DemoPreview } from "@/components/marketing/DemoPreview";
import { Testimonials } from "@/components/marketing/Testimonials";
import { Pricing } from "@/components/marketing/Pricing";
import { FAQ } from "@/components/marketing/FAQ";
import { CTA } from "@/components/marketing/CTA";
import { Footer } from "@/components/marketing/Footer";
import { Navbar } from "@/components/marketing/Navbar";

export const metadata: Metadata = {
  title: "FilterAI | Pitchingizni AI bilan kuchaytiring",
  description: "Idea scoring, VC matching va pitch training (upload yoki record) bitta AI yordamchida.",
  openGraph: {
    title: "FilterAI | Pitchingizni AI bilan kuchaytiring",
    description: "Idea scoring + pitch training + VC matching. Upload yoki recording, real metrikalar va tips.",
    url: "https://filterai.local",
    siteName: "FilterAI",
  },
};

export default function Home() {
  return (
    <div className="relative min-h-screen">
      <div className="noise pointer-events-none fixed inset-0 opacity-40" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6">
        <Navbar />
        <main className="mt-10 space-y-20">
          <Hero />
          <FeatureGrid />
          <HowItWorks />
          <DemoPreview />
          <Testimonials />
          <Pricing />
          <FAQ />
          <CTA />
        </main>
        <Footer />
      </div>
    </div>
  );
}
