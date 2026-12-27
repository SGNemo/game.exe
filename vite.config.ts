import { defineConfig, type Plugin } from 'vite';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { langPlugin } from './tools/i18n-core.mjs';
declare const process: { env: Record<string, string | undefined> };

// Versionsnummer + Build-Kennung: steht klein im Spiel (unten links) und in dist/version.json.
// Das Spiel fragt version.json regelmäßig ab und zeigt einen Hinweis, wenn es eine neuere gibt.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
function gitSha(): string {
  const env = process.env.WORKERS_CI_COMMIT_SHA || process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA;
  if (env) return env.slice(0, 7);
  try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'lokal'; }
}
/** Hier liegen die Songs im Netz, für Desktop-Fassungen, die über das kleine Paket aktualisiert wurden. */
const SONGS = new URL('/songs/', (JSON.parse(readFileSync(new URL('./desktop/ablage.json', import.meta.url), 'utf8')) as { adresse: string }).adresse).href;
/** Test-Tempo im Bau? Ja in der Entwicklung, nein in Demo und Release (Tag v* oder RELEASE=1). Steam schaltet es selbst aus (src/ui/debug.ts). */
const RELEASE = !!process.env.RELEASE || /^refs\/tags\/v/.test(process.env.GITHUB_REF || '');
const now = new Date();
const BUILD = {
  version: pkg.version,
  id: `${gitSha()}-${now.getTime().toString(36)}`,
  // Anzeige in deutscher Zeit, z. B. "15.12. 02:50"
  time: new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(now).replace(',', ''),
};

/** Schreibt version.json und _headers (Cloudflare: HTML, Sprites und version.json immer frisch prüfen, js/ mit Hash ewig cachen). */
function versionFiles(): Plugin {
  return {
    name: 'kruemel-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(BUILD) + '\n' });
      this.emitFile({
        type: 'asset', fileName: '_headers', source: [
          '# von vite.config.ts erzeugt: alles ohne Hash im Namen immer beim Server nachfragen (ETag, kostet fast nichts)',
          '/*', '  Cache-Control: no-cache', '',
          '/js/*', '  ! Cache-Control', '  Cache-Control: public, max-age=31536000, immutable', '',
          // Songs holt sich auch die Desktop-Version von hier (src/songs/index.ts), daher für andere Herkunft erlaubt
          '/songs/*', '  ! Cache-Control', '  Cache-Control: public, max-age=31536000, immutable', '  Access-Control-Allow-Origin: *', '',
        ].join('\n'),
      });
    },
  };
}

// assets/ (Pixel-Art vom Grafik-Thread) wird unverändert neben index.html kopiert:
// assets/sprites.json -> ./sprites.json, assets/sprites/x.png -> ./sprites/x.png
// `--mode demo` (npm run build:demo): Demo-Fassung bis 45 m (src/data/demo.ts), eigener Ordner dist-demo
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: process.env.ASSETS_DIR || 'assets',
  define: { __BUILD__: JSON.stringify(BUILD), __DEMO__: String(mode === 'demo'), __TESTFASSUNG__: String(mode !== 'demo' && !RELEASE), __SONGS__: JSON.stringify(SONGS) },
  plugins: [langPlugin(), versionFiles()],
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist', assetsDir: 'js', target: 'es2022',
    rollupOptions: { output: { assetFileNames: (a) => (a.names?.[0]?.endsWith('.webm') ? 'songs' : 'js') + '/[name]-[hash][extname]' } } },
}));
