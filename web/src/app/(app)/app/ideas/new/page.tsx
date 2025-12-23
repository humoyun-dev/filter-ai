"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useCreateIdea } from "@/lib/api/ideas";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";

const stages = [
  { value: "idea", label: "Idea" },
  { value: "mvp", label: "MVP" },
  { value: "seed", label: "Seed" },
  { value: "series_a", label: "Series A" },
  { value: "growth", label: "Growth" },
];

const geoOptions = [
  { value: "global", label: "Global" },
  { value: "us", label: "United States" },
  { value: "eu", label: "Europe" },
  { value: "asia", label: "Asia" },
  { value: "latam", label: "Latin America" },
];

export default function NewIdeaPage() {
  const router = useRouter();
  const { mutateAsync: createIdea, isPending } = useCreateIdea();

  const [title, setTitle] = useState("");
  const [stage, setStage] = useState("");
  const [geo, setGeo] = useState("");
  const [problem, setProblem] = useState("");
  const [solution, setSolution] = useState("");
  const [targetUsers, setTargetUsers] = useState("");
  const [market, setMarket] = useState("");
  const [monetization, setMonetization] = useState("");
  const [competitors, setCompetitors] = useState("");
  const [technology, setTechnology] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !problem.trim() || !solution.trim()) {
      toast.error("Please fill in required fields");
      return;
    }

    try {
      const idea = await createIdea({
        title: title.trim(),
        stage: stage || undefined,
        geo: geo || undefined,
        payload: {
          problem: problem.trim(),
          solution: solution.trim(),
          target_users: targetUsers.trim(),
          market: market.trim(),
          monetization: monetization.trim(),
          competitors: competitors.trim(),
          technology: technology.trim(),
        },
      });
      toast.success("Idea created successfully");
      router.push(`/app/ideas/${idea.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create idea"
      );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/app/ideas">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <PageHeader
          title="Create New Idea"
          description="Fill in the details below to create and score a startup idea with AI."
        />
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Main form */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>
                  Give your idea a title and set its stage.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    placeholder="e.g., AI-powered legal assistant"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="stage">Stage</Label>
                    <Select value={stage} onValueChange={setStage}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select stage" />
                      </SelectTrigger>
                      <SelectContent>
                        {stages.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="geo">Target Geography</Label>
                    <Select value={geo} onValueChange={setGeo}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select geography" />
                      </SelectTrigger>
                      <SelectContent>
                        {geoOptions.map((g) => (
                          <SelectItem key={g.value} value={g.value}>
                            {g.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Problem & Solution</CardTitle>
                <CardDescription>
                  Describe the problem you&apos;re solving and your approach.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="problem">Problem *</Label>
                  <Textarea
                    id="problem"
                    placeholder="What problem are you solving? Who experiences this problem?"
                    value={problem}
                    onChange={(e) => setProblem(e.target.value)}
                    rows={3}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="solution">Solution *</Label>
                  <Textarea
                    id="solution"
                    placeholder="How does your product/service solve this problem?"
                    value={solution}
                    onChange={(e) => setSolution(e.target.value)}
                    rows={3}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="target">Target Users</Label>
                  <Textarea
                    id="target"
                    placeholder="Who are your target users or customers?"
                    value={targetUsers}
                    onChange={(e) => setTargetUsers(e.target.value)}
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Market & Business</CardTitle>
                <CardDescription>
                  Provide details about your market and business model.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="market">Market Size</Label>
                  <Textarea
                    id="market"
                    placeholder="Describe the market size and opportunity"
                    value={market}
                    onChange={(e) => setMarket(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="monetization">Monetization</Label>
                  <Textarea
                    id="monetization"
                    placeholder="How will you make money?"
                    value={monetization}
                    onChange={(e) => setMonetization(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="competitors">Competitors</Label>
                  <Textarea
                    id="competitors"
                    placeholder="Who are your main competitors?"
                    value={competitors}
                    onChange={(e) => setCompetitors(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="technology">Technology</Label>
                  <Textarea
                    id="technology"
                    placeholder="What technology stack or innovations are you using?"
                    value={technology}
                    onChange={(e) => setTechnology(e.target.value)}
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Submit</CardTitle>
                <CardDescription>
                  After creating, you can trigger AI scoring and find VC
                  matches.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button type="submit" className="w-full" disabled={isPending}>
                  {isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create Idea
                </Button>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/app/ideas">Cancel</Link>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tips</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• Be specific about the problem you&apos;re solving</li>
                  <li>• Include market size estimates if available</li>
                  <li>• Mention any unique technology advantages</li>
                  <li>• List direct and indirect competitors</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
