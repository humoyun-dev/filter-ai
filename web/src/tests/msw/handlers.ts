import { http, HttpResponse } from "msw";
import { v4 as uuid } from "uuid";
import { PitchResultSchema } from "@/lib/schemas/pitch";

const API_BASE = "http://localhost:8000";

type IdeaPayload = {
  problem: string;
  solution: string;
  target_users?: string;
  market?: string;
  monetization?: string;
  competitors?: string;
  technology?: string;
  team?: { members: { name: string; role?: string; experience?: string }[] };
};

type Idea = {
  id: string;
  title: string;
  payload: IdeaPayload;
  stage?: string;
  geo?: string;
  sector_label?: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

type PitchSession = {
  id: string;
  title?: string | null;
  storage_key: string;
  content_type?: string | null;
  duration_sec?: number | null;
  status: string;
  created_at: string;
  updated_at: string;
};

const baseIdea: Idea = {
  id: "idea-1",
  title: "AI tutor",
  payload: {
    problem: "Students need personalized learning.",
    solution: "An AI tutor with adaptive lessons.",
    target_users: "Students",
    market: "EdTech",
    monetization: "Subscription",
    competitors: "Legacy LMS",
    technology: "LLMs",
  },
  stage: "idea",
  geo: "US",
  sector_label: "EdTech",
  status: "active",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const basePitch: PitchSession = {
  id: "pitch-1",
  title: "Pitch #1",
  storage_key: "pitch/pitch-1/raw.mp4",
  content_type: "video/mp4",
  duration_sec: 120,
  status: "done",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

let ideas: Idea[] = [];
let matchesByIdea: Record<string, { vc: { id: string; name: string }; match_score: number; reasons: string[] }[]> =
  {};
let ideaScores: Record<string, unknown | null> = {};
let ideaScoreCounters: Record<string, number> = {};

let pitchSessions: PitchSession[] = [];
let pitchResultCounters: Record<string, number> = {};
let pitchResults: Record<string, unknown> = {};

export function resetMockState() {
  ideas = [structuredClone(baseIdea)];
  matchesByIdea = {
    [baseIdea.id]: [
      {
        vc: { id: "vc-1", name: "Fund A" },
        match_score: 82.5,
        reasons: ["Sector match: EdTech", "Stage match: seed"],
      },
    ],
  };
  ideaScores = {
    [baseIdea.id]: {
      overall: 7.8,
      model_version: "gemini-2.5-flash@v1",
      sector_label: "EdTech",
      dimensions: {
        market: { score: 8, reasons: ["Large TAM"], risks: ["Competition"], next_steps: ["Pilot universities"] },
        innovation: { score: 7, reasons: ["Adaptive"], risks: [], next_steps: ["LLM guardrails"] },
        problem: { score: 8, reasons: ["Clear pain"], risks: [], next_steps: ["User research"] },
        team: { score: 6, reasons: ["Small team"], risks: ["Hiring needed"], next_steps: ["Hire ML lead"] },
        investment: { score: 7, reasons: ["Unit economics ok"], risks: [], next_steps: ["Partnerships"] },
      },
      questions_to_validate: ["Will schools pay?", "Churn risk?"],
      vc_search_hints: ["seed", "edtech", "us"],
    },
  };
  ideaScoreCounters = {};

  pitchSessions = [structuredClone(basePitch)];
  pitchResultCounters = {};
  pitchResults = {
    [basePitch.id]: {
      status: "done",
      metrics: {
        duration_sec: 120,
        words_per_minute: 155.2,
        filler_ratio: 0.04,
        long_pauses: 2,
        movement_score_raw: 0.62,
        frozen_ratio: 0.18,
        excessive_movement_ratio: 0.07,
        posture_stability: 0.74,
        camera_facing_ratio: 0.58,
      },
      scores: {
        pace_score: 8,
        clarity_score: 7.5,
        gesture_score: 6.8,
        posture_score: 7.2,
        eye_contact_score: 6,
        presence_score: 7,
        overall_pitch_score: 7.1,
      },
      highlights: [
        { t_start: 42, t_end: 55, type: "pace_too_fast", note: "Gap juda tezlashgan" },
        { t_start: 80, t_end: 90, type: "long_pause", note: "Long pause" },
      ],
      tips: [
        "Tezlikni 130–170 WPM oralig‘ida ushlang.",
        "Filler so‘zlarni kamaytiring (maqsad: <3%).",
        "Kameraga qarash ulushini 60%+ ga chiqarishga harakat qiling.",
      ],
      transcript: {
        text: "This is a sample transcript of the pitch. We describe the product and the market.",
        language: "en",
        confidence: 0.92,
        speech_duration_sec: 118,
        vad_removed_sec: 2,
        status: "complete",
      },
    },
  };
}

resetMockState();

function buildIdeaScoreResponse(id: string) {
  ideaScoreCounters[id] = (ideaScoreCounters[id] ?? 0) + 1;
  if (ideaScoreCounters[id] < 2) {
    return { status: "queued", job_id: `job-${id}`, latest_score: null };
  }
  const score = ideaScores[id] ?? ideaScores[baseIdea.id];
  return { status: "done", job_id: `job-${id}`, latest_score: score };
}

function buildPitchResultResponse(id: string) {
  pitchResultCounters[id] = (pitchResultCounters[id] ?? 0) + 1;
  const base = pitchResults[id] ?? pitchResults[basePitch.id];
  // Provide a "not enough data" case for pitch-2
  if (id === "pitch-2") {
    return {
      status: "done" as const,
      metrics: {
        duration_sec: 15,
        words_per_minute: 16,
        filler_ratio: null,
        long_pauses: null,
        frozen_ratio: 0.8,
        camera_facing_ratio: 0.4,
      },
      scores: {
        pace_score: 0,
        clarity_score: 0,
        gesture_score: 3,
        posture_score: 6,
        eye_contact_score: 6,
        presence_score: 3,
        overall_pitch_score: null,
      },
      warnings: [
        { code: "NOT_ENOUGH_SPEECH", message: "Not enough speech detected" },
      ],
      transcript: { text: "", language: "en", confidence: 0.1, speech_duration_sec: 5, vad_removed_sec: 1 },
    } satisfies PitchResult;
  }
  const parsed = PitchResultSchema.parse(base);
  if (pitchResultCounters[id] < 2) {
    return { status: "processing" as const };
  }
  return { ...parsed, status: "done" as const };
}

export const handlers = [
  http.get(`${API_BASE}/me`, () =>
    HttpResponse.json({
      id: "user-1",
      email: "founder@example.com",
      role: "admin",
      created_at: new Date().toISOString(),
    }),
  ),

  http.get(`${API_BASE}/ideas`, () =>
    HttpResponse.json({ items: ideas, limit: 20, offset: 0, total: ideas.length }),
  ),

  http.post(`${API_BASE}/ideas`, async ({ request }) => {
    const body = (await request.json()) as { title: string; payload: IdeaPayload; stage?: string; geo?: string };
    const now = new Date().toISOString();
    const newIdea: Idea = {
      id: `idea-${uuid()}`,
      title: body.title,
      payload: body.payload,
      stage: body.stage,
      geo: body.geo,
      sector_label: null,
      status: "active",
      created_at: now,
      updated_at: now,
    };
    ideas.push(newIdea);
    return HttpResponse.json(newIdea, { status: 201 });
  }),

  http.get(`${API_BASE}/ideas/:id`, ({ params }) => {
    const idea = ideas.find((i) => i.id === params.id);
    if (!idea) return HttpResponse.json({ error: { message: "Not found" } }, { status: 404 });
    return HttpResponse.json({
      idea,
      latest_score: ideaScores[idea.id] ?? null,
      matches: matchesByIdea[idea.id] ?? [],
    });
  }),

  http.post(`${API_BASE}/ideas/:id/score`, ({ params }) => {
    const id = params.id as string;
    ideaScoreCounters[id] = 0;
    return HttpResponse.json({ job_id: `job-${id}`, status: "queued" }, { status: 202 });
  }),

  http.get(`${API_BASE}/ideas/:id/score`, ({ params }) => {
    const id = params.id as string;
    return HttpResponse.json(buildIdeaScoreResponse(id));
  }),

  http.get(`${API_BASE}/ideas/:id/matches`, ({ params }) => {
    const id = params.id as string;
    return HttpResponse.json({ items: matchesByIdea[id] ?? [] });
  }),

  http.post(`${API_BASE}/ideas/:id/matches/refresh`, ({ params }) => {
    const id = params.id as string;
    return HttpResponse.json({ job_id: `match-${id}`, status: "queued" }, { status: 202 });
  }),

  http.get(`${API_BASE}/pitch-sessions`, () => HttpResponse.json({ items: pitchSessions })),

  http.post(`${API_BASE}/pitch-sessions`, async ({ request }) => {
    const body = (await request.json()) as { title: string; content_type?: string };
    const id = `pitch-${uuid()}`;
    const now = new Date().toISOString();
    const session: PitchSession = {
      id,
      title: body.title,
      storage_key: `pitch/${id}/raw.mp4`,
      content_type: body.content_type,
      duration_sec: null,
      status: "created",
      created_at: now,
      updated_at: now,
    };
    pitchSessions.push(session);
    return HttpResponse.json(session, { status: 201 });
  }),

  http.post(`${API_BASE}/pitch-sessions/:id/upload-url`, ({ params }) => {
    const id = params.id as string;
    const session = pitchSessions.find((p) => p.id === id);
    if (!session) return HttpResponse.json({ error: { message: "Not found" } }, { status: 404 });
    return HttpResponse.json({
      object_key: session.storage_key,
      upload_url: `${API_BASE}/storage/upload/${session.storage_key}`,
      method: "PUT",
      headers: { "Content-Type": session.content_type ?? "video/mp4" },
      max_upload_mb: 200,
    });
  }),

  http.put(`${API_BASE}/storage/upload/:path*`, async ({ request, params }) => {
    const path = params.path as string;
    const parts = path.split("/");
    const pitchId = parts[1];
    const session = pitchSessions.find((p) => p.id === pitchId);
    if (session) {
      session.status = "uploaded";
      session.updated_at = new Date().toISOString();
      session.content_type = request.headers.get("content-type");
    }
    const bytes = (await request.arrayBuffer()).byteLength;
    return HttpResponse.json({ object_key: path, bytes_written: bytes || 1024 }, { status: 201 });
  }),

  http.post(`${API_BASE}/pitch-sessions/:id/start-analysis`, ({ params }) => {
    const id = params.id as string;
    pitchResultCounters[id] = 0;
    const session = pitchSessions.find((p) => p.id === id);
    if (session) {
      session.status = "processing";
      session.updated_at = new Date().toISOString();
    }
    return HttpResponse.json({ job_id: `pitch-job-${id}`, status: "queued" }, { status: 202 });
  }),

  http.get(`${API_BASE}/pitch-sessions/:id`, ({ params }) => {
    const id = params.id as string;
    const session = pitchSessions.find((p) => p.id === id);
    if (!session) return HttpResponse.json({ error: { message: "Not found" } }, { status: 404 });
    return HttpResponse.json(session);
  }),

  http.get(`${API_BASE}/pitch-sessions/:id/result`, ({ params }) => {
    const id = params.id as string;
    return HttpResponse.json(buildPitchResultResponse(id));
  }),
];
