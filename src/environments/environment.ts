import { Environment } from "./environment.model";

export const environment: Environment = {
  mode: "mock",
  apiBaseUrl: "",
  oidc: {
    authority: "http://localhost:8180/realms/meshquark",
    clientId: "quark-frontend",
    scope: "openid profile email",
  },
};
