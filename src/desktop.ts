// Brücke zur Desktop-Hülle (desktop/preload.cjs). Im Browser gibt es sie nicht: dann gilt die normale Vollbild-API.
interface DesktopBridge {
  toggleFullscreen(): Promise<boolean>;
  onFullscreen(cb: (on: boolean) => void): Promise<boolean>;
  quit(): Promise<void>;
  onUpdate?(cb: (st: DesktopUpdate) => void): Promise<DesktopUpdate>;
  installUpdate?(): Promise<void>;
}

/** Stand eines Desktop-Updates (aus desktop/update.cjs). */
export interface DesktopUpdate {
  state: 'idle' | 'downloading' | 'ready' | 'error';
  current: string;
  version: string;
  percent: number;
  kind: 'setup' | 'portable';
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

/** Desktop: meldet jede Änderung am Update (laden, fertig, Fehler). Im Browser passiert nichts. */
export function onDesktopUpdate(cb: (st: DesktopUpdate) => void): boolean {
  const b = bridge();
  if (!b?.onUpdate) return false;
  void b.onUpdate(cb).then(cb).catch(() => {});
  return true;
}

/** Desktop: fertiges Update einspielen (Spiel startet neu) bzw. bei Fehler die Download-Seite öffnen. */
export function installDesktopUpdate() { void bridge()?.installUpdate?.(); }
