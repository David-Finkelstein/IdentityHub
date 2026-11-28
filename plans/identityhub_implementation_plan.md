# IdentityHub – NHI Jira Integration (Full-Stack Implementation Plan)

## 1. Architecture & Tech Stack Overview

To ensure a frictionless local setup, clean separation of concerns, and production-grade security practices, the project will be structured as a TypeScript monorepo.

### Tech Stack

* **Backend:** NestJS (TypeScript), Prisma ORM, PostgreSQL (via Docker Compose).

  * **Validation:** `class-validator` & `class-transformer` (global `ValidationPipe`).

  * **Security:** `argon2` or `bcrypt` (password & API key hashing), Node `crypto` AES-256-GCM (encrypting Jira credentials at rest), HTTP-only `SameSite=Lax` JWT cookies.

  * **Docs:** `@nestjs/swagger` for interactive REST API documentation.

  * **Testing:** Jest + Supertest (unit & HTTP integration tests with mocked Jira API).

* **Frontend:** React 18+ (Vite + TypeScript), Tailwind CSS.

  * **Server State & Caching:** TanStack Query (`@tanstack/react-query`) — ideal for managing skeleton states, background refreshes, and keeping stale data visible on error.

  * **Forms & Validation:** React Hook Form + Zod.

  * **Icons & UI Primitives:** Lucide React + lightweight accessible components (e.g., Radix UI / shadcn-style primitives).

  * **Testing:** Vitest + React Testing Library + MSW (Mock Service Worker).

* **Infrastructure:** `docker-compose.yml` spinning up PostgreSQL (and optionally the full stack) with a single command.

### Monorepo Directory Structure

```
identityhub-jira-poc/
├── docker-compose.yml          # PostgreSQL + optional app services
├── README.md                   # Setup instructions, architecture & trade-offs
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # DB models & relations
│   │   └── seed.ts             # Optional demo users for quick multi-tenant testing
│   ├── test/                   # Supertest integration / E2E specs
│   └── src/
│       ├── auth/               # Login, Logout, Register, JWT Cookie Guard
│       ├── users/              # User management
│       ├── crypto/             # AES-256-GCM encryption service for Jira tokens
│       ├── jira/               # Jira REST API v3 client, connection setup, project fetching
│       ├── tickets/            # UI ticket creation, listing, sorting, pagination, live status sync
│       ├── api-keys/           # API key generation, listing, revocation (UI) & ApiKeyGuard
│       ├── public-api/         # External REST API (/api/v1/tickets) for scanners/CI-CD
│       ├── blog-digest/        # [Bonus] NHI Blog Digest automation service & CLI/Cron trigger
│       └── common/             # Global exception filters, custom decorators (@CurrentUser)
└── frontend/
    └── src/
        ├── api/                # Axios/Fetch client + typed API functions
        ├── hooks/              # TanStack Query hooks (useTickets, useProjects, useAuth)
        ├── components/
        │   ├── layout/         # Navbar, User menu, Jira connection status badge
        │   ├── jira/           # Jira connection modal/settings form
        │   ├── tickets/        # CreateTicketForm, RecentTicketsTable, SkeletonRows, StaleBanner
        │   └── api-keys/       # API key management modal/drawer for external REST API testing
        ├── pages/              # LoginPage, RegisterPage, DashboardPage
        └── test/               # Vitest setup, MSW handlers & test utilities

```

## 2. Database Schema (Prisma)

Every user-owned record is strictly scoped by `userId` to enforce multi-tenancy and prevent cross-user data leakage.

