import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import IdeasPage from "@/app/(app)/app/ideas/page";
import { IdeaDetail } from "@/components/ideas/idea-detail";
import { renderWithProviders } from "@/tests/utils/render";
import { server, resetMockState } from "@/tests/msw/server";

const API = "http://localhost:8000";

type TestIdeaPayload = {
  problem: string;
  solution: string;
  target_users?: string;
  market?: string;
  monetization?: string;
  competitors?: string;
  technology?: string;
};

type TestIdea = {
  id: string;
  title: string;
  payload: TestIdeaPayload;
  stage?: string;
  geo?: string;
  status: string;
  sector_label: string | null;
  created_at: string;
  updated_at: string;
};

describe("Ideas pages", () => {
  it("shows empty state then renders newly created idea", async () => {
    const ideas: TestIdea[] = [];
    server.use(
      http.get(`${API}/ideas`, () => HttpResponse.json({ items: ideas, limit: 20, offset: 0, total: ideas.length })),
      http.post(`${API}/ideas`, async ({ request }) => {
        const body = (await request.json()) as {
          title: string;
          payload: TestIdeaPayload;
          stage?: string;
          geo?: string;
        };
        const idea = {
          id: `idea-${ideas.length + 1}`,
          title: body.title,
          payload: body.payload,
          stage: body.stage,
          geo: body.geo,
          status: "active",
          sector_label: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        ideas.push(idea);
        return HttpResponse.json(idea, { status: 201 });
      }),
      http.get(`${API}/ideas/:id`, ({ params }) => {
        const idea = ideas.find((i) => i.id === params.id);
        return HttpResponse.json({ idea, latest_score: null, matches: [] });
      }),
    );

    renderWithProviders(<IdeasPage />);

    expect(await screen.findByText(/No ideas yet/i)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Title/i), "New AI idea");
    await userEvent.type(screen.getByLabelText(/Problem/i), "A long problem description");
    await userEvent.type(screen.getByLabelText(/Solution/i), "A long solution description");
    await userEvent.click(screen.getByRole("button", { name: /Create idea/i }));

    await waitFor(() => expect(screen.getByText("New AI idea")).toBeInTheDocument());
  });

  it("scores an idea and renders the result", async () => {
    resetMockState();
    renderWithProviders(<IdeaDetail ideaId="idea-1" />);

    expect(await screen.findByRole("heading", { name: /AI tutor/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Score idea/i }));

    await waitFor(() => expect(screen.getAllByText(/queued/i).length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.getByText(/overall/i)).toBeInTheDocument());
    expect(screen.getAllByText(/8 \/ 10/i).length).toBeGreaterThan(0);
  });
});
