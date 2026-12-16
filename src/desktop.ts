// Brücke zur Desktop-Hülle (desktop/preload.cjs). Im Browser gibt es sie nicht: dann gilt die normale Vollbild-API.
interface DesktopBridge {
  toggleFullscreen(): Promise<boolean>;
  onFullscreen(cb: (on: boolean) => void): Promise<boolean>;
  quit(): Promise<void>;
}

function bridge(): DesktopBridge | null {
  return (window as unknown as { kruemelDesktop?: DesktopBridge }).kruemelDesktop ?? null;
}

/** Läuft das Spiel als Desktop-Version (Electron)? */
export const isDesktop = () => !!bridge();

let fsOn = false;
const fsListeners = new Set<(on: boolean) => void>();
const tell = (on: boolean) => { fsOn = on; for (const f of fsListeners) f(on); };
let hooked = false;
function hook() {
  if (hooked) return;
  hooked = true;
  const b = bridge();
  if (b) void b.onFullscreen(tell).then(tell).catch(() => {});
  else document.addEventListener('fullscreenchange', () => tell(!!document.fullscreenElement));
}

/** Ist gerade Vollbild? (Desktop: Fenster-Vollbild, auch nach F11; Browser: Vollbild-API) */
export function isFullscreen(): boolean {
  hook();
  return bridge() ? fsOn : !!document.fullscreenElement;
}

/** Meldet Vollbild an/aus (z. B. für die Beschriftung eines Knopfs). Gibt eine Abmelde-Funktion zurück. */
export function onFullscreen(cb: (on: boolean) => void): () => void {
  hook();
  fsListeners.add(cb);
  return () => fsListeners.delete(cb);
}

/** Vollbild umschalten: in der Desktop-Version echtes Fenster-Vollbild, sonst die Browser-Vollbild-API. */
export function toggleFullscreen() {
  hook();
  const b = bridge();
  if (b) { void b.toggleFullscreen().then(tell).catch(() => {}); return; }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

/** Desktop: Spiel beenden (speichert vorher über das normale beforeunload). */
export function quitGame() { void bridge()?.quit(); }
