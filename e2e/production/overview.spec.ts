import { expect, test } from "@playwright/test";
import { FakeBackend } from "./fake-backend";
import { openApp } from "./helpers";

test("the overview summarises accounts and tickets from the backend", async ({ page }) => {
  const backend = new FakeBackend();
  backend.addAccount({ name: "azure-production", provider: "azure", credentialRef: "file:account-a" });
  backend.addAccount({ name: "aws-production", provider: "aws" });
  backend.addAccount({ name: "london-office", provider: "onprem" });
  backend.addTicket({ title: "Open port 443", type: "changeRequest", status: "pendingApproval", approvers: ["user-alice"], approvals: [] });
  backend.addTicket({ title: "Old task", type: "task", status: "closed" });
  await openApp(page, backend);

  const accounts = page.getByRole("button", { name: /^Accounts/ }).filter({ hasText: "with stored credentials" });
  await expect(accounts).toContainText("3");
  await expect(accounts).toContainText("1 Azure · 1 AWS · 1 on-prem");
  await expect(accounts).toContainText("1 with stored credentials");
  const tickets = page.getByRole("button", { name: /^Open tickets/ });
  await expect(tickets).toContainText("1 waiting for approval");
  await expect(tickets).toContainText("1 waiting for your decision");
  await expect(page.getByRole("row").filter({ hasText: "Open port 443" })).toBeVisible();
});

test("shows when the backend is unreachable", async ({ page }) => {
  const backend = new FakeBackend();
  backend.healthy = false;
  await openApp(page, backend);

  await expect(page.getByRole("button", { name: "Backend status: down" })).toContainText("Backend unreachable");
  backend.healthy = true;
  await page.getByRole("button", { name: "Backend status: down" }).click();
  await expect(page.getByRole("button", { name: "Backend status: up" })).toContainText("Backend online");
});

test("explains why a list could not be loaded", async ({ page }) => {
  const backend = new FakeBackend();
  backend.forbid.push("read /api/accounts");
  await openApp(page, backend);

  await expect(page.getByRole("alert")).toContainText("Accounts: You do not have permission");
});

test("the production build never shows mock data", async ({ page }) => {
  await openApp(page, new FakeBackend());
  await expect(page.getByText("Demo data")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create network" })).toHaveCount(0);
  await expect(page.getByText("production-eu")).toHaveCount(0);
});