```
// backend/prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Severity {
  CRITICAL
  HIGH
  MEDIUM
  LOW
}

model User {
  id              String           @id @default(uuid())
  email           String           @unique
  passwordHash    String
  name            String?
  createdAt       DateTime         @default(now())
  updatedAt       DateTime         @updatedAt

  jiraIntegration JiraIntegration?
  tickets         Ticket[]
  apiKeys         ApiKey[]
}

model JiraIntegration {
  id                  String   @id @default(uuid())
  userId              String   @unique
  user                User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  siteUrl             String   // e.g., "https://your-domain.atlassian.net"
  jiraEmail           String   // Atlassian account email
  encryptedApiToken   String   // AES-256-GCM encrypted token (iv:authTag:ciphertext)
  defaultProjectKey   String?  // Optional saved preference
  
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
}

model Ticket {
  id              String   @id @default(uuid())
  userId          String
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  jiraIssueId     String   // Jira internal ID
  jiraIssueKey    String   // e.g., "SEC-42"
  jiraProjectKey  String   // e.g., "SEC"
  jiraUrl         String   // Direct link to issue in Jira
  
  title           String

  severity        Severity @default(MEDIUM)
  status          String   @default("To Do") // Cached & refreshed from Jira API
  
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  @@index([userId, jiraProjectKey, createdAt(sort: Desc)])
}

model ApiKey {
  id          String    @id @default(uuid())
  userId      String
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  name        String    // e.g., "GitHub Actions Scanner"
  keyPrefix   String    // First 8 chars (e.g., "ih_live_") for UI identification
  keyHash     String    @unique // SHA-256 hash of full API key
  lastUsedAt  DateTime?
  revokedAt   DateTime?
  createdAt   DateTime  @default(now())

  @@index([userId])
}

// [Bonus] Prevent duplicate tickets for the same blog post
model BlogDigestLog {
  id            String   @id @default(uuid())
  postUrl       String   @unique
  postTitle     String
  jiraIssueKey  String
  createdAt     DateTime @default(now())
}

```

## 3. Security & Multi-Tenancy Design

1. **Authentication & Session Management:**

   * Passwords hashed using `bcrypt` (cost factor 12) or `argon2`.

   * Sessions use signed JWTs stored in **HTTP-only, Secure (in prod), `SameSite=Lax` cookies** to mitigate XSS token theft.

   * Logout clears the auth cookie immediately.

2. **Multi-Tenancy Isolation:**

   * All authenticated endpoints extract `userId` exclusively from the verified JWT/API Key guard (never from request body/query params).

   * All Prisma queries include `where: { userId }` so concurrent users never view, modify, or interfere with another user's Jira workspace or tickets.

3. **Jira Credential Management:**

   * Jira API tokens are **encrypted at rest** using AES-256-GCM with a server-side `ENCRYPTION_KEY` from environment variables.

   * Raw tokens are never returned to the frontend after saving (only connection status, `siteUrl`, and `jiraEmail` are returned).

   * *Design Decision to Document:* Using Atlassian API Tokens + Email + Site URL provides a zero-friction setup for reviewers with a free Atlassian Cloud account (no Atlassian Developer Console app registration required). Mention OAuth 2.0 (3LO) as the recommended production upgrade path.

4. **External REST API Key Security:**

   * Keys are generated with cryptographically secure random bytes (`ih_live_<32_bytes_hex>`).

   * Shown to the user **only once** upon creation; only the SHA-256 hash is stored in the database.

   * Validated via constant-time lookup on the hash via `X-API-Key` header.

## 4. Backend Implementation Plan (NestJS)

### Module Breakdown & Endpoints

#### 1. `AuthModule` (`/api/auth`)

* `POST /api/auth/register` — Create account, hash password, set auth cookie.

* `POST /api/auth/login` — Validate credentials, set auth cookie.

* `POST /api/auth/logout` — Clear auth cookie.

* `GET /api/auth/me` — Return current user profile & boolean `hasJiraIntegration`.

#### 2. `JiraModule` (`/api/jira`)

* `POST /api/jira/connect` — Accepts `{ siteUrl, jiraEmail, apiToken }`.

  * **Validation:** Calls Jira `GET /rest/api/3/myself` to verify credentials before saving. Returns a clear 400/401 error if credentials or URL are invalid.

  * Encrypts token and upserts `JiraIntegration`.

* `DELETE /api/jira/disconnect` — Removes stored Jira integration for the current user.

* `GET /api/jira/projects` — Proxies Jira `GET /rest/api/3/project/search` using the user's decrypted token to populate the project selector dropdown.

* **Jira API v3 Payload Mapping:**

  * Converts plain-text description to Atlassian Document Format (ADF).

  * Maps `Severity` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) to Jira `priority` (e.g., Highest, High, Medium, Low) with a safe fallback if the target Jira project doesn't expose the priority field on its create screen, plus adds labels `["identityhub", "nhi-finding", "severity-<level>"]`.

#### 3. `TicketsModule` (`/api/tickets`)

* `POST /api/tickets` — Creates a ticket in Jira via `POST /rest/api/3/issue`, then persists the record in Prisma `Ticket` table.

  * Input: `{ projectKey, title, description, severity }`.

  * Returns the created ticket including the clickable `jiraUrl`.

