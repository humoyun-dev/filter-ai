import { afterAll, afterEach, beforeAll, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { server, resetMockState } from "./msw/server";
import { cleanup } from "@testing-library/react";

const pushMock = vi.fn();
const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => {
  return {
    __esModule: true,
    useRouter: () => ({
      push: pushMock,
      replace: replaceMock,
      refresh: refreshMock,
      prefetch: vi.fn(),
    }),
    usePathname: () => "/",
    useSearchParams: () => new URLSearchParams(),
    redirect: (url: string) => {
      throw new Error(`REDIRECT:${url}`);
    },
    __mockRouter: { pushMock, replaceMock, refreshMock },
  };
});

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetMockState();
  pushMock.mockReset();
  replaceMock.mockReset();
  refreshMock.mockReset();
});

afterAll(() => server.close());

Object.assign(global, {
  matchMedia: () => ({
    matches: false,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});
