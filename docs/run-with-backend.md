# Run the Frontend Against the Backend

How to start MeshQuark with the frontend talking to a real quark-core backend ("production mode"). For the mock UI without a backend, run `npm start` instead.

## What runs

| Piece | Port | Purpose |
| --- | --- | --- |
| Postgres | 5432 | Stores accounts, tickets, and permissions |
| Keycloak | 8180 | Sign-in (OpenID Connect) |
| quark-core server | 8080 | The API the frontend calls |
| Frontend dev server | 4200 | Serves the UI and forwards API calls to the server |

## Prerequisites

- Node.js 22.12 or newer
- Docker
- The `quark-core` repository, with `quark-frontend` inside it or next to it
- Go (see `go.mod` in quark-core), only for option B

## 1. Start the backend

Run these from the root of `quark-core`.

### Option A: everything in Docker (simplest)

```sh
docker compose -f dev/compose.yaml up -d --build --wait
```

This starts Postgres, Keycloak, the server on http://localhost:8080, the worker, and a one-shot job that grants the test users their permissions. Check it:

```sh
curl http://localhost:8080/health
```

### Option B: server from source

Use this when you are changing the backend.

```sh
docker compose -f dev/compose.yaml up -d --wait postgres keycloak
```

Start the server in one terminal. It creates the database tables on startup.

```powershell
# PowerShell
$env:OIDC_DISCOVERY_URL = 'http://localhost:8180/realms/meshquark/.well-known/openid-configuration'
$env:OIDC_AUDIENCE = 'quark-api'
$env:DATABASE_URL = 'postgres://quark:quark@localhost:5432/quark?sslmode=disable'
$env:SECRET_STORE = 'file'
$env:SECRET_STORE_PATH = './.secrets'
$env:SECRET_STORE_KEY = 'ZGV2LW9ubHktc2VjcmV0LXN0b3JlLWtleS0wMDAwMDA='
go run ./cmd/server
```

```sh
# bash
OIDC_DISCOVERY_URL=http://localhost:8180/realms/meshquark/.well-known/openid-configuration \
OIDC_AUDIENCE=quark-api \
DATABASE_URL='postgres://quark:quark@localhost:5432/quark?sslmode=disable' \
SECRET_STORE=file SECRET_STORE_PATH=./.secrets \
SECRET_STORE_KEY=ZGV2LW9ubHktc2VjcmV0LXN0b3JlLWtleS0wMDAwMDA= \
go run ./cmd/server
```

Then, once the server is up, grant the test users their permissions from another terminal:

```sh
docker compose -f dev/compose.yaml up seed
```

## 2. Start the frontend

Run this from `quark-frontend`.

```sh
npm ci
npm run start:production
```

Open **http://127.0.0.1:4200** (use `127.0.0.1`, not `localhost`) and sign in:

| User | Password | Can do |
| --- | --- | --- |
| `admin` | `admin` | Everything |
| `user` | `user` | Read only |

The top bar shows **Backend online** when the server is reachable.

## Stop

Press Ctrl+C in the terminals, then from `quark-core`:

```sh
docker compose -f dev/compose.yaml stop
```

Add `down -v` instead of `stop` to also delete the database and Keycloak data.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Keycloak says "Invalid parameter: redirect_uri" | Your Keycloak volume predates the `quark-frontend` client. Run `docker compose -f dev/compose.yaml down -v` in quark-core and start again. This deletes local dev data. |
| Top bar shows **Backend unreachable** | The server is not running on port 8080. Check `curl http://localhost:8080/health`. To use another address, set `QUARK_API_URL` before `npm run start:production`. |
| "You do not have permission" | You are signed in as `user`, who can only read, or the seed job has not run. Sign in as `admin`, or run `docker compose -f dev/compose.yaml up seed`. |
| Server exits with `SECRET_STORE must be one of` | Option B needs the `SECRET_STORE*` variables shown above. |
| Credentials disappear after a restart in Option A | The Docker secret store lives in memory. Store the credentials again. |

## How the connection works

The frontend calls its own origin. The dev server forwards `/api`, `/tickets`, `/me`, and `/health` to the backend (`proxy.conf.js`), because the backend has no CORS support. Sign-in settings are in `src/environments/environment.production.ts`. See the [README](../README.md#run-against-the-backend-production-mode) for the list of supported endpoints.
