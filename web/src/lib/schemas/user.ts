import { z } from "zod";

export const UserSchema = z.object({
  id: z.string(),
  clerk_user_id: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  role: z.string().default("user"),
  created_at: z
    .preprocess(
      (val) => {
        if (val instanceof Date) return val.toISOString();
        return val;
      },
      z.string(),
    )
    .optional()
    .nullable(),
});

export type User = z.infer<typeof UserSchema>;
