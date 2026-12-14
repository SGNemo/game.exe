import { defineConfig } from 'vite';
declare const process: { env: Record<string, string | undefined> };

// assets/ (Pixel-Art vom Grafik-Thread) wird unverändert neben index.html kopiert:
// assets/sprites.json -> ./sprites.json, assets/sprites/x.png -> ./sprites/x.png
export default defineConfig({
  base: './',
  publicDir: process.env.ASSETS_DIR || 'assets',
  build: { outDir: 'dist', assetsDir: 'js', target: 'es2022' },
});