* `GET /api/tickets` — Lists tickets created from IdentityHub for the selected project.

  * Query Params: `projectKey` (required), `page` (default `1`), `limit` (default `10`), `sortBy` (`createdAt` | `severity` | `status`), `sortOrder` (`asc` | `desc`).

  * **Live Status Sync:** Fetches the paginated ticket keys from Prisma, queries Jira (`POST /rest/api/3/search/jql` with `issuekey in (...)` and `fields=status`) to get up-to-date Jira statuses (`To Do`, `In Progress`, `Done`), updates the local cache, and returns `{ items, total, page, limit }`.

  * *Graceful Degradation:* If Jira is temporarily unreachable during a status sync, return a clear error status (e.g., `502 Bad Gateway` with a structured message) so the frontend can trigger the **"Last list stays, marked stale"** UX state.

#### 4. `ApiKeysModule` (`/api/api-keys`)

* `GET /api/api-keys` — List user's active API keys (name, prefix, lastUsedAt, createdAt).

* `POST /api/api-keys` — Generate a new API key (returns plaintext key once).

* `DELETE /api/api-keys/:id` — Revoke an API key.

#### 5. `PublicApiModule` (`/api/v1/tickets`)

* Protected by `ApiKeyGuard` (`X-API-Key` header).

* `POST /api/v1/tickets` — Programmatic ticket creation for scanners & CI/CD.

  * Input DTO: `{ projectKey: string, title: string, description: string, severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' }`.

  * Strict validation with clear `400 Bad Request` field-level errors.

  * Returns `201 Created` with `{ id, jiraIssueKey, jiraUrl, title, severity, status, createdAt }`.

  * Proper status codes: `401` (invalid/missing API key), `412` (Jira not configured for this account), `404` (Jira project not found), `502` (Jira API failure).

## 5. Frontend Implementation Plan (React)

### Key Views & Components

1. **Authentication Pages (`/login`, `/register`)**

   * Clean, minimal auth forms with inline validation and clear error banners (e.g., "Invalid email or password").

2. **Jira Integration Setup (Banner / Settings Modal)**

   * If the user hasn't connected Jira yet, display a clear onboarding card guiding them to enter their Atlassian Site URL, Email, and API Token (with a direct link to Atlassian's API token creation page).

   * Once connected, show a green "Connected to `<site>`" pill in the header with an option to reconfigure or disconnect.

3. **Create NHI Finding Form**

   * **Project Selector:** Searchable dropdown populated from `GET /api/jira/projects` (also allows typing a project key if needed). Selecting a project scopes both ticket creation and the Recent Tickets table.

   * **Fields:**

     * Title (Summary) — placeholder: `"Stale Service Account: svc-deploy-prod"`

     * Severity — segmented control or select (`Critical`, `High`, `Medium`, `Low`)

     * Description — textarea for finding details

   * **UX Details:** Submit button shows loading state; on success, displays a toast with a direct "Open in Jira" link, resets the form, and invalidates the tickets query so the new ticket immediately appears at the top of the table.

4. **Recent Tickets View (Matching the Mockup Spec)**

   * **Header:** `Recent tickets · NHI Findings` + `Refresh` button (with spin animation while refetching).

   * **Table Columns:**

     * `Severity` (sortable) — Color-coded pill badges (`Critical` = red, `High` = amber/yellow, `Medium` = neutral/gray, `Low` = blue/slate).

     * `Title` — Bold clickable link opening `ticket.jiraUrl` in a new tab (`target="_blank" rel="noopener noreferrer"`).

     * `Created` (sortable, default newest first) — Relative timestamps (`3 minutes ago`, `2 hours ago`, `Yesterday`) with exact timestamp on hover tooltip.

     * `Status` (sortable) — Rounded pill badge (`To Do`, `In Progress`, `Done`).

   * **Footer / Pagination:**

     * Left: `Rows 1–10 of 27 · sorted by Created, newest first`

     * Right: `Previous` and `Next` buttons (properly disabled at boundaries).

   * **Required Non-Happy-Path States (Critical Evaluation Area):**

     * **Loading State:** Render **skeleton rows** (shimmering placeholder pills and bars matching the table layout) — *never* a centered spinner.

     * **Empty State:** Friendly empty illustration/message: `"No tickets yet for this project"` with a CTA button/arrow that focuses the Title input in the Create Ticket form.

     * **Error State (Stale Data Pattern):** Configure TanStack Query (`placeholderData: keepPreviousData` / retaining cached `data` on refetch failure). When a refresh or fetch fails while data exists, **keep the last successful list visible**, dim slightly or attach a `"Stale · Failed to refresh from Jira"` warning banner with a `Retry` button and meaningful error reason.

