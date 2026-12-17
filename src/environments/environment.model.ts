export interface Environment {
  mode: "mock" | "production";
  apiBaseUrl: string;
  oidc: { authority: string; clientId: string; scope: string };
}
