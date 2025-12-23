"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useCreateIdea } from "@/lib/api/ideas";
import { IdeaTeamMemberSchema } from "@/lib/schemas/idea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

const IdeaFormSchema = z.object({
  title: z.string().min(3, "Title is required"),
  stage: z.string().optional(),
  geo: z.string().optional(),
  problem: z.string().min(10, "Describe the problem"),
  solution: z.string().min(10, "Describe the solution"),
  target_users: z.string().optional(),
  market: z.string().optional(),
  monetization: z.string().optional(),
  competitors: z.string().optional(),
  technology: z.string().optional(),
  team: z.array(IdeaTeamMemberSchema).optional(),
});

type IdeaFormValues = z.infer<typeof IdeaFormSchema>;

const defaultValues: IdeaFormValues = {
  title: "",
  stage: "idea",
  geo: "",
  problem: "",
  solution: "",
  target_users: "",
  market: "",
  monetization: "",
  competitors: "",
  technology: "",
  team: [
    {
      name: "",
      role: "",
      experience: "",
    },
  ],
};

export function IdeaForm() {
  const { mutateAsync: createIdea, isPending } = useCreateIdea();
  const form = useForm<IdeaFormValues>({
    resolver: zodResolver(IdeaFormSchema),
    defaultValues,
    mode: "onChange",
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "team" });

  const disableSubmit = isPending;

  async function onSubmit(values: IdeaFormValues) {
    const payload = {
      title: values.title,
      stage: values.stage,
      geo: values.geo,
      problem: values.problem,
      solution: values.solution,
      target_users: values.target_users ?? "",
      market: values.market ?? "",
      monetization: values.monetization ?? "",
      competitors: values.competitors ?? "",
      technology: values.technology ?? "",
      team: values.team?.filter((m) => m.name || m.role || m.experience),
    };

    try {
      await createIdea({
        title: payload.title,
        stage: payload.stage,
        geo: payload.geo,
        payload: {
          problem: payload.problem,
          solution: payload.solution,
          target_users: payload.target_users,
          market: payload.market,
          monetization: payload.monetization,
          competitors: payload.competitors,
          technology: payload.technology,
          team: payload.team ? { members: payload.team } : undefined,
        },
      });
      toast.success("Idea created");
      form.reset(defaultValues);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create idea";
      toast.error(message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New idea</CardTitle>
        <CardDescription>Capture the essentials to score and match with investors.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="AI tutor for STEM students" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="stage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Stage</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Stage" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="idea">Idea</SelectItem>
                          <SelectItem value="mvp">MVP</SelectItem>
                          <SelectItem value="traction">Traction</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="geo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Geo</FormLabel>
                      <FormControl>
                        <Input placeholder="US, EU, etc." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="problem"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Problem</FormLabel>
                    <FormControl>
                      <Textarea placeholder="What pain point are you solving?" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="solution"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Solution</FormLabel>
                    <FormControl>
                      <Textarea placeholder="How does your product solve it?" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="target_users"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Target users</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Who will use or buy it?" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="market"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Market</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Market size, niche, or category" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="monetization"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Monetization</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Pricing model, revenue strategy" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="competitors"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Competitors</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Who else is solving this? How are you different?" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="technology"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Technology</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Stack, AI models, key integrations" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium">Team</h4>
                <p className="text-xs text-muted-foreground">Optional but helps with scoring</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({
                    name: "",
                    role: "",
                    experience: "",
                  })
                }
              >
                Add member
              </Button>
            </div>

            <div className="space-y-3">
              {fields.map((field, index) => (
                <div key={field.id} className="grid gap-3 rounded-lg border p-3 md:grid-cols-3">
                  <FormField
                    control={form.control}
                    name={`team.${index}.name`}
                    render={({ field: teamField }) => (
                      <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Alex Doe" {...teamField} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`team.${index}.role`}
                    render={({ field: teamField }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <FormControl>
                          <Input placeholder="CEO, CTO..." {...teamField} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex items-end gap-2">
                    <FormField
                      control={form.control}
                      name={`team.${index}.experience`}
                      render={({ field: teamField }) => (
                        <FormItem className="w-full">
                          <FormLabel>Experience</FormLabel>
                          <FormControl>
                            <Input placeholder="ex-Google, 5y in fintech" {...teamField} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    {fields.length > 1 && (
                      <Button type="button" variant="ghost" onClick={() => remove(index)}>
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={disableSubmit}>
                {isPending ? "Creating..." : "Create idea"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
