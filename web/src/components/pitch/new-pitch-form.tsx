"use client";

import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useCreatePitchSession, useStartPitchAnalysis, useUploadPitch } from "@/lib/api/pitch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

const PitchFormSchema = z.object({
  title: z.string().min(2, "Title is required"),
  file: z
    .instanceof(File, { message: "Upload a video file" })
    .refine((file) => file.size > 0, "Upload a video file"),
});

type PitchFormValues = z.infer<typeof PitchFormSchema>;

type NewPitchFormProps = {
  onFlow?: (values: PitchFormValues) => Promise<void>;
  isProcessing?: boolean;
  ctaLabel?: string;
  subtitle?: string;
  hint?: React.ReactNode;
};

export function NewPitchForm({
  onFlow,
  isProcessing,
  ctaLabel = "Upload & analyze",
  subtitle,
  hint,
}: NewPitchFormProps) {
  const router = useRouter();
  const { mutateAsync: createSession, isPending: creating } = useCreatePitchSession();
  const { mutateAsync: uploadPitch, isPending: uploading } = useUploadPitch();
  const { mutateAsync: startAnalysis, isPending: starting } = useStartPitchAnalysis();
  const form = useForm<PitchFormValues>({
    resolver: zodResolver(PitchFormSchema),
    defaultValues: {
      title: "Pitch session",
    },
  });

  const isBusy = isProcessing || creating || uploading || starting;

  async function onSubmit(values: PitchFormValues) {
    if (onFlow) {
      await onFlow(values);
      return;
    }
    try {
      const contentType = values.file.type || "video/mp4";
      const session = await createSession({ title: values.title, content_type: contentType });
      await uploadPitch({ sessionId: session.id, file: values.file });
      await startAnalysis({ sessionId: session.id });
      toast.success("Pitch analysis started", { description: "Worker will process this video shortly." });
      router.push(`/app/pitch/${session.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to start pitch analysis";
      toast.error(message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New pitch</CardTitle>
        <CardDescription>
          {subtitle || "Upload a video, then we will extract metrics and coach you."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Investor update run-through" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="file"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pitch video</FormLabel>
                  <FormControl>
                    <Input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) {
                          field.onChange(file);
                        }
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {hint ? <div className="text-sm text-muted-foreground">{hint}</div> : null}

            <div className="flex justify-end">
              <Button type="submit" disabled={isBusy}>
                {isBusy ? "Processing..." : ctaLabel}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
