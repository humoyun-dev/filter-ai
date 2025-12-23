import { z } from "zod";

export const VCFirmSchema = z.object({
  id: z.string(),
  name: z.string(),
  thesis: z.string().nullable().optional(),
  sectors: z.array(z.string()).optional().default([]),
  stages: z.array(z.string()).optional().default([]),
  geos: z.array(z.string()).optional().default([]),
  ticket_min: z.number().nullable().optional(),
  ticket_max: z.number().nullable().optional(),
  url: z.string().nullable().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const MatchSchema = z.object({
  id: z.string().optional(),
  idea_id: z.string().optional(),
  vc_id: z.string().optional(),
  vc: VCFirmSchema.pick({ id: true, name: true }).optional(),
  match_score: z.number(),
  reasons: z.array(z.string()).optional().default([]),
  created_at: z.string().optional(),
});

export type VCFirm = z.infer<typeof VCFirmSchema>;
export type Match = z.infer<typeof MatchSchema>;
