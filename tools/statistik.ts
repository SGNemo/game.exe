// Echt oder Zufall? (Runde 47) Vergleicht zwei Messreihen, die paarweise zusammengehören: gleicher Start-Spielstand,
// gleiche Spielweise, gleiche Saat, einmal mit altem und einmal mit neuem Code. Rein, ohne Spiel und ohne Node (Test: tests/statistik.test.ts).
//
// Sobald sich eine Zahl im Spiel ändert, würfelt der Bot anders weiter. Zwei Läufe unterscheiden sich dann auch ohne
// echte Wirkung. Deshalb zählt nicht der Unterschied allein, sondern wie sehr er über die Paare hinweg streut
// (t-Test auf die Unterschiede je Paar). Sind alle Läufe Zeichen für Zeichen gleich, ist die Antwort sicher: keine Wirkung.

export interface Messung {
  /** Schlüssel der Messgröße im Lauf-Ergebnis */
  id: string;
  name: string;
  /** 'faktor' = Unterschied in Prozent (rechnet mit ln, Ausreißer nach oben zählen nicht übermäßig), 'zahl' = einfach neu minus alt */
  art: 'faktor' | 'zahl';
  /** bei 'faktor': kleiner Zuschlag, damit 0 erlaubt ist und winzige Werte nicht riesige Prozente ergeben */
  plus?: number;
  einheit?: string;
}

export type Urteil = 'gleich' | 'echt' | 'wahrscheinlich' | 'zufall' | 'zuwenig';

export interface Vergleich {
  n: number;
  /** Mittelwerte der Seiten ('faktor': geometrisch) */
  alt: number; neu: number;
  /** Unterschied und 95-%-Bereich ('faktor': 0.1 = +10 %) */
  diff: number; von: number; bis: number;
  /** So oft käme ein mindestens so großer Unterschied durch Zufall heraus (0–1) */
  p: number;
  urteil: Urteil;
}

export const P_ECHT = 0.01;
export const P_WAHRSCHEINLICH = 0.05;
/** Unter so vielen Paaren gibt es kein Urteil. */
export const MIN_PAARE = 4;

function lnGamma(x: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x, ser = 1.000000000190015;
  const t = x + 5.5;
  for (const v of c) ser += v / ++y;
  return (x + 0.5) * Math.log(t) - t + Math.log(2.5066282746310005 * ser / x);
}

/** Regularisierte unvollständige Beta-Funktion (Kettenbruch). */
function betaI(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x > (a + 1) / (a + b + 2)) return 1 - betaI(1 - x, b, a);
  const tiny = 1e-300;
  let c = 1, d = 1 - (a + b) * x / (a + 1);
  d = 1 / (Math.abs(d) < tiny ? tiny : d);
  let h = d;
  for (let m = 1; m < 300; m++) {
    for (const aa of [m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m)), -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1))]) {
      d = 1 + aa * d; d = 1 / (Math.abs(d) < tiny ? tiny : d);
      c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny;
      h *= d * c;
    }
    if (Math.abs(d * c - 1) < 1e-12) break;
  }
  return front * h / a;
}

/** Zweiseitige Wahrscheinlichkeit der t-Verteilung mit df Freiheitsgraden. */
export function tWert2p(t: number, df: number): number { return betaI(df / (df + t * t), df / 2, 0.5); }

