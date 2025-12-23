import { PitchDetail } from "@/components/pitch/pitch-detail";

export default async function PitchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PitchDetail sessionId={id} />;
}
