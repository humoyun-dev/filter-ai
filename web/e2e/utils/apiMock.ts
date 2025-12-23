import { Page, Route } from "@playwright/test";

type Idea = {
  id: string;
  title: string;
  payload: { problem: string; solution: string };
  stage?: string;
  geo?: string;
  sector_label?: string | null;
  status: string;
};

type PitchSession = {
  id: string;
  title?: string | null;
  storage_key: string;
  status: string;
  content_type?: string | null;
};

const API = "http://localhost:8000";

export async function setupApiMocks(page: Page) {
  const ideas: Idea[] = [
    {
      id: "idea-e2e-1",
      title: "Mock idea",
      payload: { problem: "P", solution: "S" },
      stage: "idea",
      geo: "US",
      sector_label: "EdTech",
      status: "active",
    },
  ];
  const ideaScoreCounters: Record<string, number> = {};

  const pitchSessions: PitchSession[] = [];
  const pitchResultCounters: Record<string, number> = {};

  const fulfillJson = (route: Route, body: unknown, status = 200) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });

  await page.route("**/me", (route) =>
    fulfillJson(route, { id: "user-1", email: "e2e@example.com", role: "admin" }),
  );

  await page.route("**/ideas", async (route) => {
    if (route.request().method() === "GET") {
      return fulfillJson(route, { items: ideas, limit: 20, offset: 0, total: ideas.length });
    }
    if (route.request().method() === "POST") {
      const body = await route.request().postDataJSON();
      const now = new Date().toISOString();
      const idea: Idea = {
        id: `idea-${ideas.length + 1}`,
        title: body.title,
        payload: body.payload,
        stage: body.stage,
        geo: body.geo,
        sector_label: null,
        status: "active",
      };
      ideas.push(idea);
      return fulfillJson(route, { ...idea, created_at: now, updated_at: now }, 201);
    }
    return route.continue();
  });

  await page.route(`${API}/ideas/*`, async (route) => {
    const url = new URL(route.request().url());
    const [, , id, action] = url.pathname.split("/");
    const idea = ideas.find((i) => i.id === id);

    if (action === "score" && route.request().method() === "POST") {
      ideaScoreCounters[id] = 0;
      return fulfillJson(route, { job_id: `job-${id}`, status: "queued" }, 202);
    }

    if (action === "score" && route.request().method() === "GET") {
      ideaScoreCounters[id] = (ideaScoreCounters[id] ?? 0) + 1;
      if (ideaScoreCounters[id] < 2) {
        return fulfillJson(route, { status: "queued", job_id: `job-${id}`, latest_score: null });
      }
      return fulfillJson(route, {
        status: "done",
        job_id: `job-${id}`,
        latest_score: {
          overall: 7.5,
          model_version: "gemini-2.5-flash@v1",
          sector_label: "EdTech",
          dimensions: { market: { score: 8, reasons: [], risks: [], next_steps: [] } },
        },
      });
    }

    if (action === "matches" && route.request().method() === "GET") {
      return fulfillJson(route, { items: [{ vc: { id: "vc-1", name: "Fund A" }, match_score: 80, reasons: [] }] });
    }

    if (action === "matches" && route.request().method() === "POST") {
      return fulfillJson(route, { job_id: `match-${id}`, status: "queued" }, 202);
    }

    if (route.request().method() === "GET" && idea) {
      return fulfillJson(route, { idea, latest_score: null, matches: [] });
    }

    return route.continue();
  });

  await page.route("**/pitch-sessions", async (route) => {
    if (route.request().method() === "GET") {
      return fulfillJson(route, { items: pitchSessions });
    }
    if (route.request().method() === "POST") {
      const body = await route.request().postDataJSON();
      const id = `pitch-${pitchSessions.length + 1}`;
      const session: PitchSession = {
        id,
        title: body.title,
        storage_key: `pitch/${id}/raw.mp4`,
        status: "created",
        content_type: body.content_type,
      };
      pitchSessions.push(session);
      return fulfillJson(route, session, 201);
    }
    return route.continue();
  });

  await page.route("**/pitch-sessions/*", async (route) => {
    const url = new URL(route.request().url());
    const [, , id, action] = url.pathname.split("/");
    const session = pitchSessions.find((p) => p.id === id);

    if (action === "upload-url") {
      if (!session) return fulfillJson(route, { error: { message: "not found" } }, 404);
      return fulfillJson(route, {
        object_key: session.storage_key,
        upload_url: `${API}/storage/upload/${session.storage_key}`,
        method: "PUT",
        headers: { "Content-Type": session.content_type ?? "video/mp4" },
      });
    }

    if (action === "start-analysis") {
      pitchResultCounters[id] = 0;
      if (session) session.status = "processing";
      return fulfillJson(route, { job_id: `pitch-job-${id}`, status: "queued" }, 202);
    }

    if (action === "result") {
      pitchResultCounters[id] = (pitchResultCounters[id] ?? 0) + 1;
      if (pitchResultCounters[id] < 2) {
        return fulfillJson(route, { status: "processing" });
      }
      return fulfillJson(route, {
        status: "done",
        metrics: { duration_sec: 120, words_per_minute: 140 },
        scores: { overall_pitch_score: 7, pace_score: 8 },
        highlights: [{ t_start: 1, t_end: 2, type: "pace_too_fast" }],
        tips: ["Stay steady"],
      });
    }

    if (!action && session) {
      return fulfillJson(route, session);
    }

    return route.continue();
  });

  await page.route("**/storage/upload/**", async (route) => {
    const url = new URL(route.request().url());
    const pitchId = url.pathname.split("/")[3];
    const session = pitchSessions.find((p) => p.id === pitchId);
    if (session) session.status = "uploaded";
    return fulfillJson(route, { object_key: url.pathname, bytes_written: 1024 }, 201);
  });
}
