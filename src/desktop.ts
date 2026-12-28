// Brücke zur Desktop-Hülle (desktop/preload.cjs). Im Browser gibt es sie nicht: dann gilt die normale Vollbild-API.
interface DesktopBridge {
  steam?: boolean;
  toggleFullscreen(): Promise<boolean>;
  onFullscreen(cb: (on: boolean) => void): Promise<boolean>;
  quit(): Promise<void>;
  onUpdate?(cb: (st: DesktopUpdate) => void): Promise<DesktopUpdate>;
  installUpdate?(): Promise<void>;
  checkUpdate?(): Promise<DesktopUpdate>;
  openUpdatePage?(): Promise<void>;
}

/** Stand eines Desktop-Updates (aus desktop/update.cjs). */
export interface DesktopUpdate {
  state: 'idle' | 'checking' | 'uptodate' | 'downloading' | 'ready' | 'error';
  current: string;
  version: string;
  percent: number;
  kind: 'setup' | 'portable';
  /** kurzer Grund, warum es nicht geklappt hat */
  reason?: string;
  /** Zeit der letzten Suche (ms), 0 = noch nie */
  checked?: number;
  /** Download-Seite */
  page?: string;
}

function bridge(): DesktopBridge | null {
  return (window as unknown as { kruemelDesktop?: DesktopBridge }).kruemelDesktop ?? null;
}

/** Läuft das Spiel als Desktop-Version (Electron)? */
export const isDesktop = () => !!bridge();

/** Steam-Fassung? Dann aktualisiert Steam, das Spiel sucht und zeigt keine Updates. */
export const isSteam = () => !!bridge()?.steam;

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

// Eine Leitung von der Hülle, beliebig viele Zuhörer (Leiste im Spiel, Update-Kasten in Einstellungen/Hauptmenü)
let updLast: DesktopUpdate | null = null;
const updListeners = new Set<(st: DesktopUpdate) => void>();
let updHooked = false;
function updTell(st: DesktopUpdate) { updLast = st; for (const f of updListeners) f(st); }

/** Desktop: meldet jede Änderung am Update (suchen, laden, fertig, Fehler). Im Browser: false, nichts passiert. Gibt bei Erfolg die Abmelde-Funktion zurück. */
export function onDesktopUpdate(cb: (st: DesktopUpdate) => void): (() => void) | false {
  const b = bridge();
  if (!b?.onUpdate) return false;
  updListeners.add(cb);
  if (!updHooked) { updHooked = true; void b.onUpdate(updTell).then(updTell).catch(() => {}); }
  else if (updLast) cb(updLast);
  return () => updListeners.delete(cb);
}

/** Desktop: hat die Hülle schon den Knopf „Nach Updates suchen“? (ältere Hüllen nicht) */
export const canCheckDesktopUpdate = () => !!bridge()?.checkUpdate;

/** Desktop: jetzt nach Updates suchen. */
export function checkDesktopUpdate() { void bridge()?.checkUpdate?.().then(updTell).catch(() => {}); }

/** Desktop: fertiges Update einspielen (Spiel startet neu). */
export function installDesktopUpdate() { void bridge()?.installUpdate?.(); }

/** Desktop: Download-Seite im normalen Browser öffnen. */
export function openDesktopUpdatePage() {
  const b = bridge();
  if (b?.openUpdatePage) void b.openUpdatePage();
  else window.open(DOWNLOAD_PAGE, '_blank');
}

export const DOWNLOAD_PAGE = 'https://github.com/SGNemo/game.exe/releases/tag/desktop-develop';
