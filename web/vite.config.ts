/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const analyze = process.env.ANALYZE === "1";

/** Polices préchargées selon la langue de l'URL (fichiers émis par src/styles/fonts.css) */
const PRELOAD_FONTS = {
  latin: [
    /\/outfit-latin-wght-normal-[\w-]+\.woff2$/,
    /\/bodoni-moda-latin-opsz-normal-[\w-]+\.woff2$/,
  ],
  ar: [/\/noto-sans-arabic-arabic-wght-normal-[\w-]+\.woff2$/],
};

/**
 * Précharge le sous-ensemble de polices utile à la langue de la page et, sur l'accueil,
 * l'image LCP du hero : sans cela ces requêtes n'arrivent qu'après le rendu React.
 * Le script remplace <!-- critical-preload --> : après <meta charset>, avant la feuille de style
 * (un script placé après un <link rel="stylesheet"> attendrait son téléchargement).
 */
function criticalPreload(): Plugin {
  return {
    name: "critical-preload",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (!ctx.bundle) return html.replace("<!-- critical-preload -->", "");
        const files = Object.keys(ctx.bundle ?? {});
        const pick = (patterns: RegExp[]) =>
          patterns.flatMap((re) =>
            files.filter((f) => re.test(`/${f}`)).map((f) => `/${f}`),
          );
        const fonts = {
          latin: pick(PRELOAD_FONTS.latin),
          ar: pick(PRELOAD_FONTS.ar),
        };
        // Chunks des traductions chargées à la demande (src/i18n/index.ts)
        const locales: Record<string, string> = {};
        for (const out of Object.values(ctx.bundle ?? {})) {
          const lang =
            out.type === "chunk" &&
            out.facadeModuleId?.match(/[\\/]locales[\\/](en|ar)\.json$/)?.[1];
          if (lang) locales[lang] = `/${out.fileName}`;
        }
        const script = `(function(){var p=location.pathname,h=document.head,f=${JSON.stringify(fonts)},t=${JSON.stringify(locales)};
function l(href,as,type,prio){var e=document.createElement("link");e.rel="preload";e.as=as;e.href=href;e.type=type;
if(as==="font")e.crossOrigin="anonymous";if(prio)e.fetchPriority=prio;h.appendChild(e)}
var m=p.match(/^\\/(en|ar)(\\/|$)/);if(m&&t[m[1]]){var s=document.createElement("link");s.rel="modulepreload";s.crossOrigin="";s.href=t[m[1]];h.appendChild(s)}
f[m&&m[1]==="ar"?"ar":"latin"].forEach(function(u){l(u,"font","font/woff2")});
if(/^\\/(fr|en|ar)?\\/?$/.test(p))l("/media/hero-ss27-900.avif","image","image/avif","high")})()`;
        return html.replace(
          "<!-- critical-preload -->",
          `<script>${script}</script>`,
        );
      },
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    criticalPreload(),
    VitePWA({
      registerType: "autoUpdate",
      strategies: "generateSW",
      // Les PNG sources de /brand (jusqu'à 220 kB) ne sont plus précachés : seulement les variantes AVIF x1
      includeAssets: ["favicon.png", "favicon.svg"],
      workbox: {
        // navigateFallback servirait offline.html à TOUTES les navigations, même en ligne :
        // les pages passent par le réseau et offline.html n'est renvoyée qu'en cas d'échec.
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) =>
              request.mode === "navigate" &&
              !url.pathname.startsWith("/api") &&
              !url.pathname.startsWith("/health"),
            handler: "NetworkOnly",
            options: { precacheFallback: { fallbackURL: "/offline.html" } },
          },
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith("/assets/") &&
              url.pathname.endsWith(".woff2"),
            handler: "CacheFirst",
            options: { cacheName: "fonts", expiration: { maxEntries: 20 } },
          },
          {
            urlPattern: ({ url }) =>
              /^\/(brand|media)\/.+\.(avif|webp|png|jpe?g)$/.test(url.pathname),
            handler: "StaleWhileRevalidate",
            options: { cacheName: "images", expiration: { maxEntries: 40 } },
          },
        ],
        globPatterns: [
          "**/*.{js,css,html,ico,svg}",
          "assets/*-latin-*.woff2",
          "brand/logo-nav*-140.avif",
          "brand/logo-light-224.avif",
          "media/hero-ss27-900.avif",
        ],
        // L'admin et les polices arabes ne concernent qu'une partie des visiteurs : mis en cache à l'usage
        globIgnores: ["**/Admin*.js", "stats.html"],
      },
      manifest: {
        name: "Pour L Ameni",
        short_name: "PL",
        description: "Mode tunisienne — collection SS27",
        theme_color: "#141210",
        background_color: "#f6f2ec",
        display: "standalone",
        start_url: "/fr",
        icons: [
          {
            src: "/favicon.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/favicon.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/brand/logo.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),
    ...(analyze
      ? [
          visualizer({
            filename: "dist/stats.html",
            open: false,
            gzipSize: true,
            template: "treemap",
          }),
        ]
      : []),
  ],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
      "/health": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
