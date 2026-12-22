// Runde 35 (Wunsch der Person: „kontrollierte Zufälligkeit, kein Slop“; Bewertung Paket A: späte Felder wirken wie
// Erz-Konfetti, fast jeder Block ein buntes Bild mit Leuchthof). Nur Optik, rein (ohne DOM) + Test tests/erzruhe.test.ts.
//
// Regeln:
// - Erz-Anteil je Feld (`share`): je mehr Erz, desto ruhiger wird gezeichnet.
// - Leit-Erz je Bereich (`lead`): das häufigste Erz im Umkreis LEAD_R. Nur das Leit-Erz zeigt große Erz-Blöcke
//   und leuchtet; andere Erze daneben sind kleine Körner (bei viel Erz die armen, ganz kleinen).
// - Große Brocken werden mit steigendem Anteil seltener (`bigChance`), Leuchten nur jeder n-te Block (`glowStep`).
// Erz-Art, Menge und Wert ändern sich nicht: es ist nur, was das Auge sieht.

/** Umkreis (Zellen) für das Leit-Erz */
export const LEAD_R = 4;
/** ab diesem Erz-Anteil wird es ruhiger, bei CALM_FULL ganz */
export const CALM_FROM = 0.1, CALM_FULL = 0.3;
/** Anteil großer Einzel-Erze: normal (wie bisher) und bei vollem Erz */
export const BIG_NORMAL = 0.42, BIG_CALM = 0.12;

export interface OreCalm { share: number; lead: string[]; leadSp: string[] }

/** häufige Ding-Sonderblöcke, die bei viel „Bunt“ ruhiger werden (seltene wie Schatz/Tresor bleiben immer klar) */
export const CALM_SPECIALS: ReadonlySet<string> = new Set(['gold', 'coin', 'shard', 'bomb', 'laser']);

/** 0 = ruhig wie bisher, 1 = viel Erz (ganz ruhig) */
export function calmLevel(share: number): number {
  return Math.max(0, Math.min(1, (share - CALM_FROM) / (CALM_FULL - CALM_FROM)));
}

/** Anteil großer Einzel-Erze beim Leit-Erz */
export function bigChance(share: number): number {
  return BIG_NORMAL + (BIG_CALM - BIG_NORMAL) * calmLevel(share);
}

/** nur jeder n-te Erz-/Sonderblock leuchtet */
export function glowStep(share: number): number {
  return 1 + Math.round(calmLevel(share) * 3);
}

/**
 * Erz-Anteil und Leit-Erz je Zelle. ore(i) = Erz-Name oder '' (kein Erz), counts(i) = zählt die Zelle mit
 * (normale Blöcke, kein fester Fels/Höhle). Sonderblöcke zählen als „bunt“ für den Anteil.
 */
export function oreCalmMap(cols: number, rows: number, ore: (i: number) => string, counts: (i: number) => boolean, special: (i: number) => string): OreCalm {
  let tot = 0, bunt = 0;
  for (let i = 0; i < cols * rows; i++) {
    if (!counts(i)) continue;
    tot++;
    if (ore(i) || special(i)) bunt++;
  }
  const share = tot ? bunt / tot : 0;
  const sp = (i: number) => { const v = special(i); return CALM_SPECIALS.has(v) ? v : ''; };
  return { share, lead: leadMap(cols, rows, ore), leadSp: leadMap(cols, rows, sp) };
}

/** je Zelle mit Wert: der häufigste Wert im Umkreis LEAD_R (bei Gleichstand der eigene) */
function leadMap(cols: number, rows: number, val: (i: number) => string): string[] {
  const lead: string[] = new Array(cols * rows).fill('');
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const own = val(y * cols + x);
    if (!own) continue;
    const n = new Map<string, number>();
    for (let dy = -LEAD_R; dy <= LEAD_R; dy++) for (let dx = -LEAD_R; dx <= LEAD_R; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
      const o = val(yy * cols + xx);
      if (o) n.set(o, (n.get(o) ?? 0) + 1);
    }
    // bei Gleichstand gewinnt das eigene (sonst wäre ein ausgeglichener Rand willkürlich)
    let best = own, bn = n.get(own) ?? 0;
    for (const [o, c] of n) if (c > bn) { best = o; bn = c; }
    lead[y * cols + x] = best;
  }
  return lead;
}

