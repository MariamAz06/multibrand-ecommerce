/**
 * Génère les variantes AVIF / WebP redimensionnées des images locales.
 *
 * Usage : npm run images
 * Sorties à côté des sources : <nom>-<largeur>.avif|webp (fichiers versionnés).
 * Les largeurs suivent la taille d'affichage maximale (x1 et x2) de chaque image.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const PUBLIC = join(process.cwd(), "public");

/** source → largeurs à produire */
const IMAGES = {
  "media/hero-ss27.jpg": [900],
  "brand/logo-pl-light.png": [320, 640],
  "brand/logo-light.png": [224, 448, 800],
  "brand/logo-nav.png": [140, 280],
  "brand/logo-nav-light.png": [140, 280],
};

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;

for (const [rel, widths] of Object.entries(IMAGES)) {
  const src = join(PUBLIC, rel);
  if (!existsSync(src)) {
    console.error(`introuvable : ${rel}`);
    process.exitCode = 1;
    continue;
  }
  const base = src.replace(/\.(png|jpe?g)$/i, "");
  for (const width of widths) {
    const resized = sharp(src).resize({ width, withoutEnlargement: true });
    const avif = await resized.clone().avif({ quality: 55, effort: 6 }).toFile(`${base}-${width}.avif`);
    const webp = await resized.clone().webp({ quality: 78, effort: 6 }).toFile(`${base}-${width}.webp`);
    console.log(`${rel} @${width}w → avif ${kb(avif.size)}, webp ${kb(webp.size)}`);
  }
}
