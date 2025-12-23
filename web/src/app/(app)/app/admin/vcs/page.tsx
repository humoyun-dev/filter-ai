"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useCreateVC, useDeleteVC, useUpdateVC, useVCs } from "@/lib/api/vcs";
import { useMe } from "@/lib/api/user";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/utils";

const VCFormSchema = z.object({
  name: z.string().min(2, "Name is required"),
  thesis: z.string().optional(),
  sectors: z.string().optional(),
  stages: z.string().optional(),
  geos: z.string().optional(),
  ticket_min: z.string().optional(),
  ticket_max: z.string().optional(),
  url: z.string().url().optional().or(z.literal("")),
});

type VCFormValues = z.infer<typeof VCFormSchema>;

export default function AdminVCPage() {
  const { data: me, isLoading: meLoading } = useMe();
  const { data: vcs, isLoading, isError } = useVCs();
  const { mutateAsync: createVC, isPending: creating } = useCreateVC();
  const { mutateAsync: deleteVC, isPending: deleting } = useDeleteVC();
  const { mutateAsync: updateVC, isPending: updating } = useUpdateVC();
  const form = useForm<VCFormValues>({
    resolver: zodResolver(VCFormSchema),
    defaultValues: {
      name: "",
      thesis: "",
      sectors: "",
      stages: "",
      geos: "",
      ticket_min: "",
      ticket_max: "",
      url: "",
    },
  });

  const isAdmin = me?.role === "admin";

  if (meLoading) {
    return <Skeleton className="h-40 rounded-lg" />;
  }

  if (!isAdmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Forbidden</CardTitle>
          <CardDescription>This area is only available to admin users.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Badge variant="destructive">403</Badge>
        </CardFooter>
      </Card>
    );
  }

  async function onSubmit(values: VCFormValues) {
    try {
      await createVC({
        name: values.name,
        thesis: values.thesis,
        sectors: splitList(values.sectors),
        stages: splitList(values.stages),
        geos: splitList(values.geos),
        ticket_min: values.ticket_min ? Number(values.ticket_min) : undefined,
        ticket_max: values.ticket_max ? Number(values.ticket_max) : undefined,
        url: values.url,
      });
      toast.success("VC created");
      form.reset();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create VC";
      toast.error(message);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteVC(id);
      toast.success("VC deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete VC");
    }
  }

  async function handleEdit(id: string, currentThesis?: string | null) {
    const thesis = window.prompt("Update thesis", currentThesis ?? "") ?? undefined;
    if (thesis === undefined) return;
    try {
      await updateVC({ id, input: { thesis } });
      toast.success("VC updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update VC");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase text-muted-foreground">Admin</p>
        <h1 className="text-2xl font-semibold leading-tight">VC Directory</h1>
        <p className="text-muted-foreground">Manage VC firms via /admin/vcs endpoints.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create VC</CardTitle>
          <CardDescription>Fields map directly to the backend schema.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Fund A" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="thesis"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Thesis</FormLabel>
                    <FormControl>
                      <Input placeholder="Sector/stage focus" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="sectors"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sectors (comma separated)</FormLabel>
                    <FormControl>
                      <Input placeholder="Fintech, AI" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="stages"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stages</FormLabel>
                    <FormControl>
                      <Input placeholder="Seed, Series A" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="geos"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Geos</FormLabel>
                    <FormControl>
                      <Input placeholder="US, EU" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Website</FormLabel>
                    <FormControl>
                      <Input placeholder="https://fund.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="ticket_min"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ticket min</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="25000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="ticket_max"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ticket max</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="200000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="md:col-span-2 flex justify-end">
                <Button type="submit" disabled={creating}>
                  {creating ? "Saving..." : "Add VC"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Existing firms</CardTitle>
          <CardDescription>CRUD via admin endpoints.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && <Skeleton className="h-28 rounded-lg" />}
          {isError && (
            <div className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Failed to load firms.</div>
          )}
          {vcs?.length ? (
            <div className="divide-y rounded-lg border">
              {vcs.map((vc) => (
                <div key={vc.id} className="grid gap-2 px-4 py-3 md:grid-cols-5 md:items-center">
                  <div className="md:col-span-2">
                    <p className="font-medium">{vc.name}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2">{vc.thesis || "No thesis"}</p>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {vc.sectors?.length ? vc.sectors.join(", ") : "—"}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {vc.ticket_min || vc.ticket_max
                      ? `${formatNumber(vc.ticket_min)} - ${formatNumber(vc.ticket_max)}`
                      : "—"}
                  </div>
                  <div className="flex items-center gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(vc.id, vc.thesis)}
                      disabled={updating}
                    >
                      Edit
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleDelete(vc.id)} disabled={deleting}>
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            !isLoading && <p className="text-sm text-muted-foreground">No firms yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function splitList(value?: string | null) {
  return value
    ? value
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean)
    : [];
}
