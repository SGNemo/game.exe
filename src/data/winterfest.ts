// Runde 45: Winterfest im Dorf rund um den Jahreswechsel (nach echtem Datum). Rein und getestet (tests/winterfest.test.ts).
// Grundsatz: Es ist Stimmung, kein Pflicht-Termin. Geschenke warten, verfallen nie und kommen jedes Jahr wieder,
// und in den Einstellungen kann man das Fest jederzeit anschalten. Erz gibt es nur für die zwölf Anhänger am Baum.

/** Erster und letzter Tag (Ortszeit, Monat × 100 + Tag). */
export const WINTER_FROM = 1215, WINTER_TO = 106;
/** So viele Sekunden Spielzeit liegen zwischen zwei Geschenken, so viele liegen höchstens unter dem Baum. */
export const PRESENT_EVERY = 480, PRESENT_CAP = 3;
/** Das erste Geschenk kommt schnell, damit man das Fest entdeckt. */
export const PRESENT_FIRST = 25;
/** Erz je Anhänger: so viele Sekunden Einkommen (nur für die ersten ORNAMENTS Geschenke, danach nur noch Freude). */
export const PRESENT_SEC = 40;
/** Ein Anhänger je Geschenk, bis der Baum voll ist. Reihenfolge = Sprites orn_0 … orn_11. */
export const ORNAMENTS = [
  'eine rote Kugel', 'ein Lebkuchen-Krümel', 'ein Glöckchen', 'eine Zuckerstange', 'eine Sternenkugel', 'eine Schneeflocke',
  'ein Rentier', 'eine grüne Kugel', 'eine kleine Spitzhacke', 'ein Lebkuchen-Herz', 'ein Schneemann', 'ein Höhlen-Kristall',
];
/** Was im Geschenk ist, wenn der Baum schon voll ist (nur zum Schmunzeln). */
export const TREATS = [
  'Selbstgestrickte Socken!', 'Noch mehr Lebkuchen!', 'Ein warmer Schal!', 'Eine Tasse Kakao!', 'Ein Gutschein für eine Umarmung!',
  'Ein Kieselstein mit Schleife!', 'Ein Pulli mit Krümel drauf!', 'Leer. Oh, da ist noch ein Keks!',
];

export type WinterMode = 'auto' | 'an' | 'aus';

/** Ist an diesem Tag Winterfest? */
export function inWinter(d: Date): boolean {
  const k = (d.getMonth() + 1) * 100 + d.getDate();
  return k >= WINTER_FROM || k <= WINTER_TO;
}
export function winterOn(mode: WinterMode, d: Date): boolean {
  return mode === 'an' || (mode === 'auto' && inWinter(d));
}
/** Jahr, in dem dieses Winterfest begonnen hat (Januar zählt zum Vorjahr). */
export const winterYear = (d: Date) => d.getMonth() < 6 ? d.getFullYear() - 1 : d.getFullYear();

/** n = Anhänger am Baum, w = wartende Geschenke, t = Sekunden bis zum nächsten, y = zuletzt begrüßtes Winterfest, o = geöffnete Geschenke. */
export interface WinterState { n: number; w: number; t: number; y: number; o: number }
export const newWinter = (): WinterState => ({ n: 0, w: 0, t: PRESENT_FIRST, y: 0, o: 0 });

export function readWinter(raw: unknown): WinterState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const num = (k: string, max: number, d = 0) => { const v = Number(r[k]); return Number.isFinite(v) && r[k] != null ? Math.max(0, Math.min(max, v)) : d; };
  return {
    n: Math.floor(num('n', ORNAMENTS.length)), w: Math.floor(num('w', PRESENT_CAP)), t: num('t', PRESENT_EVERY, PRESENT_FIRST),
    y: Math.floor(num('y', 9999)), o: Math.floor(num('o', 1e9)),
  };
}

/** Zeit vergeht. true = ein neues Geschenk liegt unter dem Baum. Bei vollem Platz wartet der Zeitgeber. */
export function stepPresents(w: WinterState, dt: number): boolean {
  if (w.w >= PRESENT_CAP) return false;
  let got = false;
  w.t -= dt;
  while (w.t <= 0 && w.w < PRESENT_CAP) { w.w++; w.t += PRESENT_EVERY; got = true; }
  return got;
}

/** Geschenk öffnen: neuer Anhänger mit Erz (Sekunden Einkommen) oder, bei vollem Baum, nur eine Kleinigkeit. null = keins da. */
export function openPresent(w: WinterState): { orn: number; sec: number; text: string } | null {
  if (w.w <= 0) return null;
  w.w--;
  const o = w.o++;
  if (w.n < ORNAMENTS.length) { const orn = w.n++; return { orn, sec: PRESENT_SEC, text: ORNAMENTS[orn] }; }
  return { orn: -1, sec: 0, text: TREATS[o % TREATS.length] };
}
