# Frontend Playwright E2E

Browser tests cover every UI surface (pages and components) with mocked `/api` responses — no backend required.

```bash
cd frontend
npx playwright install chromium   # once per machine
npm run test:e2e
npm run test:e2e:ui               # interactive runner
```

The dev server starts on port **5199** by default (`PLAYWRIGHT_PORT`). Set `VITE_E2E_HARNESS=true` enables `/__e2e/api-keys-drawer` for the `ApiKeysDrawer` harness.