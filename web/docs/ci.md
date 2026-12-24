# Web CI — Pour L Ameni

Quality commands run locally from `web/` and in GitHub Actions (`.github/workflows/web-ci.yml`).

## Commands

| Script                 | Purpose                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| `npm run lint`         | [oxlint](https://oxc.rs/docs/guide/usage/linter) static analysis     |
| `npm run format`       | Prettier write (`src`, `e2e`, root `*.ts` / `index.html`)            |
| `npm run format:check` | Prettier check (CI)                                                  |
| `npm run typecheck`    | `tsc -b` project references                                          |
| `npm run test`         | Vitest unit/component tests (`src/**/*.test.ts(x)`)                  |
| `npm run test:e2e`     | Playwright smoke + axe (builds preview server)                       |
| `npm run analyze`      | Production build + `dist/stats.html` bundle treemap                  |
| `npm run build`        | Typecheck + Vite production build (PWA via `vite-plugin-pwa`)        |
| `npm run prerender`    | After `build`, copy `index.html` shells for key routes               |
| `npm run images`       | Regenerate AVIF / WebP variants of `public/brand` and `public/media` |

## Budget notes

- Keep client JS lean: prefer CSS + `IntersectionObserver` over animation libraries on hot paths.
- Run `npm run analyze` before large dependency adds; review `dist/stats.html`.
- Lazy chunks: every page, the admin, the search palette dialog and the `en` / `ar` translations (`fr` stays in the main bundle as fallback).
- Fonts are self-hosted (`src/styles/fonts.css`, Fontsource) with `font-display: swap`; the `critical-preload` plugin in `vite.config.ts` preloads the Latin subset (or the Arabic one on `/ar`) and the home hero image.
- Local images go through `<Picture>` (AVIF → WebP → original, explicit `width` / `height`); after replacing a file in `public/brand` or `public/media`, run `npm run images`.
- Animate only `transform` / `opacity`; `prefers-reduced-motion: reduce` disables animations and transitions globally (`src/index.css`).
- PWA uses **generateSW**: navigations go to the network and `offline.html` is served only when it fails (never `navigateFallback`, which would replace every page). Not a substitute for SSR; use `Seo.tsx` + optional `prerender.mjs` for crawlers.
- E2E starts `vite preview` on port **4173** (`PLAYWRIGHT_PORT` override).

## E2E prerequisites

```bash
cd web
npx playwright install chromium
npm run test:e2e
```
