import { z } from "zod";

export const PitchSessionSchema = z.object({
  id: z.string(),
  title: z.string().nullable().optional(),
  storage_key: z.string(),
  content_type: z.string().nullable().optional(),
  duration_sec: z.number().nullable().optional(),
  status: z.string(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const PitchMetricsSchema = z.object({
  duration_sec: z.number().optional(),
  word_count: z.number().optional(),
  words_per_minute: z.number().nullable().optional(),
  filler_ratio: z.number().nullable().optional(),
  long_pauses: z.number().nullable().optional(),
  movement_score_raw: z.number().optional(),
  frozen_ratio: z.number().optional(),
  excessive_movement_ratio: z.number().optional(),
  posture_stability: z.number().optional(),
  camera_facing_ratio: z.number().optional(),
  transcript_text: z.string().nullable().optional(),
  transcript_language: z.string().nullable().optional(),
  transcript_confidence: z.number().nullable().optional(),
  transcript_status: z.string().nullable().optional(),
});

export const PitchScoresSchema = z.object({
  pace_score: z.number().optional(),
  clarity_score: z.number().optional(),
  gesture_score: z.number().optional(),
  posture_score: z.number().optional(),
  eye_contact_score: z.number().optional(),
  presence_score: z.number().optional(),
  overall_pitch_score: z.number().nullable().optional(),
  overall_confidence: z.number().nullable().optional(),
});

export const PitchHighlightSchema = z.object({
  t_start: z.number(),
  t_end: z.number(),
  type: z.string(),
  note: z.string().optional(),
});

export const PitchResultSchema = z.object({
  status: z.string(),
  metrics: PitchMetricsSchema.optional(),
  scores: PitchScoresSchema.optional(),
  highlights: z.array(PitchHighlightSchema).optional().default([]),
  tips: z.array(z.string()).optional().default([]),
  warnings: z
    .array(z.object({ code: z.string(), message: z.string().nullable().optional() }))
    .optional()
    .default([]),
  transcript: z
    .object({
      text: z.string(),
      language: z.string().nullable().optional(),
      confidence: z.number().nullable().optional(),
      speech_duration_sec: z.number().nullable().optional(),
      vad_removed_sec: z.number().nullable().optional(),
      status: z.string().nullable().optional(),
    })
    .optional(),
  volume: z
    .object({
      mean_volume_db: z.number().nullable().optional(),
      max_volume_db: z.number().nullable().optional(),
      duration_sec: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
  error_code: z.string().optional().nullable(),
  error_message: z.string().optional().nullable(),
});

export type PitchSession = z.infer<typeof PitchSessionSchema>;
export type PitchMetrics = z.infer<typeof PitchMetricsSchema>;
export type PitchScores = z.infer<typeof PitchScoresSchema>;
export type PitchHighlight = z.infer<typeof PitchHighlightSchema>;
export type PitchResult = z.infer<typeof PitchResultSchema>;
