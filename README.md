# MeshQuark Frontend

An interactive mock network operations console based on the [domain documentation](docs/README.md).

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

## Mock Workflows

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

The build checks TypeScript and Angular templates strictly. Playwright covers workflows on both desktop and mobile Chromium, including canvas pixel checks, direct node selection, and theme persistence. It starts the dev server automatically if port 4200 is free and reuses an existing local preview otherwise. Production files are written to `dist/meshquark/browser`.

For a quick branding/theme smoke check during prototyping: `npm test -- --grep "brand themes"`.

## Project Layout

```text
src/app/app.component.ts       Console state and mock interactions
src/app/app.component.html     Shell, resource views, topology, and dialogs
src/app/mock-data.ts           Typed fixture data and IPv4 CIDR parsing
src/app/icon.component.ts      Lucide icon integration
src/app/theme.service.ts       System preference and persisted theme choice
src/app/environment-diagram.component.ts  Cytoscape map and object action popups
src/styles.css                Tailwind import and shared responsive styles
e2e/                          Desktop and mobile Playwright workflows
docs/                         Product and domain documentation
```

## Boundaries

This is a local, in-memory prototype. Refreshing the page resets all changes. The profile is a fictional session, not authentication. There is no backend integration, real provider discovery, cloud deployment, secret handling, or firewall-rule application. CIDR checks are mock client-side checks, not a replacement for quark-core validation. Non-network inventories and graph relationships come from seeded fixtures; relationships absent from those fixtures are not inferred. Typography uses Google Fonts with local fallbacks.

See [frontend validation](docs/frontend-validation.md) for verification scope and known gaps.
