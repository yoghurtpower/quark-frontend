import { expect, test } from "@playwright/test";
import { FakeBackend } from "./fake-backend";
import { goTo, openApp } from "./helpers";

let backend: FakeBackend;

test.beforeEach(async ({ page }) => {
  backend = new FakeBackend();
  backend.addTicket({ title: "Plan subnets", type: "task", requester: "user-alice", status: "open", description: "Plan the address space" });
  backend.addTicket({
    title: "Open port 443",
    type: "changeRequest",
    requester: "user-bob",
    status: "pendingApproval",
    approvers: ["user-alice", "user-carol"],
    approvals: [],
    comments: [],
    details: { justification: "Monitoring needs access", rollbackPlan: "Close the port" },
    priority: "high",
  });
  backend.addTicket({ title: "Old task", type: "task", requester: "user-alice", status: "closed" });
  await openApp(page, backend);
  await goTo(page, "Tickets");
});

test("lists tickets and sends the filters to the backend", async ({ page }) => {
  await expect(page.getByRole("row")).toHaveCount(4);

  await page.getByLabel("Ticket status").selectOption("pendingApproval");
  await expect(page.getByRole("row")).toHaveCount(2);
  expect(backend.requestsTo("GET", /^\/tickets$/).at(-1)!.query.get("status")).toBe("pendingApproval");

  await page.getByLabel("Ticket status").selectOption("");
  await page.getByLabel("Ticket type").selectOption("task");
  await page.getByRole("button", { name: "Requested by me" }).click();
  await expect(page.getByRole("row")).toHaveCount(3);
  const query = backend.requestsTo("GET", /^\/tickets$/).at(-1)!.query;
  expect(query.get("type")).toBe("task");
  expect(query.get("requester")).toBe("user-alice");

  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByLabel("Ticket type").selectOption("");
  await page.getByRole("textbox", { name: "Search tickets" }).fill("subnets");
  await expect(page.getByRole("row")).toHaveCount(2);
});

test("creates a task and a change request", async ({ page }) => {
  await page.getByRole("button", { name: "Create ticket", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Create ticket" });
  await dialog.getByLabel("Title").fill("Review firewall");
  await dialog.getByLabel("Priority").selectOption("critical");
  await dialog.getByLabel("Tags").fill("team=security");
  await dialog.getByRole("button", { name: "Create ticket", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Review firewall" })).toBeVisible();
  expect(backend.requestsTo("POST", /^\/tickets$/)[0].body).toMatchObject({
    type: "task",
    title: "Review firewall",
    priority: "critical",
    tags: { team: "security" },
  });

  await page.getByRole("button", { name: "Create ticket", exact: true }).click();
  await dialog.getByLabel("Type").selectOption("changeRequest");
  await dialog.getByLabel("Title").fill("Add subnet");
  await dialog.getByLabel("Approvers (user IDs)").fill("user-bob, user-carol");
  await dialog.getByLabel("Justification").fill("Needed for growth");
  await dialog.getByRole("button", { name: "Create ticket", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Add subnet" }).locator(".status")).toHaveText("Pending approval");
  expect(backend.requestsTo("POST", /^\/tickets$/)[1].body).toMatchObject({
    type: "changeRequest",
    approvers: ["user-bob", "user-carol"],
    details: { justification: "Needed for growth" },
  });
});

test("shows the backend validation message when creating fails", async ({ page }) => {
  await page.getByRole("button", { name: "Create ticket", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Create ticket" });
  await dialog.getByRole("button", { name: "Create ticket", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("title must be 1 to 200 characters");
});

test("works a ticket: comment, assign, status, and edit", async ({ page }) => {
  await page.getByRole("button", { name: "Plan subnets", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Plan subnets" });

  await drawer.getByLabel("Add a comment").fill("Started");
  await drawer.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(drawer.getByText("Started")).toBeVisible();

  await drawer.getByRole("button", { name: "Assign to me" }).click();
  await expect(drawer.getByText("Alice Admin (you)").first()).toBeVisible();
  expect(backend.requestsTo("PUT", /assignee$/)[0].body).toEqual({ assignee: "user-alice" });

  await drawer.getByRole("button", { name: "Start work" }).click();
  await expect(drawer.locator(".status").first()).toHaveText("In progress");
  expect(backend.requestsTo("PUT", /status$/)[0].body).toEqual({ status: "inProgress" });

  await drawer.getByRole("button", { name: "Edit", exact: true }).click();
  await drawer.getByLabel("Priority").selectOption("high");
  await drawer.getByRole("button", { name: "Save changes" }).click();
  await expect(drawer.getByText("high").first()).toBeVisible();
  expect(backend.requestsTo("PATCH", /^\/tickets\//)[0].body).toEqual({ priority: "high" });
});

test("a closed ticket can no longer be changed", async ({ page }) => {
  await page.getByRole("button", { name: "Old task", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Old task" });
  await expect(drawer.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "Reopen" })).toHaveCount(0);
});

test("an approver can decide, and sees who has not decided yet", async ({ page }) => {
  await page.getByRole("button", { name: "Open port 443", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Open port 443" });
  await expect(drawer.getByText("Monitoring needs access")).toBeVisible();
  await expect(drawer.getByText("Waiting")).toHaveCount(2);

  await drawer.getByLabel("Reason (optional)").fill("Looks fine");
  await drawer.getByRole("button", { name: "Approve", exact: true }).click();

  await expect(drawer.getByText("Looks fine")).toBeVisible();
  await expect(drawer.getByText("Waiting")).toHaveCount(1);
  await expect(drawer.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
  expect(backend.requestsTo("POST", /decisions$/)[0].body).toEqual({ decision: "approve", reason: "Looks fine" });
});

test("denying a request rejects it", async ({ page }) => {
  await page.getByRole("button", { name: "Open port 443", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Open port 443" });
  await drawer.getByRole("button", { name: "Deny", exact: true }).click();
  await expect(drawer.locator(".status").first()).toHaveText("Rejected");
});

test("only the requester can withdraw and cannot approve their own request", async ({ page }) => {
  backend.addTicket({ title: "My request", type: "changeRequest", requester: "user-alice", status: "pendingApproval", approvers: ["user-bob"], approvals: [], details: { justification: "x" } });
  await page.reload();
  await goTo(page, "Tickets");

  await page.getByRole("button", { name: "Open port 443", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Withdraw" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "My request", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "My request" });
  await expect(drawer.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
  await drawer.getByRole("button", { name: "Withdraw" }).click();
  await expect(drawer.locator(".status").first()).toHaveText("Withdrawn");
});

test("shows the backend message when a status change conflicts", async ({ page }) => {
  await page.getByRole("button", { name: "Plan subnets", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Plan subnets" });
  backend.failNext = { status: 409, body: "invalid status transition: open to resolved" };
  await drawer.getByRole("button", { name: "Mark resolved" }).click();
  await expect(drawer.getByRole("alert")).toContainText("invalid status transition: open to resolved");
});
