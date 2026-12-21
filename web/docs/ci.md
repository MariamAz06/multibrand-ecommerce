# Web CI — Pour L Ameni

Quality commands run locally from `web/` and in GitHub Actions (`.github/workflows/web-ci.yml`).

## Commands

| Script                 | Purpose                                                          |
| ---------------------- | ---------------------------------------------------------------- |
| `npm run lint`         | [oxlint](https://oxc.rs/docs/guide/usage/linter) static analysis |
| `npm run format`       | Prettier write (`src`, `e2e`, root `*.ts` / `index.html`)        |
| `npm run format:check` | Prettier check (CI)                                              |
| `npm run typecheck`    | `tsc -b` project references                                      |
| `npm run test`         | Vitest unit/component tests (`src/**/*.test.ts(x)`)              |
| `npm run test:e2e`     | Playwright smoke + axe (builds preview server)                   |
| `npm run analyze`      | Production build + `dist/stats.html` bundle treemap              |
| `npm run build`        | Typecheck + Vite production build (PWA via `vite-plugin-pwa`)    |
| `npm run prerender`    | After `build`, copy `index.html` shells for key routes           |

## Budget notes

- Keep client JS lean: prefer CSS + `IntersectionObserver` over animation libraries on hot paths.
- Run `npm run analyze` before large dependency adds; review `dist/stats.html`.
- PWA uses **generateSW** with `offline.html` fallback — not a substitute for SSR; use `Seo.tsx` + optional `prerender.mjs` for crawlers.
- E2E starts `vite preview` on port **4173** (`PLAYWRIGHT_PORT` override).

## E2E prerequisites

```bash
cd web
npx playwright install chromium
npm run test:e2e
```
