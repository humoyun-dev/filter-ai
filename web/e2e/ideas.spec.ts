import { test, expect } from "@playwright/test";
import { setupApiMocks } from "./utils/apiMock";

test.beforeEach(async ({ page }) => {
  if (!process.env.RUN_E2E_REAL_BACKEND) {
    await setupApiMocks(page);
  }
});

test("ideas flow: create, score, view result", async ({ page }) => {
  await page.goto("/app/ideas");

  await page.getByLabel("Title").fill("E2E idea");
  await page.getByLabel("Problem").fill("Students struggle to learn.");
  await page.getByLabel("Solution").fill("AI tutor helps them.");
  await page.getByRole("button", { name: /Create idea/i }).click();

  await expect(page.getByText("E2E idea")).toBeVisible();

  await page.getByRole("button", { name: /Open/i }).first().click();

  await expect(page.getByText(/Score idea/i)).toBeVisible();
  await page.getByRole("button", { name: /Score idea/i }).click();
  await expect(page.getByText(/queued/i)).toBeVisible();
  await expect(page.getByText(/Overall/i)).toBeVisible();
});