/**
 * Wie ein Einzel-Erz gezeigt wird: big = großer Erz-Block, dens = gezeigte Dichte (0 = kleine Körner).
 * Ohne viel Erz genau wie bisher (isBigOre-Regel), sonst Leit-Erz groß/normal, andere klein.
 */
export function singleLook(ore: string, lead: string, dens: number, hh: number, share: number): { big: boolean; dens: number } {
  const lv = calmLevel(share);
  const roll = ((hh >>> 9) % 100) / 100;
  if (lv <= 0) return { big: dens === 2 || roll < BIG_NORMAL, dens };
  if (ore !== lead) return { big: false, dens: lv > 0.5 ? 0 : Math.min(dens, 1) };
  return { big: (dens === 2 && roll < 0.5 + 0.5 * (1 - lv)) || roll < bigChance(share), dens };
}

/** Darf dieser Block leuchten? Nicht-Leit-Erze leuchten bei viel Erz nicht, sonst nur jeder glowStep-te. */
export function glowOk(ore: string, lead: string, hh: number, share: number): boolean {
  const lv = calmLevel(share);
  if (lv <= 0) return true;
  if (ore && lead && ore !== lead) return false;
  return ((hh >>> 4) % glowStep(share)) === 0;
}

/** Deckkraft fertiger Erz-Bilder (Zonen-Erz, Erz ohne eigene Körner-Fassung): Nicht-Leit-Erz bis QUIET_ALPHA */
export const QUIET_ALPHA = 0.4;
export function quietAlpha(ore: string, lead: string, share: number): number {
  if (!ore || !lead || ore === lead) return 1;
  return 1 - (1 - QUIET_ALPHA) * calmLevel(share);
}

/** Deckkraft häufiger Ding-Sonderblöcke (Gold, Bombe, Splitter …): das Leit-Ding im Bereich bleibt klar, andere bis SPECIAL_ALPHA */
export const SPECIAL_ALPHA = 0.5;
export function specialAlpha(sp: string, leadSp: string, share: number): number {
  if (!CALM_SPECIALS.has(sp) || !leadSp || sp === leadSp) return 1;
  return 1 - (1 - SPECIAL_ALPHA) * calmLevel(share);
}

/**
 * Runde 51 (Wunsch der Person: „Rand voller Löcher, rosa Punkt auf jedem Block“): die kleine Kugel, die aus
 * freiliegendem Erz spitzt, saß auf JEDEM Erz-Block an derselben Stelle oben rechts. Spät, wenn die Zonen-Erze
 * fast alles Erz ersetzen, war das ein Punkt-Raster. Jetzt: dicke Adern immer, sonst nur jeder PEEK_STEP-te
 * (bei viel Erz nur noch das Leit-Erz über `glowOk`), und die Stelle wechselt je Block (`peekSpot`).
 */
export const PEEK_STEP = 3;
export function peekOk(dens: number, hh: number, glows: boolean): boolean {
  if (!glows) return false;
  return dens === 2 || ((hh >>> 11) % PEEK_STEP) === 0;
}
const PEEK_SPOTS: readonly [number, number][] = [[4, -4], [-4, -4], [5, -2], [-5, -2], [2, -5], [-2, -5], [4, 3], [-4, 3]];
/** Wo die Kugel aus dem Block spitzt (Abstand zur Mitte), fest je Block. */
export function peekSpot(hh: number): [number, number] { return PEEK_SPOTS[(hh >>> 13) % PEEK_SPOTS.length]; }
