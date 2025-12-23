import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import NewPitchPage from "@/app/(app)/app/pitch/new/page";
import { PitchDetail } from "@/components/pitch/pitch-detail";
import { renderWithProviders } from "@/tests/utils/render";
import { server } from "@/tests/msw/server";
import { __mockRouter } from "next/navigation";

const API = "http://localhost:8000";

describe("Pitch training pages", () => {
  it("uploads and starts analysis then navigates to detail", async () => {
    const pushSpy = __mockRouter.pushMock;
    const createSpy = vi.fn();
    const uploadSpy = vi.fn();
    const startSpy = vi.fn();
    const sessionId = "pitch-new-1";

    server.use(
      http.post(`${API}/pitch-sessions`, async ({ request }) => {
        createSpy();
        const body = (await request.json()) as {
          title: string;
          content_type?: string;
        };
        return HttpResponse.json(
          {
            id: sessionId,
            title: body.title,
            storage_key: `pitch/${sessionId}/raw.mp4`,
            content_type: body.content_type,
            duration_sec: null,
            status: "created",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { status: 201 }
        );
      }),
      http.post(`${API}/pitch-sessions/:id/upload-url`, ({ params }) => {
        uploadSpy(params.id);
        return HttpResponse.json({
          object_key: `pitch/${params.id}/raw.mp4`,
          upload_url: `${API}/storage/upload/pitch/${params.id}/raw.mp4`,
          method: "PUT",
          headers: { "Content-Type": "video/mp4" },
        });
      }),
      http.put(`${API}/storage/upload/:path*`, async ({ params, request }) => {
        uploadSpy(params.path);
        const bytes = (await request.arrayBuffer()).byteLength;
        return HttpResponse.json(
          { object_key: params.path, bytes_written: bytes || 1024 },
          { status: 201 }
        );
      }),
      http.post(`${API}/pitch-sessions/:id/start-analysis`, ({ params }) => {
        startSpy(params.id);
        return HttpResponse.json(
          { job_id: `job-${params.id}`, status: "queued" },
          { status: 202 }
        );
      })
    );

    renderWithProviders(<NewPitchPage />);

    await userEvent.clear(screen.getByLabelText(/Title/i));
    await userEvent.type(screen.getByLabelText(/Title/i), "Demo pitch");
    const file = new File(["1234"], "demo.mp4", { type: "video/mp4" });
    const input = screen.getByLabelText(/Pitch video/i) as HTMLInputElement;
    await userEvent.upload(input, file);

    await userEvent.click(
      screen.getByRole("button", { name: /Upload & analyze/i })
    );

    await waitFor(() => expect(startSpy).toHaveBeenCalled(), { timeout: 5000 });
    await waitFor(() => expect(pushSpy).toHaveBeenCalled(), { timeout: 5000 });
    expect(createSpy).toHaveBeenCalled();
    expect(uploadSpy).toHaveBeenCalled();
    const destination = pushSpy.mock.calls[0][0] as string;
    expect(destination).toMatch(/\/app\/pitch\//);
  });

  it("shows error toast when upload fails", async () => {
    server.use(
      http.put(`${API}/storage/upload/:path*`, () =>
        HttpResponse.json({ error: { message: "fail" } }, { status: 500 })
      )
    );

    renderWithProviders(<NewPitchPage />);

    await userEvent.clear(screen.getByLabelText(/Title/i));
    await userEvent.type(screen.getByLabelText(/Title/i), "Bad upload");
    const file = new File(["1234"], "demo.mp4", { type: "video/mp4" });
    await userEvent.upload(screen.getByLabelText(/Pitch video/i), file);

    await userEvent.click(
      screen.getByRole("button", { name: /Upload & analyze/i })
    );

    await waitFor(() => expect(screen.getByText(/fail/i)).toBeInTheDocument(), {
      timeout: 5000,
    });
  });

  it("polls pitch result and renders metrics/highlights", async () => {
    renderWithProviders(<PitchDetail sessionId="pitch-1" />);

    expect(await screen.findByText(/Pitch session/i)).toBeInTheDocument();
    await waitFor(
      () =>
        expect(
          screen.getByRole("heading", { name: /metrics/i })
        ).toBeInTheDocument(),
      {
        timeout: 10000,
      }
    );
    expect(screen.getAllByText(/pace/i).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: /highlights/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /tips/i })).toBeInTheDocument();
  });

  it("shows not enough data warning when overall score is null", async () => {
    renderWithProviders(<PitchDetail sessionId="pitch-2" />);

    expect(await screen.findByText(/Not enough data to score/i)).toBeInTheDocument();
    expect(screen.getByText(/not enough speech/i)).toBeInTheDocument();
    expect(screen.getAllByText(/N\\/A/i).length).toBeGreaterThan(0);
  });

  it("shows transcript with language and confidence badges", async () => {
    renderWithProviders(<PitchDetail sessionId="pitch-1" />);

    expect(await screen.findByText(/Transcript/i)).toBeInTheDocument();
    await waitFor(
      () => expect(screen.getByText(/sample transcript/i)).toBeInTheDocument(),
      { timeout: 10000 }
    );
    expect(screen.getByText(/Lang:/i)).toBeInTheDocument();
    expect(screen.getByText(/Confidence:/i)).toBeInTheDocument();
  });

  it("shows error toast when start analysis fails", async () => {
    server.use(
      http.get(`${API}/pitch-sessions/:id`, ({ params }) =>
        HttpResponse.json({
          id: params.id,
          title: "Pitch #1",
          storage_key: `pitch/${params.id}/raw.mp4`,
          content_type: "video/mp4",
          duration_sec: 120,
          status: "created",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
      ),
      http.get(`${API}/pitch-sessions/:id/result`, () =>
        HttpResponse.json({ status: "created" })
      ),
      http.post(`${API}/pitch-sessions/:id/start-analysis`, () =>
        HttpResponse.json({ error: { message: "fail" } }, { status: 500 })
      )
    );

    renderWithProviders(<PitchDetail sessionId="pitch-1" />);

    const startButton = await screen.findByRole("button", {
      name: /Start analysis/i,
    });
    await userEvent.click(startButton);

    await waitFor(
      () =>
        expect(
          screen.getByText(/Unable to start analysis/i)
        ).toBeInTheDocument(),
      { timeout: 5000 }
    );
  });

  it("shows failure message when result endpoint returns failed", async () => {
    server.use(
      http.get(`${API}/pitch-sessions/:id/result`, () =>
        HttpResponse.json({ status: "failed" }, { status: 200 })
      )
    );

    renderWithProviders(<PitchDetail sessionId="pitch-1" />);

    await waitFor(
      () => expect(screen.getByText(/Analysis failed/i)).toBeInTheDocument(),
      { timeout: 5000 }
    );
  });

  it("shows progress bar when status is running", async () => {
    server.use(
      http.get(`${API}/pitch-sessions/:id`, ({ params }) =>
        HttpResponse.json({
          id: params.id,
          title: "Progress Test",
          storage_key: `pitch/${params.id}/raw.mp4`,
          content_type: "video/mp4",
          duration_sec: 120,
          status: "running",
          progress_percent: 50,
          current_stage: "transcribe",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
      ),
      http.get(`${API}/pitch-sessions/:id/result`, () =>
        HttpResponse.json({ status: "running" })
      )
    );

    renderWithProviders(<PitchDetail sessionId="pitch-progress" />);

    await waitFor(
      () =>
        expect(screen.getByText(/Transcribing speech/i)).toBeInTheDocument(),
      { timeout: 5000 }
    );
    expect(screen.getByText(/50%/)).toBeInTheDocument();
    expect(screen.getByText(/Processing your pitch/i)).toBeInTheDocument();
  });

  it("shows warning banner for partial results", async () => {
    server.use(
      http.get(`${API}/pitch-sessions/:id`, ({ params }) =>
        HttpResponse.json({
          id: params.id,
          title: "Partial Result Test",
          storage_key: `pitch/${params.id}/raw.mp4`,
          content_type: "video/mp4",
          duration_sec: 120,
          status: "done_partial",
          progress_percent: 100,
          current_stage: "complete",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
      ),
      http.get(`${API}/pitch-sessions/:id/result`, () =>
        HttpResponse.json({
          status: "done_partial",
          metrics: { duration_sec: 120, words_per_minute: null },
          scores: { pace_score: 5, clarity_score: 5, overall_pitch_score: 5 },
          highlights: [],
          tips: ["Speak more clearly"],
          warnings: [
            { code: "AUDIO_TOO_QUIET", message: "Audio is too quiet" },
            { code: "TRANSCRIPTION_EMPTY", message: "No speech detected" },
          ],
        })
      )
    );

    renderWithProviders(<PitchDetail sessionId="pitch-partial" />);

    await waitFor(
      () => expect(screen.getByText(/Partial Results/i)).toBeInTheDocument(),
      { timeout: 5000 }
    );
    expect(screen.getByText(/Audio is too quiet/i)).toBeInTheDocument();
  });

  it("shows buttons based on status", async () => {
    // Test uploaded status shows Start Analysis button
    server.use(
      http.get(`${API}/pitch-sessions/:id`, ({ params }) =>
        HttpResponse.json({
          id: params.id,
          title: "Button Test",
          storage_key: `pitch/${params.id}/raw.mp4`,
          content_type: "video/mp4",
          duration_sec: 120,
          status: "uploaded",
          progress_percent: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
      ),
      http.get(`${API}/pitch-sessions/:id/result`, () =>
        HttpResponse.json({ status: "uploaded" })
      )
    );

    renderWithProviders(<PitchDetail sessionId="pitch-uploaded" />);

    await waitFor(
      () =>
        expect(
          screen.getByRole("button", { name: /Start Analysis/i })
        ).toBeInTheDocument(),
      { timeout: 5000 }
    );
  });

  it("shows retry button for failed status", async () => {
    server.use(
      http.get(`${API}/pitch-sessions/:id`, ({ params }) =>
        HttpResponse.json({
          id: params.id,
          title: "Failed Test",
          storage_key: `pitch/${params.id}/raw.mp4`,
          content_type: "video/mp4",
          duration_sec: 120,
          status: "failed",
          error_code: "VIDEO_NOT_FOUND",
          error_message: "Video file not found",
          progress_percent: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
      ),
      http.get(`${API}/pitch-sessions/:id/result`, () =>
        HttpResponse.json({
          status: "failed",
          error_code: "VIDEO_NOT_FOUND",
          error_message: "Video file not found",
        })
      )
    );

    renderWithProviders(<PitchDetail sessionId="pitch-failed" />);

    await waitFor(
      () =>
        expect(
          screen.getByRole("button", { name: /Retry Analysis/i })
        ).toBeInTheDocument(),
      { timeout: 5000 }
    );
    expect(screen.getByText(/Video file not found/i)).toBeInTheDocument();
  });
});
