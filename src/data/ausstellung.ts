// Runde 49: Kuriositäten-Ausstellung. Vorher brachte jede Kuriosität still +0,5 % Schaden, und ab dem 16. Fund gar nichts mehr.
// Jetzt stehen bis zu drei Lieblingsstücke im Regal vor dem Forscherhaus. Jedes Stück gehört zu einem Thema und wirkt;
// je mehr man insgesamt gefunden hat, desto stärker wirken alle drei (jeder weitere Fund zählt also). Drei gleiche Themen = Themen-Schau.
// Der alte Schaden-Bonus (curioDmg) bleibt zusätzlich, wie er war. Rein: getestet in tests/ausstellung49.test.ts.
import type { CurioState } from './curios';
import { SLIM } from './schlank';

export type Thema = 'kraft' | 'erz' | 'tempo' | 'karten' | 'reise';
export const THEMEN: Record<Thema, { name: string; text: string; color: string; base: number }> = {
  kraft: { name: 'Kraft', text: 'Schaden', color: '#ff8a6a', base: 0.02 },
  erz: { name: 'Reichtum', text: 'Erz', color: '#ffd166', base: 0.02 },
  tempo: { name: 'Schwung', text: 'Lauf-Tempo', color: '#8af0b0', base: 0.02 },
  karten: { name: 'Glück', text: 'Splitter', color: '#ff9ad0', base: 0.03 },
  reise: { name: 'Fernweh', text: SLIM ? 'Erfahrung' : 'Reise-Tempo', color: '#8ad0ff', base: SLIM ? 0.04 : 0.05 }, // im Hauptspiel gibt es keine Reisen
};
const LISTE: Record<Thema, string> = {
  kraft: 'holzschwert zischblock kruemelibur leuchtstab goetze atemhelm schicksalsglut seehand arbeitsmuetze ballgesicht',
  erz: 'frageblock ring xmarke viererstein monolith schlitten gluecksschwein grosserkuerbis',
  tempo: 'handtuch zeitkondensator rastfeuer zweikugeln mampfkreis eilhase schaltfrosch kuchen sternkatze',
  karten: 'muecke teil3 teil3b teil3c gefaehrtenwuerfel goldticket kleeblatt schwarzekatze fangkugel',
  reise: 'zeitkabine mondrad planwagen kleinplanet dauerplatte mondrakete leuchtnase papierfisch',
};
export const THEMA_OF: Record<string, Thema> = {};
for (const [t, l] of Object.entries(LISTE)) for (const id of l.split(' ')) THEMA_OF[id] = t as Thema;

/** Plätze im Regal: 1 ab dem ersten Fund, 2 ab dem vierten, 3 ab dem neunten. */
export const PLATZ_AB = [1, 4, 9];
export const plaetze = (n: number) => PLATZ_AB.filter(a => n >= a).length;
/** Jeder Fund macht alle ausgestellten Stücke um so viel stärker (Anteil der Grundwirkung). */
export const FUND_PLUS = 0.05;
export const SCHAU_BONUS = 1.25;

const foundCount = (c: CurioState | undefined) => Object.keys(c?.found || {}).length;
/** Was gerade ausgestellt ist (nur Gefundenes, höchstens so viele wie Plätze). Leere Plätze füllt der Kustos mit den ältesten Funden. */
export function ausgestellt(c: CurioState | undefined): string[] {
  if (!c) return [];
  const n = plaetze(foundCount(c)), out: string[] = [];
  for (const id of c.show || []) if (c.found[id] && !out.includes(id) && out.length < n) out.push(id);
  if (out.length < n) for (const id of Object.keys(c.found).sort((a, b) => c.found[a] - c.found[b] || (a < b ? -1 : 1))) if (out.length < n && !out.includes(id)) out.push(id);
  return out;
}
/** Wirkung eines Stücks (Anteil, z. B. 0,03). */
export const stueckWirkung = (id: string, found: number, schau = false) => (THEMEN[THEMA_OF[id]]?.base ?? 0) * (1 + FUND_PLUS * found) * (schau ? SCHAU_BONUS : 1);
export const istSchau = (ids: string[]) => ids.length === 3 && ids.every(i => THEMA_OF[i] === THEMA_OF[ids[0]]);
export function ausstellungBonus(c: CurioState | undefined): Record<Thema, number> {
  const out: Record<Thema, number> = { kraft: 0, erz: 0, tempo: 0, karten: 0, reise: 0 };
  const ids = ausgestellt(c), n = foundCount(c), schau = istSchau(ids);
  for (const id of ids) out[THEMA_OF[id]] += stueckWirkung(id, n, schau);
  return out;
}
/** Stück auf einen Platz stellen (steht es schon woanders, tauschen die beiden). */
export function stelleAus(c: CurioState, id: string, platz: number): boolean {
  const ids = ausgestellt(c);
  if (!c.found[id] || platz < 0 || platz >= ids.length) return false;
  const alt = ids.indexOf(id);
  if (alt >= 0) ids[alt] = ids[platz];
  ids[platz] = id;
  c.show = ids;
  return true;
}
