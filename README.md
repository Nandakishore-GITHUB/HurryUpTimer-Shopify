# Helixo Countdown Timer + Analytics

A Shopify app for fixed and evergreen countdown timers with impression analytics. Built with the MERN stack (MongoDB, Express, React, Node), Shopify CLI 3.x, App Bridge, and Polaris.

## Features

- **Timer types**: Fixed (shared end time) and evergreen (per-visitor session via `localStorage`).
- **Targeting**: All products, specific products, or collections (Resource Picker).
- **Storefront**: Theme app extension with a Preact widget; single API fetch; cache headers; CLS-aware layout; urgency styling when under one hour.
- **Admin**: Dashboard with timer status, CRUD, and an analytics modal (totals + last 30 days daily).
- **Security**: Admin timer APIs use the **authenticated Shopify session shop** (not client-supplied `shopDomain`). Impressions verify `timerId` matches `shopDomain` on the timer record.

## Architecture

```mermaid
graph TD
    A[Shopify Storefront] -->|GET widget JSON| B[Express Backend]
    B -->|Query| C[MongoDB]
    A -->|POST impression| B
    D[Admin Embedded App] -->|CRUD + analytics| B
    B -->|OAuth| E[Shopify Admin API]
```

### Assumptions

- Sessions are stored in SQLite via `@shopify/shopify-app-session-storage-sqlite` (see `web/shopify.js`).
- MongoDB holds timer and analytics documents keyed by `shopDomain` from the OAuth session.
- In development, the Vite dev server proxies `/api` to Express; do **not** set `VITE_BACKEND_URL` to `http://localhost` when the app runs in an HTTPS iframe (mixed content).

## API (REST)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | Public | Liveness JSON. |
| `GET` | `/api/auth`, `/api/auth/callback` | OAuth | Install / session. |
| `POST` | `/api/webhooks` | Shopify HMAC | Mandatory webhooks (GDPR stubs in `privacy.js`). |
| `GET` | `/api/widget/:shopDomain/:productId` | Public + rate limit | Active timer JSON for product; `Cache-Control: public, max-age=60`. |
| `POST` | `/api/analytics/impression` | Public + rate limit | Increment impressions; body must match timer’s shop. |
| `GET` | `/api/timers` | Embedded session | List timers for **session shop**. |
| `POST` | `/api/timers` | Embedded session | Create timer for **session shop**. |
| `PUT` | `/api/timers/:id` | Embedded session | Update if owned by **session shop**. |
| `DELETE` | `/api/timers/:id` | Embedded session | Delete if owned by **session shop**. |
| `GET` | `/api/analytics/:timerId` | Embedded session | Daily rows + total for **session shop**. |

### Rate limiting (see `web/middleware/rateLimiter.js`)

- **Widget** (`/api/widget`, public impression): **100 requests per IP per minute**.
- **Admin-mounted routes** (`/api/timers`, `/api/analytics`): **60 requests per IP per minute** (same limiter applies to both; tune if needed).

## Setup

### Prerequisites

- Node.js >= 16 (see `package.json` / `.nvmrc` if present)
- MongoDB (local or Atlas)
- Shopify CLI 3.x

### Environment

Create `web/.env` and `web/frontend/.env`:

```env
# web/.env
MONGODB_URI=your-mongodb-uri
SHOPIFY_API_KEY=your-api-key
SHOPIFY_API_SECRET=your-api-secret
SCOPES=write_products,read_products,read_themes,write_themes
HOST=your-tunnel-host
```

```env
# web/frontend/.env — Vite
VITE_SHOPIFY_API_KEY=your-api-key
# Leave empty in dev so /api is same-origin (Vite proxies to Express):
# VITE_BACKEND_URL=
```

### Install

```bash
npm install
cd web && npm install
cd frontend && npm install
```

### Run

```bash
npm run dev
```

(From repo root: Shopify CLI runs backend + frontend + tunnel.)

### Lint & test

```bash
cd web && npm run lint
cd web && npm test
```

## Tests

- `web/tests/timerHelper.test.js` — timer status, evergreen math, resolution.
- `web/tests/timersRoute.test.js` — CRUD + session shop behavior.
- `web/tests/analyticsRoute.test.js` — impressions + GET analytics.

## Performance & security notes

- **Widget bundle**: Target is small gzipped; measure with your build pipeline.
- **API latency**: Request timing logs warn when a route exceeds 200ms (`web/index.js`).
- **Webhooks**: Shopify verifies webhook signatures. **GDPR handlers** in `privacy.js` are stubs; extend them for production compliance.
- **XSS**: User text fields are sanitized with `sanitize-html` on the server.

## Deliverables (HR / sample project)

- **Loom video** (10–15 min) and **clean git history** are process deliverables; they are not in this repository.

---

Built for Helixo.
