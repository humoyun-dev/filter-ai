import { test, expect } from "@playwright/test";
import { setupApiMocks } from "./utils/apiMock";

test.beforeEach(async ({ page }) => {
  if (!process.env.RUN_E2E_REAL_BACKEND) {
    await setupApiMocks(page);
  }
});

test("pitch flow: upload and analyze", async ({ page }) => {
  await page.goto("/app/pitch/new");

  await page.getByLabel("Title").fill("E2E pitch");
  const fileBuffer = Buffer.from("1234");
  await page.getByLabel("Pitch video").setInputFiles({
    name: "demo.mp4",
    mimeType: "video/mp4",
    buffer: fileBuffer,
  });

  await page.getByRole("button", { name: /Upload & analyze/i }).click();

  await expect(page).toHaveURL(/\/app\/pitch\//);
  await expect(page.getByText(/Pitch session/)).toBeVisible();
  await expect(page.getByText(/Status/i)).toBeVisible();
  await expect(page.getByText(/Highlights/i)).toBeVisible();
  await expect(page.getByText(/Tips/i)).toBeVisible();
});
