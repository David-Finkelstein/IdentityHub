# IdentityHub — NHI Jira Integration

TypeScript monorepo: NestJS API + React dashboard for creating NHI findings in Jira, tracking recent tickets with live status sync, and a machine-facing `POST /api/v1/tickets` API keyed for CI/scanners.

## Quick start

```bash
docker compose up -d
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cd backend && npx prisma migrate deploy && npm run prisma:seed
cd .. && npm install
cd backend && npm run start:dev
# separate terminal
cd frontend && npm run dev
```

- API: `http://localhost:3000/api` (Swagger: `http://localhost:3000/api/docs`)
- UI: `http://localhost:5173`
- Demo users: `alice@demo.local` / `bob@demo.local` — password `demo-password-123`

## Architecture

| Layer | Stack |
| --- | --- |
| Backend | NestJS, Prisma, PostgreSQL, JWT cookies, AES-256-GCM for Jira tokens |
| Frontend | React, Vite, Tailwind, TanStack Query, React Hook Form + Zod |
| Infra | Docker Compose PostgreSQL |

Multi-tenancy: every query scopes by `userId` from the verified JWT or API key — never from client-supplied IDs.

### Jira auth model (design note)

Reviewers connect with **Atlassian site URL + email + API token** (no OAuth app registration). For production, migrate to **OAuth 2.0 (3LO)** for refresh tokens and centralized consent.

## Scripts (repo root)

```bash
npm run test          # backend Jest + frontend Vitest
npm run test:e2e      # backend Supertest
npm run test:cov      # coverage reports
```

Backend only:

```bash
cd backend && npm run digest:run   # manual NHI blog digest job
```

Set `ENABLE_BLOG_DIGEST_CRON=true` plus `BLOG_DIGEST_USER_ID`, `BLOG_DIGEST_PROJECT_KEY`, and `LLM_API_KEY` to enable scheduled digests.

## Known limitations

- Jira issue type is fixed to **Task**; projects without Task on the create screen may fail until mapped.
- Live status sync depends on Jira search/JQL; a `502` returns cached rows for stale UI.
- Blog digest HTML parsing targets oasis.security/blog structure; RSS-first enhancement possible.

## Trade-offs

- Monorepo npm workspaces keep one clone and shared tooling at the cost of coupled dependency upgrades.
- Cookie sessions favor browser UX; external automation uses API keys on `/api/v1/tickets`.