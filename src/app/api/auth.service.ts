import { Injectable, signal } from "@angular/core";
import { environment } from "../../environments/environment";

interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAt: number;
}

interface PendingLogin {
  state: string;
  verifier: string;
}

const PENDING_KEY = "meshquark.oidc.pending";
const EXPIRY_MARGIN_MS = 30_000;

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomString(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

@Injectable({ providedIn: "root" })
export class AuthService {
  private readonly config = environment.oidc;
  private tokens: TokenSet | null = null;
  private refreshing: Promise<TokenSet> | null = null;

  readonly signedIn = signal(false);
  readonly error = signal("");

  async init(): Promise<void> {
    const params = new URLSearchParams(location.search);
    if (params.has("error")) {
      this.clearCallback();
      this.error.set(params.get("error_description") || params.get("error") || "Sign-in failed.");
      return;
    }
    if (params.has("code")) {
      await this.completeLogin(params);
      return;
    }
    await this.login();
  }

  async login(): Promise<never> {
    const pending: PendingLogin = { state: randomString(), verifier: randomString() };
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    const url = new URL(`${this.config.authority}/protocol/openid-connect/auth`);
    url.search = new URLSearchParams({
      client_id: this.config.clientId,
      response_type: "code",
      scope: this.config.scope,
      redirect_uri: this.redirectUri(),
      state: pending.state,
      code_challenge: await challengeFor(pending.verifier),
      code_challenge_method: "S256",
    }).toString();
    location.assign(url);
    return new Promise<never>(() => {});
  }

  logout(): void {
    const idToken = this.tokens?.idToken;
    this.tokens = null;
    this.signedIn.set(false);
    const url = new URL(`${this.config.authority}/protocol/openid-connect/logout`);
    url.searchParams.set("client_id", this.config.clientId);
    url.searchParams.set("post_logout_redirect_uri", this.redirectUri());
    if (idToken) url.searchParams.set("id_token_hint", idToken);
    location.assign(url);
  }

  async accessToken(): Promise<string> {
    if (!this.tokens) return this.login();
    if (this.tokens.expiresAt - Date.now() > EXPIRY_MARGIN_MS) return this.tokens.accessToken;
    this.refreshing ??= this.refresh().finally(() => (this.refreshing = null));
    return (await this.refreshing).accessToken;
  }

  private redirectUri(): string {
    return `${location.origin}/`;
  }

  private clearCallback(): void {
    history.replaceState(history.state, "", location.pathname);
  }

  private async completeLogin(params: URLSearchParams): Promise<void> {
    const raw = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    const pending: PendingLogin | null = raw ? JSON.parse(raw) : null;
    this.clearCallback();
    if (!pending || pending.state !== params.get("state")) {
      this.error.set("The sign-in response did not match the request. Try again.");
      return;
    }
    try {
      this.tokens = await this.requestTokens({
        grant_type: "authorization_code",
        code: params.get("code")!,
        redirect_uri: this.redirectUri(),
        code_verifier: pending.verifier,
      });
      this.signedIn.set(true);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : "Sign-in failed.");
    }
  }

  private async refresh(): Promise<TokenSet> {
    const refreshToken = this.tokens?.refreshToken;
    if (!refreshToken) return this.login();
    try {
      const next = await this.requestTokens({ grant_type: "refresh_token", refresh_token: refreshToken });
      this.tokens = { ...next, refreshToken: next.refreshToken ?? refreshToken };
      return this.tokens;
    } catch {
      return this.login();
    }
  }

  private async requestTokens(form: Record<string, string>): Promise<TokenSet> {
    const response = await fetch(`${this.config.authority}/protocol/openid-connect/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: this.config.clientId, ...form }),
    });
    if (!response.ok) throw new Error(`The identity provider rejected the request (${response.status}).`);
    const body = await response.json();
    return {
      accessToken: body.access_token,
      refreshToken: body.refresh_token,
      idToken: body.id_token,
      expiresAt: Date.now() + Number(body.expires_in) * 1000,
    };
  }
}