5. **API Keys Modal/Drawer (Product Thinking Polish)**

   * Accessible from the header ("API Keys") so reviewers can generate an API key and immediately test `POST /api/v1/tickets` via `curl` or Swagger without touching the database.

## 6. Bonus Challenge: "NHI Blog Digest" Automation

Designed as an external backend job (no UI required) inside `backend/src/blog-digest/`:

1. **Fetcher Service:** Fetches `https://www.oasis.security/blog` (via RSS feed if available, or HTML parsing with `cheerio`) to extract the most recent blog post's title, URL, and article body.

2. **Deduplication:** Checks `BlogDigestLog` in Prisma by `postUrl`. If already processed, exits gracefully without creating a duplicate Jira ticket.

3. **AI Summarizer Service:** Calls an LLM API (e.g., Gemini or OpenAI API via `LLM_API_KEY` env var) with a concise system prompt to generate a structured 3–5 bullet summary of the NHI blog post.

4. **Jira Ticket Creation:** Uses the existing `JiraService` (configured with a target user/project from env vars) to create a Jira ticket with the blog post title, the AI summary, and a link to the original post, then logs it in `BlogDigestLog`.

5. **Triggers:**

   * **Scheduled:** `@Cron(CronExpression.EVERY_DAY_AT_9AM)` via `@nestjs/schedule` (toggleable via `ENABLE_BLOG_DIGEST_CRON=true`).

   * **Manual CLI Command:** `npm run digest:run` (standalone NestJS application context script) so reviewers can trigger and verify it instantly.

## 7. Testing & Coverage Strategy

Testing should focus on high-signal areas that directly verify the assessment criteria: **security/multi-tenancy**, **external API contract**, and **non-happy-path UI states**.

### Backend Tests (Jest + Supertest)

