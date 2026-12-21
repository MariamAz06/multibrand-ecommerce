/**
 * Post-build static HTML shells for key SPA routes (no SSR).
 *
 * Usage: npm run build && node scripts/prerender.mjs
 *
 * Writes dist/<locale>/.../index.html copies of dist/index.html so hosts
 * without SPA fallback still serve the app shell. Crawlers that execute JS
 * still rely on client-side Seo.tsx; for full HTML per route, add SSR later.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const dist = join(process.cwd(), "dist");
const indexPath = join(dist, "index.html");

let template;
try {
  template = readFileSync(indexPath, "utf8");
} catch {
  console.error("Run vite build first — dist/index.html not found.");
  process.exit(1);
}

const routes = [
  "/fr",
  "/en",
  "/ar",
  "/fr/marques",
  "/en/marques",
  "/ar/marques",
  "/fr/femme/vetements",
  "/fr/homme/vetements",
  "/fr/enfant/vetements",
  "/fr/panier",
];

for (const route of routes) {
  const out = join(dist, route.replace(/^\//, ""), "index.html");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, template);
  console.log("prerender shell:", route);
}

console.log(`Done — ${routes.length} routes.`);
