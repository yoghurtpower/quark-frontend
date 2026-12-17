# MeshQuark Frontend

An interactive network operations console based on the [domain documentation](docs/README.md). It runs in two modes:

- **Mock mode** (`npm start`): in-memory fixtures, no backend, no sign-in.
- **Production mode** (`npm run start:production`): talks to a running quark-core backend. It signs in through OpenID Connect and shows the accounts, credentials, and tickets the backend serves.

Built with Angular 21 standalone components and signals, Tailwind CSS 4, Angular CDK accessibility utilities, and Lucide icons.

## Run Locally

Use Node.js 22 LTS (22.12 or newer) with npm.

```sh
npm ci
npm start
```

Open http://127.0.0.1:4200. To use a different port:

```sh
npm start -- --port 4201
```

If Node.js was just installed on Windows, restart the terminal so `node` and `npm` are available on PATH.

## Run Against the Backend (Production Mode)

```sh
npm run start:production
```

Open http://127.0.0.1:4200. The app redirects to the identity provider, then calls the API with the access token.

Start the quark-core dev stack first (`docker compose -f dev/compose.yaml up -d keycloak postgres seed`) and run the server as described in quark-core's `CLAUDE.md`. The `admin`/`admin` user can do everything; `user`/`user` can only read. The Keycloak realm must contain the `quark-frontend` client; a Keycloak volume created before that client existed needs `docker compose -f dev/compose.yaml down -v`.

How it connects:

- **Environment.** The `production` Angular configuration swaps `src/environments/environment.ts` for `environment.production.ts`. Edit that file to change the Keycloak authority, client ID, or API base URL. `npm run build` also uses it, so the built bundle is production mode.
- **API calls.** `apiBaseUrl` is empty, so the browser calls the page's own origin. `proxy.conf.js` forwards `/api`, `/tickets`, `/me`, and `/health` to `http://127.0.0.1:8080`; set `QUARK_API_URL` to use another backend. The backend has no CORS support, so a deployment must serve the UI and the API from one origin or add CORS to quark-core.
- **Sign-in.** Authorization code flow with PKCE (`src/app/api/auth.service.ts`). Tokens stay in memory and are refreshed before they expire; reloading the page signs in again through the identity provider's session. A 401 from the API starts a new sign-in.
- **Errors.** `src/app/api/errors.ts` turns 400, 401, 403, 404, 409, 5xx, and network failures into messages. The backend's own message is shown for 400, 404, and 409.

Production mode covers the endpoints quark-core has today:

| Area | Backend endpoints | UI |
| --- | --- | --- |
| Status | `GET /health`, `GET /me` | Backend badge in the top bar, profile menu with sign-out, overview |
| Tickets | `GET/POST /tickets`, `GET/PATCH /tickets/{id}`, `PUT /tickets/{id}/assignee`, `PUT /tickets/{id}/status`, `POST /tickets/{id}/comments`, `POST /tickets/{id}/decisions` | Tickets view: filters, create, detail drawer with edit, assign, status changes, comments, and approve or deny |
| Accounts | `GET/POST /api/accounts`, `GET/PATCH/DELETE /api/accounts/{id}` | Accounts view: filter, register, edit, deregister |
| Credentials | `PUT/DELETE /api/accounts/{id}/credentials`, `POST /api/accounts/{id}/credentials/test` | Credentials panel in the account drawer: store or replace, test connection, remove |

Credentials are write-only. The form clears as soon as it is submitted and nothing the backend returns contains them. Networks, connectivity, address pools, firewall requests, DNS, and activity have no backend yet, so production mode does not show them.

## Mock Workflows

These are available in mock mode (`npm start`) only.

- Fabric overview centered on an interactive environment map, with address utilization and recent activity below.
- Pan, zoom, drag objects, fit the full map, and select nodes or connection edges for contextual actions: view details, highlight relationships, open the resource list, or review network drift.
- The map focuses on networks, hubs, gateways, sites, and their connections. Administrative objects, address pools, DNS resources, and firewall requests remain in their sidebar views. Account, region, and role are available in network popups instead of separate graph nodes.
- Mouse-wheel zoom is pointer-centered and capped to a small step. Node-type colors remain distinct in both themes; borders indicate planned or drifted state, and a neutral grid improves contrast.
- Sidebar views for networks, connectivity, address pools, firewall requests, private DNS, accounts, and activity.
- Top navigation with notifications and a mock user-profile menu.
- Uploaded MeshQuark branding, blue-green tinted surfaces, and a light/dark toggle. The initial theme follows the system; an explicit choice is saved locally.
- Distinct Lucide icons for diagram object types, with a matching legend and theme-aware graph colors.
- Production and development Fabric selection with separate network inventories.
- Network search, status/provider filters, detail drawers, and JSON export.
- Network planning with IPv4 CIDR alignment, pool containment, duplicate-name, and overlap checks. New networks start as `planned` with egress `none`.
- Approval and rejection of single-policy firewall requests. Approval does not apply firewall rules.
- Responsive mobile navigation, scrollable resource tables, touch-enabled graph navigation, a keyboard-accessible object browser, focus-trapped dialogs/popups, and Escape-to-close behavior.

## Build and Test

```sh
npm run build
npx playwright install chromium
npm test
```

The build checks TypeScript and Angular templates strictly. Playwright runs two kinds of tests:

- **Mock mode** (`desktop` and `mobile` projects, `e2e/*.spec.ts`) covers workflows on both desktop and mobile Chromium, including canvas pixel checks, direct node selection, and theme persistence.
- **Production mode** (`production` project, `e2e/production/`) runs the production build against a stubbed identity provider and a stubbed API (`e2e/production/fake-backend.ts`), so it needs no backend. It covers the PKCE sign-in, token refresh, sign-out, and every endpoint the UI uses, including error messages.

Playwright starts a dev server for each mode (port 4200 for mock, 4300 for production) and reuses servers that are already running. Production files are written to `dist/meshquark/browser`.

For a quick branding/theme smoke check during prototyping: `npm test -- --grep "brand themes"`. To run only the production specs: `npx playwright test --project=production`.

## Project Layout

```text
src/main.ts                    Chooses the mock or production root from the environment
src/environments/              Mock and production settings (swapped by the production build)
src/app/app.component.ts       Mock console state and interactions
src/app/app.component.html     Mock shell, resource views, topology, and dialogs
src/app/mock-data.ts           Typed fixture data and IPv4 CIDR parsing
src/app/api/                   Backend client, models, OIDC sign-in, auth interceptor, error messages
src/app/production/            Production shell, overview, tickets, accounts, and credentials views
src/app/icon.component.ts      Lucide icon integration
src/app/theme.service.ts       System preference and persisted theme choice
src/app/environment-diagram.component.ts  Cytoscape map and object action popups
src/styles.css                Tailwind import and shared responsive styles
src/styles-production.css     Styles for the production views
proxy.conf.js                  Dev-server proxy to the backend
e2e/                          Mock-mode Playwright workflows
e2e/production/               Production-mode workflows with a stubbed backend
docs/                         Product and domain documentation
```

## Boundaries

Mock mode is a local, in-memory prototype: refreshing the page resets all changes, the profile is a fictional session, and there is no backend integration. CIDR checks there are mock client-side checks, not a replacement for quark-core validation. Non-network inventories and graph relationships come from seeded fixtures; relationships absent from those fixtures are not inferred.

Production mode shows only what the backend serves today (see the table above). It does no provider discovery, deployment, or firewall-rule application itself; quark-core owns validation and every provider call. Typography uses Google Fonts with local fallbacks.

See [frontend validation](docs/frontend-validation.md) for verification scope and known gaps.
