import { expect, test } from "@playwright/test";
import { FakeBackend } from "./fake-backend";
import { goTo, openApp } from "./helpers";

const SUBSCRIPTION = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

let backend: FakeBackend;

test.beforeEach(async ({ page }) => {
  backend = new FakeBackend();
  backend.addAccount({ name: "azure-production", provider: "azure", externalId: SUBSCRIPTION, owner: "network-team" });
  backend.addAccount({ name: "aws-production", provider: "aws", externalId: "123456789012" });
  backend.addAccount({ name: "london-office", provider: "onprem" });
  await openApp(page, backend);
  await goTo(page, "Accounts");
});

test("lists accounts and filters by provider on the server", async ({ page }) => {
  await expect(page.getByRole("row")).toHaveCount(4);

  await page.getByRole("combobox").selectOption("aws");
  await expect(page.getByRole("row")).toHaveCount(2);
  expect(backend.requestsTo("GET", /^\/api\/accounts$/).at(-1)!.query.get("provider")).toBe("aws");

  await page.getByRole("combobox").selectOption("all");
  await page.getByRole("textbox", { name: "Search accounts" }).fill("london");
  await expect(page.getByRole("row")).toHaveCount(2);
});

test("registers an account and shows the backend validation errors", async ({ page }) => {
  await page.getByRole("button", { name: "Register account", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Register account" });
  await dialog.getByLabel("Account name").fill("azure-development");
  await dialog.getByLabel("Subscription ID").fill("not-a-guid");
  await dialog.getByRole("button", { name: "Register", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Azure subscription ID");

  await dialog.getByLabel("Subscription ID").fill("11111111-2222-3333-4444-555555555555");
  await dialog.getByLabel("Tags").fill("environment=development\nteam=platform");
  await dialog.getByRole("button", { name: "Register", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "azure-development" })).toBeVisible();
  expect(backend.requestsTo("POST", /^\/api\/accounts$/).at(-1)!.body).toMatchObject({
    name: "azure-development",
    provider: "azure",
    externalId: "11111111-2222-3333-4444-555555555555",
    tags: { environment: "development", team: "platform" },
  });

  await page.getByRole("button", { name: "Register account", exact: true }).click();
  await dialog.getByLabel("Account name").fill("azure-development");
  await dialog.getByLabel("Subscription ID").fill("11111111-2222-3333-4444-555555555555");
  await dialog.getByRole("button", { name: "Register", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("already exists");
});

test("edits an account and deregisters it", async ({ page }) => {
  await page.getByRole("button", { name: "aws-production", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "aws-production" });
  await drawer.getByRole("button", { name: "Edit", exact: true }).click();
  await drawer.getByLabel("Owner").fill("platform-team");
  await drawer.getByRole("button", { name: "Save changes" }).click();
  await expect(drawer.getByText("platform-team")).toBeVisible();
  expect(backend.requestsTo("PATCH", /^\/api\/accounts\//)[0].body).toEqual({ name: "aws-production", owner: "platform-team", tags: {} });

  await drawer.getByRole("button", { name: "Deregister account" }).click();
  await drawer.getByRole("button", { name: "Deregister account" }).last().click();
  await expect(page.getByRole("row").filter({ hasText: "aws-production" })).toHaveCount(0);
});

test("credentials are write-only and can be tested, replaced and removed", async ({ page }) => {
  const secret = "SUPER-SECRET-CLIENT-SECRET";
  await page.getByRole("button", { name: "azure-production", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "azure-production" });
  await expect(drawer.getByText("Stored", { exact: true })).toBeVisible();
  await expect(drawer.getByText("No", { exact: true })).toBeVisible();

  await drawer.getByRole("button", { name: "Store credentials" }).click();
  await drawer.getByRole("checkbox", { name: "Service principal with client secret" }).check();
  await drawer.getByLabel("Tenant ID").fill("tenant-1");
  await drawer.getByLabel("Client ID").fill("client-1");
  await drawer.getByLabel("Client secret", { exact: true }).fill(secret);
  await drawer.getByRole("button", { name: "Save credentials" }).click();

  await expect(drawer.getByRole("button", { name: "Replace credentials" })).toBeVisible();
  await expect(drawer.getByText("file:account-")).toBeVisible();
  expect(backend.requestsTo("PUT", /credentials$/)[0].body).toEqual({
    types: ["client_secret"],
    tenantId: "tenant-1",
    clientId: "client-1",
    clientSecret: secret,
  });
  await expect(page.locator("body")).not.toContainText(secret);
  expect(await page.content()).not.toContain(secret);

  await drawer.getByRole("button", { name: "Replace credentials" }).click();
  await expect(drawer.getByLabel("Client secret", { exact: true })).toHaveCount(0);
  await drawer.getByRole("button", { name: "Cancel" }).click();

  await drawer.getByRole("button", { name: "Test connection" }).click();
  await expect(drawer.getByText("Connection successful")).toBeVisible();
  backend.testResult = { ok: false, error: "authenticating to azure: AADSTS7000215 invalid client secret ***" };
  await drawer.getByRole("button", { name: "Test connection" }).click();
  await expect(drawer.getByText("Connection failed")).toBeVisible();
  await expect(drawer.getByText("AADSTS7000215")).toBeVisible();

  await drawer.getByRole("button", { name: "Remove", exact: true }).click();
  await drawer.getByRole("button", { name: "Remove credentials" }).click();
  await expect(drawer.getByRole("button", { name: "Store credentials" })).toBeVisible();
  expect(backend.requestsTo("DELETE", /credentials$/)).toHaveLength(1);
});

test("an account with credentials cannot be deregistered", async ({ page }) => {
  backend.accounts.find((account) => account.name === "azure-production")!.credentialRef = "file:account-x";
  await page.reload();
  await goTo(page, "Accounts");
  await page.getByRole("button", { name: "azure-production", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "azure-production" });

  await drawer.getByRole("button", { name: "Deregister account" }).click();
  await drawer.getByRole("button", { name: "Deregister account" }).last().click();
  await expect(drawer.getByRole("alert")).toContainText("delete its credentials first");
});

test("on-prem accounts have no credentials", async ({ page }) => {
  await page.getByRole("button", { name: "london-office", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "london-office" });
  await expect(drawer.getByText("On-prem accounts have no credentials")).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Store credentials" })).toHaveCount(0);
});

test("explains missing permissions", async ({ page }) => {
  backend.forbid.push("create");
  await page.getByRole("button", { name: "Register account", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Register account" });
  await dialog.getByLabel("Account name").fill("new-account");
  await dialog.getByLabel("Provider").selectOption("onprem");
  await dialog.getByRole("button", { name: "Register", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("do not have permission");
});
