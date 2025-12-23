import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { PitchList } from "@/components/pitch/pitch-list";

export default function PitchPage() {
  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Pitch Training"
        description="Upload pitch videos for AI analysis and get actionable feedback to improve your presentation."
        actions={
          <Button asChild>
            <Link href="/app/pitch/new">
              <Plus className="mr-2 h-4 w-4" />
              New Session
            </Link>
          </Button>
        }
      />
      <PitchList />
    </div>
  );
}
