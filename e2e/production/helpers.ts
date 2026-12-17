import { expect, Page } from "@playwright/test";
import { FakeBackend } from "./fake-backend";

export async function openApp(page: Page, backend: FakeBackend): Promise<void> {
  await backend.install(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
}

export async function goTo(page: Page, view: "Overview" | "Tickets" | "Accounts"): Promise<void> {
  await page.getByRole("complementary", { name: "Main navigation" }).getByRole("button", { name: view, exact: true }).click();
  await expect(page.getByRole("heading", { name: view, exact: true })).toBeVisible();
}