/** Grenze t, die bei df Freiheitsgraden zweiseitig nur mit Wahrscheinlichkeit p überschritten wird. */
export function tGrenze(p: number, df: number): number {
  let lo = 0, hi = 1;
  while (tWert2p(hi, df) > p && hi < 1e6) hi *= 2;
  for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (tWert2p(m, df) > p) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

const mittel = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Vergleicht Paare [alt, neu]. `identisch` = die Läufe selbst sind Zeichen für Zeichen gleich (Fingerabdruck am Ende).
 * Paare mit fehlenden Werten (z. B. Kernbruch nicht erreicht) zählen nicht mit.
 */
export function vergleiche(paare: readonly (readonly [number | undefined, number | undefined])[], m: Pick<Messung, 'art' | 'plus'>, identisch = false): Vergleich {
  const plus = m.plus ?? 0, fak = m.art === 'faktor';
  const auf = (v: number) => (fak ? Math.log(v + plus) : v), zurueck = (v: number) => (fak ? Math.exp(v) - plus : v), rel = (v: number) => (fak ? Math.exp(v) - 1 : v);
  const ok = paare.map(([a, b]) => [a === undefined ? NaN : auf(a), b === undefined ? NaN : auf(b)]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  const n = ok.length;
  if (!n) return { n, alt: NaN, neu: NaN, diff: NaN, von: NaN, bis: NaN, p: 1, urteil: identisch ? 'gleich' : 'zuwenig' };
  const alt = zurueck(mittel(ok.map(x => x[0]))), neu = zurueck(mittel(ok.map(x => x[1])));
  const d = ok.map(([a, b]) => b - a), md = mittel(d);
  if (identisch) return { n, alt, neu, diff: 0, von: 0, bis: 0, p: 1, urteil: 'gleich' };
  if (n < MIN_PAARE) return { n, alt, neu, diff: rel(md), von: NaN, bis: NaN, p: 1, urteil: 'zuwenig' };
  const se = Math.sqrt(d.reduce((a, x) => a + (x - md) ** 2, 0) / (n - 1) / n);
  if (se < 1e-12) { // alle Paare gleich verschoben: entweder gar kein Unterschied oder bei jedem Paar genau derselbe
    const null0 = Math.abs(md) < 1e-12;
    return { n, alt, neu, diff: rel(md), von: rel(md), bis: rel(md), p: null0 ? 1 : 0, urteil: null0 ? 'zufall' : 'echt' };
  }
  const p = tWert2p(md / se, n - 1), w = tGrenze(P_WAHRSCHEINLICH, n - 1) * se;
  return { n, alt, neu, diff: rel(md), von: rel(md - w), bis: rel(md + w), p, urteil: p < P_ECHT ? 'echt' : p < P_WAHRSCHEINLICH ? 'wahrscheinlich' : 'zufall' };
}

const zahl = (v: number) => { const a = Math.abs(v); return !Number.isFinite(v) ? '–' : a >= 1e5 ? v.toExponential(1) : a >= 100 ? String(Math.round(v)) : a >= 10 ? v.toFixed(1) : v.toFixed(2); };
const proz = (v: number) => (!Number.isFinite(v) ? '–' : v > 9 ? `×${zahl(v + 1)}` : `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(Math.abs(v) < 0.1 ? 1 : 0)} %`);
const plusminus = (v: number) => (!Number.isFinite(v) ? '–' : `${v >= 0 ? '+' : '−'}${zahl(Math.abs(v))}`);

/** Unterschied mit Bereich, z. B. „+8.2 % (−3.1 % bis +21 %)“. */
export function unterschiedText(v: Vergleich, m: Pick<Messung, 'art'>): string {
  const f = m.art === 'faktor' ? proz : plusminus;
  if (v.urteil === 'gleich') return '0';
  return Number.isFinite(v.von) ? `${f(v.diff)} (${f(v.von)} bis ${f(v.bis)})` : f(v.diff);
}

export function urteilText(v: Vergleich): string {
  switch (v.urteil) {
    case 'gleich': return '🟰 genau gleich';
    case 'echt': return `**✅ echt** (Zufall unter ${v.p < 0.001 ? '0,1' : (v.p * 100 + 0.05).toFixed(1).replace('.', ',')} %)`;
    case 'wahrscheinlich': return `🔶 wahrscheinlich echt (Zufall ${(v.p * 100).toFixed(0)} %), mit mehr Saaten nachprüfen`;
    case 'zufall': return v.diff === 0 && v.von === 0 && v.bis === 0 ? 'kein Unterschied' : '🎲 kann Zufall sein';
    case 'zuwenig': return `– zu wenige Paare (${v.n})`;
  }
}

/** Fertige Bericht-Tabelle: eine Zeile je Gruppe und Messgröße. */
export function vergleichTabelle(gruppen: { name: string; paare: { alt: Record<string, number | undefined>; neu: Record<string, number | undefined>; gleich: boolean }[] }[], mess: readonly Messung[]): string[] {
  const L = ['| Start | Messwert | alt | neu | Unterschied (95-%-Bereich) | Urteil |', '|---|---|---|---|---|---|'];
  for (const g of gruppen) {
    if (!g.paare.length) continue;
    const alle = g.paare.every(p => p.gleich);
    if (alle) { L.push(`| ${g.name} | alle | | | 0 | 🟰 genau gleich |`); continue; }
    for (const m of mess) {
      const v = vergleiche(g.paare.map(p => [p.alt[m.id], p.neu[m.id]] as const), m);
      if (!v.n) continue;
      const e = m.einheit ? ` ${m.einheit}` : '';
      const teil = v.n < g.paare.length ? ` (${v.n} von ${g.paare.length} Paaren)` : '';
      L.push(`| ${g.name} | ${m.name}${teil} | ${zahl(v.alt)}${e} | ${zahl(v.neu)}${e} | ${unterschiedText(v, m)} | ${urteilText(v)} |`);
    }
  }
  return L;
}
