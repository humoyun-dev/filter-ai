import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { usePitchResultPolling } from "@/lib/api/pitch";
import { renderWithProviders } from "@/tests/utils/render";

function PollingProbe({ id }: { id: string }) {
  const { data, isFetching } = usePitchResultPolling(id);
  return (
    <div>
      <div data-testid="status">{data?.status ?? "none"}</div>
      <div data-testid="fetching">{isFetching ? "yes" : "no"}</div>
    </div>
  );
}

describe("pitch result polling", () => {
  const flushAsync = async () => {
    await Promise.resolve();
    await Promise.resolve();
  };

  it("polls every 2s until done", async () => {
    vi.useFakeTimers();
    try {
      renderWithProviders(<PollingProbe id="pitch-1" />);
      await flushAsync();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
        await flushAsync();
        await vi.advanceTimersByTimeAsync(2000);
        await flushAsync();
      });
      expect(screen.getByTestId("status").textContent).toBe("done");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
        await flushAsync();
      });
      expect(screen.getByTestId("fetching").textContent).toBe("no");
    } finally {
      vi.useRealTimers();
    }
  });
});
