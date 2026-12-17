import { expect, test } from "@playwright/test";
import { challengeOf, FakeBackend } from "./fake-backend";
import { openApp } from "./helpers";

test("signs in with PKCE and sends the access token to the API", async ({ page }) => {
  const backend = new FakeBackend();
  await openApp(page, backend);

  expect(backend.authorizeRequests).toHaveLength(1);
  const authorize = backend.authorizeRequests[0].searchParams;
  const origin = new URL(page.url()).origin;
  expect(authorize.get("client_id")).toBe("quark-frontend");
  expect(authorize.get("response_type")).toBe("code");
  expect(authorize.get("code_challenge_method")).toBe("S256");
  expect(authorize.get("redirect_uri")).toBe(`${origin}/`);

  const token = backend.tokenRequests[0];
  expect(token.get("grant_type")).toBe("authorization_code");
  expect(token.get("code")).toBe("test-code");
  expect(challengeOf(token.get("code_verifier")!)).toBe(authorize.get("code_challenge"));

  expect(page.url()).toBe(`${origin}/`);
  await expect(page.getByRole("button", { name: "Profile" })).toContainText("Alice Admin");
  expect(backend.requestsTo("GET", /^\/me$/)[0].authorization).toBe("Bearer token-1");
  expect(backend.requestsTo("GET", /^\/health$/)[0].authorization).toBeNull();
});

test("refreshes an expiring access token", async ({ page }) => {
  const backend = new FakeBackend();
  backend.expiresIn = 1;
  await openApp(page, backend);

  await expect
    .poll(() => backend.tokenRequests.some((form) => form.get("grant_type") === "refresh_token" && form.get("refresh_token") === "refresh-1"))
    .toBe(true);
  expect(backend.requestsTo("GET", /^\/me$/)[0].authorization).toBe("Bearer token-2");
  await expect(page.getByRole("button", { name: "Profile" })).toContainText("Alice Admin");
});

test("shows a sign-in error and lets the user retry", async ({ page }) => {
  const backend = new FakeBackend();
  backend.authError = "access_denied";
  await backend.install(page);
  await page.goto("/");

  await expect(page.getByRole("alert")).toContainText("access_denied");
  backend.authError = "";
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
});

test("signs in again when the backend rejects the token", async ({ page }) => {
  const backend = new FakeBackend();
  await openApp(page, backend);
  backend.failNext = { status: 401, body: "unauthorized" };

  await page.getByRole("complementary", { name: "Main navigation" }).getByRole("button", { name: "Tickets", exact: true }).click();

  await expect.poll(() => backend.authorizeRequests.length).toBe(2);
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
});

test("signing out ends the identity provider session", async ({ page }) => {
  const backend = new FakeBackend();
  await openApp(page, backend);
  const origin = new URL(page.url()).origin;

  await page.getByRole("button", { name: "Profile" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page.getByRole("heading", { name: "Signed out" })).toBeVisible();
  const logout = backend.logoutRequests[0].searchParams;
  expect(logout.get("id_token_hint")).toBe("id-token");
  expect(logout.get("client_id")).toBe("quark-frontend");
  expect(logout.get("post_logout_redirect_uri")).toBe(`${origin}/`);
});
