#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "Starting PostgreSQL (Docker Compose)..."
docker compose up -d

echo "Waiting for PostgreSQL to accept connections..."
for _ in $(seq 1 60); do
  if docker compose exec -T postgres pg_isready -U identityhub -d identityhub >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
if ! docker compose exec -T postgres pg_isready -U identityhub -d identityhub >/dev/null 2>&1; then
  echo "PostgreSQL did not become ready in time." >&2
  exit 1
fi

for src_dst in "backend/.env.example:backend/.env" "frontend/.env.example:frontend/.env"; do
  src="${src_dst%%:*}"
  dst="${src_dst##*:}"
  if [[ ! -f "$dst" ]]; then
    cp "$src" "$dst"
    echo "Created $dst from $src"
  fi
done

echo "Installing npm dependencies (workspaces)..."
npm install

echo "Running Prisma migrations and seed..."
(
  cd backend
  npx prisma migrate deploy
  npm run prisma:seed
)

cleanup() {
  local pids
  pids=$(jobs -p 2>/dev/null || true)
  if [[ -n "$pids" ]]; then
    kill $pids 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

echo "Starting backend (http://localhost:3000) and frontend (http://localhost:5173)..."
echo "Press Ctrl+C to stop both."

(cd backend && npm run start:dev) &
(cd frontend && npm run dev) &
wait