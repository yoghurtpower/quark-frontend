import { createHash } from "node:crypto";
import { Page, Route } from "@playwright/test";

export interface RecordedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  authorization: string | null;
  body: any;
}

type Json = Record<string, any>;

const NEXT_STATUSES: Record<string, string[]> = {
  open: ["inProgress", "resolved", "withdrawn"],
  pendingApproval: ["withdrawn"],
  approved: ["inProgress", "withdrawn"],
  inProgress: ["open", "resolved", "withdrawn"],
  resolved: ["open", "closed"],
};

export class FakeBackend {
  me: Json = {
    id: "user-alice",
    name: "alice",
    displayName: "Alice Admin",
    email: "alice@meshquark.test",
    tenantId: "",
  };
  accounts: Json[] = [];
  tickets: Json[] = [];
  requests: RecordedRequest[] = [];
  authorizeRequests: URL[] = [];
  tokenRequests: URLSearchParams[] = [];
  logoutRequests: URL[] = [];
  expiresIn = 300;
  healthy = true;
  authError = "";
  testResult: Json = { ok: true };
  failNext: { status: number; body: string } | null = null;
  forbid: string[] = [];
  private nextId = 1;
  private tokens = 0;

  async install(page: Page): Promise<void> {
    await page.route("**/realms/meshquark/protocol/openid-connect/auth*", (route) => this.authorize(route));
    await page.route("**/realms/meshquark/protocol/openid-connect/token", (route) => this.token(route));
    await page.route("**/realms/meshquark/protocol/openid-connect/logout*", (route) => {
      this.logoutRequests.push(new URL(route.request().url()));
      return route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Signed out</h1>" });
    });
    await page.route(
      (url) => ["/health", "/me"].includes(url.pathname) || /^\/(tickets|api\/)/.test(url.pathname),
      (route) => this.api(route),
    );
  }

  requestsTo(method: string, pathPattern: RegExp): RecordedRequest[] {
    return this.requests.filter((request) => request.method === method && pathPattern.test(request.path));
  }

  addAccount(account: Json): Json {
    const created = {
      id: `acc-${this.nextId++}`,
      status: "active",
      createdAt: "2026-12-01T10:00:00Z",
      updatedAt: "2026-12-01T10:00:00Z",
      version: 0,
      ...account,
    };
    this.accounts.push(created);
    return created;
  }

  addTicket(ticket: Json): Json {
    const created = {
      id: `tkt-${this.nextId++}`,
      status: "open",
      priority: "medium",
      requester: "someone-else",
      createdAt: "2026-12-01T10:00:00Z",
      updatedAt: "2026-12-01T10:00:00Z",
      version: 0,
      ...ticket,
    };
    this.tickets.push(created);
    return created;
  }

  private async authorize(route: Route): Promise<void> {
    const url = new URL(route.request().url());
    this.authorizeRequests.push(url);
    const redirect = new URL(url.searchParams.get("redirect_uri")!);
    if (this.authError) redirect.searchParams.set("error", this.authError);
    else redirect.searchParams.set("code", "test-code");
    redirect.searchParams.set("state", url.searchParams.get("state")!);
    await route.fulfill({ status: 302, headers: { location: redirect.toString() } });
  }

