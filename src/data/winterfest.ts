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

// ---------------- Runde 49: Bescherung und Silvester ----------------
/** Ab diesem Tag gibt es den besonderen Moment. Beide lassen sich bis zum letzten Tag des Winterfests nachholen, je Winter einmal. */
export const BESCHERUNG_FROM = 1224, SILVESTER_FROM = 1231;
/** Päckchen bei der Bescherung (Reihenfolge des Auspackens): für wen, was drin ist. Das letzte bleibt als Spielzeug-Zug unter dem Baum. */
export const PACKAGES = [
  'Dicke Socken für die Nachtwache!', 'Ein Teddy für die Backstube!', 'Ein Kreisel für die Krümel!', 'Ein neuer Schal für die Schmiede!',
  'Ein Holzzug fürs ganze Dorf!',
];
/** Erz je Päckchen und für den Neujahrsgruß in Sekunden Einkommen: eine kleine Freude, kein Pflicht-Termin. */
export const PACKAGE_SEC = 24, NEWYEAR_SEC = 60;
/** Wer nicht klickt, schaut zu: dann packt das Dorf alle paar Sekunden selbst aus. */
export const PACKAGE_AUTO = 9;

export type WinterMoment = 'bescherung' | 'silvester';

/** Welcher besondere Moment wartet gerade? Die Bescherung kommt immer zuerst. */
export function momentDue(w: WinterState, d: Date): WinterMoment | null {
  if (!inWinter(d)) return null;
  const jan = d.getMonth() < 6, k = (d.getMonth() + 1) * 100 + d.getDate(), y = winterYear(d);
  if (w.b !== y && (jan || k >= BESCHERUNG_FROM)) return 'bescherung';
  if (w.v !== y && (jan || k >= SILVESTER_FROM)) return 'silvester';
  return null;
}
/** Silvester und Neujahr: da gibt es jede Nacht im Spiel ein Feuerwerk, auch ohne Klick. */
export const isNewYear = (d: Date) => (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1);

/** Bescherung beginnt: die Päckchen liegen bereit. */
export function startBescherung(w: WinterState, d: Date): boolean {
  if (momentDue(w, d) !== 'bescherung') return false;
  w.b = winterYear(d); w.p = PACKAGES.length;
  return true;
}
/** Nächstes Päckchen auspacken. null = alles ausgepackt. */
export function openPackage(w: WinterState): { text: string; sec: number; last: boolean } | null {
  if (w.p <= 0) return null;
  const text = PACKAGES[PACKAGES.length - w.p];
  w.p--;
  return { text, sec: PACKAGE_SEC, last: w.p === 0 };
}
/** Silvester-Kiste geöffnet: das Feuerwerk kommt, sobald es im Dorf Nacht ist (w.r). */
export function startSilvester(w: WinterState, d: Date): boolean {
  if (momentDue(w, d) !== 'silvester') return false;
  w.v = winterYear(d); w.r = 1;
  return true;
}

/** b/v = Winter der letzten Bescherung/des letzten Silvesters, p = noch verpackte Päckchen, r = 1: Feuerwerk steht noch aus.
 *  n = Anhänger am Baum, w = wartende Geschenke, t = Sekunden bis zum nächsten, y = zuletzt begrüßtes Winterfest, o = geöffnete Geschenke. */
export interface WinterState { n: number; w: number; t: number; y: number; o: number; b: number; p: number; v: number; r: number }
export const newWinter = (): WinterState => ({ n: 0, w: 0, t: PRESENT_FIRST, y: 0, o: 0, b: 0, p: 0, v: 0, r: 0 });

export function readWinter(raw: unknown): WinterState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const num = (k: string, max: number, d = 0) => { const v = Number(r[k]); return Number.isFinite(v) && r[k] != null ? Math.max(0, Math.min(max, v)) : d; };
  return {
    n: Math.floor(num('n', ORNAMENTS.length)), w: Math.floor(num('w', PRESENT_CAP)), t: num('t', PRESENT_EVERY, PRESENT_FIRST),
    y: Math.floor(num('y', 9999)), o: Math.floor(num('o', 1e9)),
    b: Math.floor(num('b', 9999)), p: Math.floor(num('p', PACKAGES.length)), v: Math.floor(num('v', 9999)), r: Math.floor(num('r', 1)),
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