1. **Unit Tests (`*.spec.ts`)**

   * **`CryptoService`:** Round-trip AES-256-GCM encryption/decryption, unique IV generation per call, and rejection of tampered ciphertext or auth tags.

   * **`ApiKeyGuard`:** Accepts valid active `X-API-Key`, updates `lastUsedAt`, and rejects missing, malformed, unknown, or revoked keys with `401`.

   * **`JiraService`:** ADF payload construction, severity-to-priority mapping (including fallback when Jira rejects priority), and clear error mapping for Jira `401`/`404`/`429`/`5xx` responses.

   * **`TicketsService`:** Query pagination (`page`/`limit`), sorting (`createdAt`, `severity`, `status`), live status sync updates, and strict `userId` scoping.

   * **`BlogDigestService` (Bonus):** HTML/RSS parsing with mocked HTTP responses, LLM summarizer call, and deduplication check against `BlogDigestLog` (ensuring re-runs don't create duplicate Jira tickets).

2. **Integration / HTTP Tests (`backend/test/*.e2e-spec.ts` with Supertest)**

   * Uses a test database (or isolated Prisma schema) with the Jira HTTP client mocked so tests run fast and deterministically without hitting live Atlassian servers.

   * **Auth Flow:** Register → Login (verifies `Set-Cookie` has `HttpOnly` & `SameSite`) → `/api/auth/me` → Logout (cookie cleared) → rejected `401`.

   * **Multi-Tenancy Isolation:** Register User A and User B; User A connects Jira and creates tickets; verify User B receives empty lists, cannot see User A's Jira integration, and cannot revoke User A's API keys.

   * **External REST API (`POST /api/v1/tickets`):**

     * `201 Created` with valid API key & payload.

     * `401 Unauthorized` with missing, invalid, or revoked API key.

     * `400 Bad Request` with invalid/missing fields (verifying structured validation errors).

     * `412 Precondition Failed` when the API key owner has no Jira integration configured.

     * `502 Bad Gateway` when Jira returns an upstream error.

### Frontend Tests (Vitest + React Testing Library + MSW)

1. **Recent Tickets Table (`RecentTicketsTable.test.tsx`)**

   * **Loading State:** Renders skeleton rows matching the table structure and asserts no spinner is rendered.

   * **Empty State:** Displays empty message and verifies clicking the CTA focuses the Create Ticket form's title input.

   * **Success State:** Renders severity badges, clickable ticket titles with `target="_blank"` & `rel="noopener noreferrer"`, relative timestamps, status pills, and pagination summary (`Rows 1–10 of 27`).

   * **Error / Stale State:** Loads initial tickets via MSW, simulates a `502` failure on `Refresh`, and asserts the **previous ticket rows remain visible** alongside the stale warning banner and working `Retry` button.

   * **Sorting & Pagination:** Clicking column headers and `Next`/`Previous` triggers correctly parameterized API requests.

2. **Create Ticket Form (`CreateTicketForm.test.tsx`)**

   * Client-side validation for required fields (project, title, description).

   * Disabled submit button with loading indicator during in-flight request.

   * Clears form, shows success toast with Jira link, and triggers ticket list refetch on `201`.

   * Displays meaningful inline error message on API failure without losing user input.

3. **Auth & Jira Connection Flows (`JiraConnectForm.test.tsx`, `LoginPage.test.tsx`)**

   * Displays clear error feedback when Jira credential verification fails (`401`/`400`).

   * Redirects unauthenticated users to `/login` and preserves clean state on logout.

### Coverage Targets & Scripts

* **Target:** Aim for **≥ 80% line/branch coverage** on core business logic (`crypto`, `auth`, `api-keys`, `tickets`, `public-api`, and key UI components) rather than chasing 100% on boilerplate bootstrap files.

* **Root/Workspace Scripts:**

  * `npm run test` — Run all backend and frontend unit/component tests.

  * `npm run test:cov` — Generate coverage reports (`jest --coverage` and `vitest run --coverage` using `@vitest/coverage-v8`).

  * `npm run test:e2e` — Run backend Supertest integration suite.

## 8. Commit-Sized Task Checklist

Work top to bottom. **Each task is one commit.** Finish a task (code, its tests, and a green run of those tests) before starting the next one that depends on it. Suggested commit subjects are below; keep the body to why the slice exists.

```mermaid
flowchart TD
  T01[T01 Monorepo Postgres and app scaffolds] --> T04[T04 Prisma schema migration seed]
  T04 --> T05[T05 CryptoService]
  T01 --> T06[T06 Validation CORS exceptions]
  T05 --> T07[T07 Cookie auth]
  T06 --> T07
  T07 --> T08[T08 Jira connect]
  T08 --> T09[T09 Jira projects]
  T08 --> T10[T10 Jira issue create]
  T10 --> T11[T11 Tickets create and list]
  T09 --> T11
  T11 --> T12[T12 Live status sync]
  T12 --> T13[T13 Multi-tenancy tests]
  T07 --> T14[T14 API keys and guard]
  T10 --> T15[T15 Public API and Swagger]
  T14 --> T15
  T13 --> T15
  T01 --> T16[T16 Frontend shell]
  T07 --> T16
  T16 --> T17[T17 Login and register]
  T16 --> T18[T18 Jira connection UI]
  T08 --> T18
  T16 --> T19[T19 Create ticket form]
  T11 --> T19
  T09 --> T19
  T16 --> T20[T20 Recent tickets table]
  T12 --> T20
  T19 --> T21[T21 Loading empty stale states]
  T20 --> T21
  T16 --> T22[T22 API keys drawer]
  T14 --> T22
  T10 --> T23[T23 Blog digest core]
  T04 --> T23
  T23 --> T24[T24 Digest cron and CLI]
  T15 --> T25[T25 README tests and coverage]
  T21 --> T25
  T22 --> T25
  T24 --> T25
```

### Phase 1 — Scaffolding and database

* [x] **T01 — Monorepo, Postgres, NestJS backend, and Vite frontend scaffolds**

  * **Commit:** `chore: scaffold monorepo, Postgres, backend, and frontend`
  * **Depends on:** —
  * **Scope:**
    * Root workspace `package.json`, `.gitignore`, `docker-compose.yml` (PostgreSQL), root and app `.env.example` (`DATABASE_URL`, `JWT_SECRET`, `ENCRYPTION_KEY`). Stub `README.md` with the one-command Postgres startup only.
    * `backend/` NestJS app (TypeScript, Jest, Supertest wired). Health route so the process boots. Prisma client dependency installed; schema comes in T04.
    * `frontend/` with Vite, React 18, TypeScript, Tailwind, Vitest, React Testing Library, and MSW installed. App shell renders a placeholder page. No feature UI yet.
  * **Done when:** `docker compose up -d` starts Postgres and env templates list every secret later tasks read; `npm run start:dev` in `backend/` boots and `npm test` runs an empty or smoke suite there; `npm run dev` in `frontend/` serves the placeholder and `npm test` runs in `frontend/`.

* [x] **T04 — Prisma schema, migration, and seed**

  * **Commit:** `feat: add Prisma schema, initial migration, and demo users`
  * **Depends on:** T01
  * **Scope:** `backend/prisma/schema.prisma` as specified in section 2 (`User`, `JiraIntegration`, `Ticket`, `ApiKey`, `BlogDigestLog`, `Severity`). Initial migration. `seed.ts` with two demo accounts for multi-tenant checks.
  * **Done when:** Migration applies against the Compose database and seed creates both users.

### Phase 2 — Auth and security foundation

* [x] **T05 — AES-256-GCM crypto service**

  * **Commit:** `feat: encrypt secrets at rest with AES-256-GCM`
  * **Depends on:** T04
  * **Scope:** `backend/src/crypto/`. Encrypt and decrypt using `ENCRYPTION_KEY`. Unique IV per call. Ciphertext format `iv:authTag:ciphertext`.
  * **Done when:** Unit tests cover round-trip, unique IVs, and rejection of tampered ciphertext or auth tags.

* [x] **T06 — Global validation, CORS, and exception filter**

  * **Commit:** `feat: add global validation, CORS, and exception filter`
  * **Depends on:** T01
  * **Scope:** Global `ValidationPipe` (`class-validator` / `class-transformer`), CORS with `credentials: true`, and a filter that returns structured field errors for `400`.
  * **Done when:** An invalid body returns field-level `400` JSON and credentialed browser origins are allowed.

* [x] **T07 — Cookie auth**

  * **Commit:** `feat: add register, login, logout, and current-user cookie auth`
  * **Depends on:** T05, T06
  * **Scope:** `AuthModule` at `/api/auth`: `POST register`, `POST login`, `POST logout`, `GET me` (profile plus `hasJiraIntegration`). Passwords hashed with bcrypt cost 12 or argon2. Signed JWT in an HTTP-only, `SameSite=Lax` cookie (`Secure` in production). Logout clears the cookie. `@CurrentUser()` reads `userId` only from the verified token.
  * **Done when:** Supertest covers register → login (`Set-Cookie` has `HttpOnly` and `SameSite`) → `/api/auth/me` → logout (cookie cleared) → `401`.

### Phase 3 — Jira integration and tickets

* [x] **T08 — Jira connect and disconnect**

  * **Commit:** `feat: connect and disconnect a user's Jira site`
  * **Depends on:** T07
  * **Scope:** `POST /api/jira/connect` with `{ siteUrl, jiraEmail, apiToken }`. Verify via Jira `GET /rest/api/3/myself` before save; `400`/`401` on bad URL or credentials. Encrypt the token and upsert `JiraIntegration`. `DELETE /api/jira/disconnect`. Responses expose connection status, `siteUrl`, and `jiraEmail` only.
  * **Done when:** Invalid credentials are rejected before write, a valid connect round-trips through encryption, and disconnect removes the row for the current user only.

* [x] **T09 — Jira project search**

  * **Commit:** `feat: list Jira projects for the connected user`
  * **Depends on:** T08
  * **Scope:** `GET /api/jira/projects` proxies `GET /rest/api/3/project/search` with the decrypted token.
  * **Done when:** The endpoint returns projects for the caller and `412` (or the plan's clear error) when Jira is not connected.

* [x] **T10 — Jira issue creation**

  * **Commit:** `feat: create Jira issues with ADF and severity mapping`
  * **Depends on:** T08
  * **Scope:** `JiraService` create-issue path. Plain text → Atlassian Document Format. `Severity` maps to Jira priority (Highest / High / Medium / Low) with a fallback when the create screen has no priority field. Labels `identityhub`, `nhi-finding`, `severity-<level>`. Map Jira `401` / `404` / `429` / `5xx` to clear application errors.
  * **Done when:** Unit tests cover ADF shape, priority mapping, the priority fallback, and those four upstream error mappings. HTTP client is mocked.

* [x] **T11 — Ticket create and list**

  * **Commit:** `feat: create tickets and list them with sort and pagination`
  * **Depends on:** T09, T10
  * **Scope:** `POST /api/tickets` with `{ projectKey, title, description, severity }` creates the Jira issue, then stores `Ticket` (including `jiraUrl`). `GET /api/tickets` requires `projectKey` and supports `page` (default 1), `limit` (default 10), `sortBy` (`createdAt` | `severity` | `status`), `sortOrder` (`asc` | `desc`). Every query filters `userId` from the guard.
  * **Done when:** Unit tests cover pagination, each sort field, and a second user seeing none of the first user's rows. Status still comes from the local cache (live sync is T12).

* [x] **T12 — Live Jira status sync**

  * **Commit:** `feat: refresh ticket status from Jira on list`
  * **Depends on:** T11
  * **Scope:** On `GET /api/tickets`, load the page of keys from Prisma, then `POST /rest/api/3/search/jql` with `issuekey in (...)` and `fields=status`. Update the cached `status` (`To Do`, `In Progress`, `Done`) and return `{ items, total, page, limit }`. If Jira is unreachable, respond `502` with a structured message so the UI can keep the last list and mark it stale.
  * **Done when:** Unit tests show statuses written back on success and a structured `502` on upstream failure, with no cross-user updates.

* [x] **T13 — Multi-tenancy isolation tests**

  * **Commit:** `test: isolate Jira data and tickets per user`
  * **Depends on:** T12
  * **Scope:** `backend/test/` Supertest. Jira HTTP client mocked. Register User A and User B. User A connects Jira and creates tickets. User B gets empty lists and cannot read A's integration.
  * **Done when:** The suite fails if any query drops the `userId` predicate. API-key revocation isolation is asserted again in T15 once keys exist.

### Phase 4 — External REST API and API keys

* [x] **T14 — API keys and guard**

  * **Commit:** `feat: issue, list, and revoke API keys`
  * **Depends on:** T07
  * **Scope:** `GET /api/api-keys`, `POST /api/api-keys`, `DELETE /api/api-keys/:id`. Generate `ih_live_<32_bytes_hex>`, return plaintext once, store SHA-256 in `keyHash` and an 8-character `keyPrefix`. `ApiKeyGuard` reads `X-API-Key`, compares the hash in constant time, updates `lastUsedAt`, and rejects missing, malformed, unknown, or revoked keys with `401`. List returns name, prefix, `lastUsedAt`, `createdAt` for active keys only.
  * **Done when:** Guard unit tests cover accept, `lastUsedAt` update, and each rejection case. A user cannot revoke another user's key (covered here or extended in T15).

* [x] **T15 — Public ticket API and Swagger**

  * **Commit:** `feat: add the API-key ticket endpoint and OpenAPI docs`
  * **Depends on:** T10, T13, T14
  * **Scope:** `POST /api/v1/tickets` behind `ApiKeyGuard`. Body `{ projectKey, title, description, severity? }` with strict validation. `201` returns `{ id, jiraIssueKey, jiraUrl, title, severity, status, createdAt }`. Status codes: `401` missing/invalid/revoked key, `400` field errors, `412` owner has no Jira integration, `404` project not found, `502` Jira failure. Swagger UI at `/api/docs`.
  * **Done when:** Supertest covers `201`, `400`, `401`, `412`, `404`, and `502` with the Jira client mocked.

### Phase 5 — Frontend

* [x] **T16 — Frontend shell**

  * **Commit:** `feat: add the API client, query cache, and app shell`
  * **Depends on:** T01, T07
  * **Scope:** `frontend/src/api/` typed client (credentials included), TanStack Query provider, auth session hook against `GET /api/auth/me`, route guard sending anonymous users to `/login`, layout frame (navbar slot, user menu slot). No feature forms yet.
  * **Done when:** An authenticated session stays on the dashboard route and a missing session lands on `/login`.

* [x] **T17 — Login and register pages**

  * **Commit:** `feat: add login and register pages`
  * **Depends on:** T16
  * **Scope:** `/login` and `/register`. React Hook Form + Zod, inline validation, error banner (including "Invalid email or password"). Logout returns to `/login` with a clean session.
  * **Done when:** `LoginPage` tests cover the error banner, redirect when unauthenticated, and a clean state after logout.

* [x] **T18 — Jira connection UI**

  * **Commit:** `feat: add Jira onboarding and connection status`
  * **Depends on:** T08, T16
  * **Scope:** Onboarding card when `hasJiraIntegration` is false: site URL, email, API token, link to Atlassian's token page. After connect, a green "Connected to `<site>`" pill in the header with reconfigure and disconnect.
  * **Done when:** `JiraConnectForm` tests show a clear error on `400`/`401` from credential verification, and the header pill renders from a connected `me` payload.

* [x] **T19 — Create NHI finding form**

  * **Commit:** `feat: add the create-ticket form`
  * **Depends on:** T09, T11, T16
  * **Scope:** Searchable project dropdown from `GET /api/jira/projects`, plus free-typed project key. Fields: title (placeholder `Stale Service Account: svc-deploy-prod`), severity segmented control, description. Submit shows a loading state. On `201`: toast with "Open in Jira", form reset, tickets query invalidated. On failure: inline error, input preserved.
  * **Done when:** `CreateTicketForm` tests cover required-field validation, disabled submit while in flight, success toast plus refetch, and an API error that keeps the typed values.

* [x] **T20 — Recent tickets table**

  * **Commit:** `feat: add the recent tickets table`
  * **Depends on:** T12, T16, T19
  * **Scope:** Header `Recent tickets · NHI Findings` and `Refresh` (spin while refetching). Columns: color-coded severity pills (Critical red, High amber, Medium gray, Low blue/slate), title link (`target="_blank"` `rel="noopener noreferrer"`), relative created time with exact tooltip, status pills. Default sort created newest first. Footer `Rows 1–10 of 27 · sorted by Created, newest first` with Previous/Next disabled at the boundaries. Selected project scopes this table and the form.
  * **Done when:** Success-state tests render badges, the external link attributes, relative time, status pills, pagination summary, and assert sort and page clicks send the right query params.

* [x] **T21 — Loading, empty, and stale states**

  * **Commit:** `feat: add ticket skeleton, empty, and stale states`
  * **Depends on:** T19, T20
  * **Scope:** Skeleton rows that match the table (no centered spinner). Empty copy `No tickets yet for this project` whose CTA focuses the title input. TanStack Query keeps previous data on refetch failure. A `502` shows `Stale · Failed to refresh from Jira` with the reason and a working Retry, while the last rows stay visible.
  * **Done when:** `RecentTicketsTable` tests cover skeleton (and absence of a spinner), empty-state focus, and the stale banner after an MSW `502` on Refresh.

* [x] **T22 — API keys drawer**

  * **Commit:** `feat: add the API keys drawer`
  * **Depends on:** T14, T16
  * **Scope:** Header entry "API Keys". Create, show the plaintext key once, list prefix / name / last used / created, revoke.
  * **Done when:** A reviewer can copy a new key from the UI and the list updates after revoke, with the one-time secret not shown again on reload.

### Phase 6 — Bonus and submission

* [x] **T23 — Blog digest core**

  * **Commit:** `feat: summarize new NHI blog posts into Jira tickets`
  * **Depends on:** T04, T10
  * **Scope:** `backend/src/blog-digest/`. Fetch `https://www.oasis.security/blog` (RSS if present, otherwise `cheerio`). Skip when `BlogDigestLog.postUrl` already exists. Summarize to 3–5 bullets via `LLM_API_KEY`. Create the Jira issue through `JiraService` using the env-configured user and project, then write `BlogDigestLog`.
  * **Done when:** Unit tests use mocked HTTP and LLM responses and prove a second run does not create another ticket.

* [x] **T24 — Digest schedule and CLI**

  * **Commit:** `feat: run the blog digest on a cron and from the CLI`
  * **Depends on:** T23
  * **Scope:** `@Cron(CronExpression.EVERY_DAY_AT_9AM)` gated by `ENABLE_BLOG_DIGEST_CRON=true`. `npm run digest:run` boots a standalone Nest context and runs one pass.
  * **Done when:** The CLI completes a single pass against mocked I/O, and the cron is registered only when the flag is true.

* [x] **T25 — Workspace scripts, coverage, and README**

  * **Commit:** `docs: document setup, tests, and design decisions`
  * **Depends on:** T15, T21, T22, T24
  * **Scope:** Root scripts `npm run test`, `npm run test:cov` (Jest coverage and `vitest run --coverage` with `@vitest/coverage-v8`), `npm run test:e2e`. Coverage aimed at ≥ 80% line/branch on `crypto`, `auth`, `api-keys`, `tickets`, `public-api`, and the key UI components. `README.md` covers one-command setup, architecture, how to run tests, API-token versus OAuth 2.0 (3LO) as the production upgrade, scope, and known limitations.
  * **Done when:** `npm run test:cov` meets the threshold on those areas and a fresh clone can boot Postgres, migrate, seed, and open the app using only the README.