  private async token(route: Route): Promise<void> {
    const form = new URLSearchParams(route.request().postData() ?? "");
    this.tokenRequests.push(form);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        access_token: `token-${++this.tokens}`,
        refresh_token: `refresh-${this.tokens}`,
        id_token: "id-token",
        expires_in: this.expiresIn,
      }),
    });
  }

  private reply(route: Route, status: number, body?: unknown): Promise<void> {
    if (typeof body === "string") return route.fulfill({ status, contentType: "text/plain", body: body + "\n" });
    return route.fulfill({
      status,
      contentType: "application/json",
      body: body === undefined ? "" : JSON.stringify(body),
    });
  }

  private async api(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const path = url.pathname;
    const authorization = request.headers()["authorization"] ?? null;
    const recorded: RecordedRequest = {
      method,
      path,
      query: url.searchParams,
      authorization,
      body: request.postData() ? JSON.parse(request.postData()!) : undefined,
    };
    this.requests.push(recorded);

    if (path === "/health") return this.healthy ? this.reply(route, 200, { status: "ok" }) : this.reply(route, 503, "unavailable");
    if (!authorization?.startsWith("Bearer ")) return this.reply(route, 401, "unauthorized");
    if (this.failNext) {
      const { status, body } = this.failNext;
      this.failNext = null;
      return this.reply(route, status, body);
    }
    const action = { GET: "read", POST: "create", PUT: "update", PATCH: "update", DELETE: "delete" }[method] ?? "read";
    if (this.forbid.includes(`${action} ${path}`) || this.forbid.includes(action)) {
      return this.reply(route, 403, `forbidden: ${action} on ${path}`);
    }

    if (path === "/me") return this.reply(route, 200, this.me);
    if (path.startsWith("/tickets")) return this.handleTickets(route, recorded);
    return this.handleAccounts(route, recorded);
  }

  private async handleAccounts(route: Route, req: RecordedRequest): Promise<void> {
    const id = req.path.split("/")[3];
    const account = this.accounts.find((item) => item.id === id);
    const sub = req.path.split("/")[4];

    if (req.path === "/api/accounts" && req.method === "GET") {
      const provider = req.query.get("provider");
      return this.reply(route, 200, this.accounts.filter((item) => !provider || item.provider === provider));
    }
    if (req.path === "/api/accounts" && req.method === "POST") {
      const body = req.body;
      if (!body.name?.trim()) return this.reply(route, 400, "invalid account: name must be 1 to 128 characters");
      if (body.provider === "azure" && !/^[0-9a-f-]{36}$/i.test(body.externalId ?? "")) {
        return this.reply(route, 400, "invalid account: externalId must be an Azure subscription ID (GUID)");
      }
      if (this.accounts.some((item) => item.name === body.name)) {
        return this.reply(route, 409, `create account: account already exists: name "${body.name}" is already used`);
      }
      return this.reply(route, 201, this.addAccount(body));
    }
    if (!account) return this.reply(route, 404, "account not found");

    if (!sub && req.method === "GET") return this.reply(route, 200, account);
    if (!sub && req.method === "PATCH") {
      Object.assign(account, req.body, { version: account.version + 1, updatedAt: "2026-12-02T10:00:00Z" });
      return this.reply(route, 200, account);
    }
    if (!sub && req.method === "DELETE") {
      if (account.credentialRef) return this.reply(route, 409, "account is in use: delete its credentials first");
      this.accounts = this.accounts.filter((item) => item.id !== id);
      return this.reply(route, 204);
    }
    if (sub === "credentials" && req.method === "PUT") {
      if (account.provider === "onprem") return this.reply(route, 400, "invalid credentials: onprem accounts have no credentials");
      const created = !account.credentialRef;
      account.credentialRef = account.credentialRef ?? `file:account-${account.id}-0a1b2c`;
      return this.reply(route, created ? 201 : 200, { credentialRef: account.credentialRef, types: req.body.types });
    }
    if (sub === "credentials" && req.method === "DELETE") {
      if (!account.credentialRef) return this.reply(route, 404, "account has no credentials");
      delete account.credentialRef;
      return this.reply(route, 204);
    }
    if (sub === "credentials" && req.path.endsWith("/test")) {
      if (!account.credentialRef) return this.reply(route, 404, "account has no credentials");
      return this.reply(route, 200, this.testResult);
    }
    return this.reply(route, 404, "not found");
  }

  private async handleTickets(route: Route, req: RecordedRequest): Promise<void> {
    const parts = req.path.split("/");
    const ticket = this.tickets.find((item) => item.id === parts[2]);
    const sub = parts[3];

    if (req.path === "/tickets" && req.method === "GET") {
      const q = req.query;
      return this.reply(
        route,
        200,
        this.tickets.filter(
          (item) =>
            (!q.get("type") || item.type === q.get("type")) &&
            (!q.get("status") || item.status === q.get("status")) &&
            (!q.get("requester") || item.requester === q.get("requester")) &&
            (!q.get("assignee") || item.assignee === q.get("assignee")) &&
            (!q.get("fabric") || item.fabric === q.get("fabric")),
        ),
      );
    }
    if (req.path === "/tickets" && req.method === "POST") {
      const body = req.body;
      if (!body.title?.trim()) return this.reply(route, 400, "invalid ticket: title must be 1 to 200 characters");
      if (body.type === "changeRequest" && !body.details?.justification) {
        return this.reply(route, 400, "invalid ticket: details: justification is required");
      }
      const created = this.addTicket({
        ...body,
        requester: this.me.id,
        status: body.type === "changeRequest" ? "pendingApproval" : "open",
        priority: body.priority ?? "medium",
        approvals: [],
        comments: [],
      });
      return this.reply(route, 201, created);
    }
    if (!ticket) return this.reply(route, 404, "ticket not found");
    const touch = () => Object.assign(ticket, { version: ticket.version + 1, updatedAt: "2026-12-02T10:00:00Z" });

    if (!sub && req.method === "GET") return this.reply(route, 200, ticket);
    if (!sub && req.method === "PATCH") {
      Object.assign(ticket, req.body);
      touch();
      return this.reply(route, 200, ticket);
    }
    if (sub === "assignee") {
      ticket.assignee = req.body.assignee || undefined;
      touch();
      return this.reply(route, 200, ticket);
    }
    if (sub === "status") {
      if (!NEXT_STATUSES[ticket.status]?.includes(req.body.status)) {
        return this.reply(route, 409, `invalid status transition: ${ticket.status} to ${req.body.status}`);
      }
      ticket.status = req.body.status;
      touch();
      return this.reply(route, 200, ticket);
    }
    if (sub === "comments") {
      ticket.comments = [
        ...(ticket.comments ?? []),
        { id: (ticket.comments?.length ?? 0) + 1, author: this.me.id, body: req.body.body, createdAt: "2026-12-02T10:00:00Z" },
      ];
      touch();
      return this.reply(route, 201, ticket);
    }
    if (sub === "decisions") {
      if (ticket.status !== "pendingApproval") return this.reply(route, 409, `invalid status transition: ticket is ${ticket.status}, not pendingApproval`);
      if (!(ticket.approvers ?? []).includes(this.me.id)) return this.reply(route, 403, `not allowed: ${this.me.id} is not an approver of this ticket`);
      ticket.approvals = [
        ...(ticket.approvals ?? []),
        { approver: this.me.id, decision: req.body.decision, reason: req.body.reason, time: "2026-12-02T10:00:00Z" },
      ];
      if (req.body.decision === "deny") ticket.status = "rejected";
      else if (ticket.approvals.length === ticket.approvers.length) ticket.status = "approved";
      touch();
      return this.reply(route, 201, ticket);
    }
    return this.reply(route, 404, "not found");
  }
}

export function challengeOf(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}
