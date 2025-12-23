import { FAQAccordion } from "@/components/brand/FAQAccordion";
import { GradientHeading } from "@/components/brand/GradientHeading";
import { Section } from "@/components/brand/Section";

export function FAQ() {
  return (
    <Section id="faq">
      <GradientHeading
        eyebrow="FAQ"
        title="Tez-tez so‘raladigan savollar"
        subtitle="Pitchingizni va g‘oyalaringizni tezroq sinash uchun javoblar."
        align="center"
      />
      <div className="mt-8 mx-auto max-w-3xl">
        <FAQAccordion
          items={[
            {
              question: "Video formatlari va limitlar qanday?",
              answer:
                "Backend `MAX_UPLOAD_MB` 200 MB, `MAX_VIDEO_SECONDS` 420s. MP4, WEBM, MOV (quicktime) ni qabul qiladi.",
            },
            {
              question: "Recorder ishlamasa nima bo‘ladi?",
              answer:
                "Brauzer MediaRecorder qo‘llamasa, avtomatik Upload tab’iga o‘tamiz. Chrome asosiy maqsad brauzer.",
            },
            {
              question: "Auth rejimi?",
              answer:
                "Frontend testlarda `NEXT_PUBLIC_AUTH_MODE=dev`. Clerk rejimida barcha protected routelar sign-in talab qiladi.",
            },
            {
              question: "Pitch natijalari qanchalik aniqlikda?",
              answer:
                "Worker FFmpeg + Whisper + MediaPipe lite mode ishlatadi, deterministic scoring qoida asosida. Gemininig optional coaching faqat metrics JSON bilan.",
            },
          ]}
        />
      </div>
    </Section>
  );
}
