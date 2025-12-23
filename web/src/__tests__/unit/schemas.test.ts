import { describe, expect, it } from "vitest";
import { IdeaScoreSchema } from "@/lib/schemas/idea";
import { PitchResultSchema } from "@/lib/schemas/pitch";

describe("schemas", () => {
  it("validates idea score schema", () => {
    const parsed = IdeaScoreSchema.parse({
      overall: 7.5,
      model_version: "gemini-2.5-flash@v1",
      sector_label: "Fintech",
      dimensions: {
        market: { score: 8, reasons: ["Big TAM"], risks: ["Competition"], next_steps: ["Pilot"] },
      },
      questions_to_validate: ["Will people pay?"],
      vc_search_hints: ["seed", "fintech"],
    });
    expect(parsed.overall).toBe(7.5);
  });

  it("validates pitch result schema", () => {
    const parsed = PitchResultSchema.parse({
      status: "done",
      metrics: {
        duration_sec: 120,
        words_per_minute: 150,
        filler_ratio: 0.02,
        long_pauses: 1,
      },
      scores: {
        overall_pitch_score: 7,
        pace_score: 8,
      },
      highlights: [{ t_start: 1, t_end: 3, type: "pace_too_fast", note: "slow down" }],
      tips: ["Keep pace steady"],
    });
    expect(parsed.status).toBe("done");
    expect(parsed.tips?.length).toBe(1);
  });
});
