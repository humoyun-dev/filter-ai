import { z } from "zod";
import { MatchSchema } from "./vc";

export const IdeaTeamMemberSchema = z.object({
  name: z.string(),
  role: z.string().optional(),
  experience: z.string().optional(),
});

export const IdeaPayloadSchema = z.object({
  problem: z.string(),
  solution: z.string(),
  target_users: z.string().optional().default(""),
  market: z.string().optional().default(""),
  monetization: z.string().optional().default(""),
  competitors: z.string().optional().default(""),
  technology: z.string().optional().default(""),
  team: z
    .object({
      members: z.array(IdeaTeamMemberSchema).optional().default([]),
    })
    .optional(),
});

export const EmptyIdeaPayload: z.infer<typeof IdeaPayloadSchema> = {
  problem: "",
  solution: "",
  target_users: "",
  market: "",
  monetization: "",
  competitors: "",
  technology: "",
  team: { members: [] },
};

export const IdeaSchema = z.object({
  id: z.string(),
  title: z.string(),
  payload: IdeaPayloadSchema.catch(() => EmptyIdeaPayload).default(EmptyIdeaPayload),
  stage: z.string().nullable().optional(),
  geo: z.string().nullable().optional(),
  sector_label: z.string().nullable().optional(),
  status: z.string(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const IdeaScoreDimensionSchema = z.object({
  score: z.number(),
  reasons: z.array(z.string()).optional().default([]),
  risks: z.array(z.string()).optional().default([]),
  next_steps: z.array(z.string()).optional().default([]),
});

export const IdeaScoreSchema = z.object({
  overall: z.number().optional(),
  overall_score: z.number().optional(),
  model_version: z.string().nullable().optional(),
  sector_label: z.string().nullable().optional(),
  dimensions: z
    .object({
      market: IdeaScoreDimensionSchema.optional(),
      innovation: IdeaScoreDimensionSchema.optional(),
      problem: IdeaScoreDimensionSchema.optional(),
      team: IdeaScoreDimensionSchema.optional(),
      investment: IdeaScoreDimensionSchema.optional(),
    })
    .optional(),
  questions_to_validate: z.array(z.string()).optional().default([]),
  vc_search_hints: z.array(z.string()).optional().default([]),
});

export const IdeaDetailSchema = z.object({
  idea: IdeaSchema,
  latest_score: IdeaScoreSchema.nullable().optional(),
  matches: z.array(MatchSchema).optional(),
});

export const IdeaScoreStatusSchema = z.object({
  status: z.string(),
  job_id: z.string().optional(),
  latest_score: IdeaScoreSchema.optional().nullable(),
});

export const IdeaListResponseSchema = z.object({
  items: z.array(IdeaSchema),
  limit: z.number().optional(),
  offset: z.number().optional(),
  total: z.number().optional(),
});

export type Idea = z.infer<typeof IdeaSchema>;
export type IdeaPayload = z.infer<typeof IdeaPayloadSchema>;
export type IdeaScore = z.infer<typeof IdeaScoreSchema>;
export type IdeaScoreStatus = z.infer<typeof IdeaScoreStatusSchema>;
