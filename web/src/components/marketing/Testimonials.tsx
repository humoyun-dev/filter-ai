import { TestimonialCard } from "@/components/brand/TestimonialCard";
import { GradientHeading } from "@/components/brand/GradientHeading";
import { Section } from "@/components/brand/Section";

export function Testimonials() {
  const items = [
    {
      quote: "“Pitch training meni Demo Day ga tayyorladi — filler so‘zlar 40% kamaydi, investorlar savollariga tiniq javob berdim.”",
      name: "Madina K.",
      title: "CEO, EdTech startap",
      company: "Tashkent",
    },
    {
      quote: "“Idea scoringdan keyin VC matching xulosalari aniq bo‘ldi. Sector + stage kombinatsiyasi mos VClarni topdi.”",
      name: "Kamol E.",
      title: "Founder, Health AI",
      company: "London/Tashkent",
    },
    {
      quote: "“Recorder → upload → start analysis 2 daqiqada. Highlights va tips amalda qo‘l keldi.”",
      name: "Otabek R.",
      title: "Product Lead",
      company: "Remote",
    },
  ];
  return (
    <Section>
      <GradientHeading
        eyebrow="Fikrlar"
        title="Founderlar nima deyapti?"
        subtitle="Uzbek + global jamoalar uchun tayyorlangan signal-driven coaching."
        align="center"
      />
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {items.map((item) => (
          <TestimonialCard key={item.name} {...item} />
        ))}
      </div>
    </Section>
  );
}
