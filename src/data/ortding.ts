// Runde 51: jede Gegend der Stollenkarte hat ein eigenes Ding, das man im Feld sieht und erlebt (Welt: world/ortding.ts).
// Von selbst wirkt es klein und gedeckelt, ein Klick zur richtigen Zeit bringt mehr. Dafür sind die reinen Prozente der
// Gegenden (stollenkarte.ts) etwas kleiner als vorher. Rein: Zahlen, Stand im Lauf und der Tipp „wofür nützt das gerade?“.
import type { GameState } from '../state';
import { MAT_NAME, matCost, type Mat } from './buildmats';
import { packCost } from './cards';
import { kernDepth } from './progress';
import type { OrtDef, OrtId } from './stollenkarte';
import { goalDef, UPGRADES } from './upgrades';
import { BUILDINGS, buildUnlocked } from './village';
import { mealCost } from './wurm';

export interface DingDef { name: string; /** kurz, auf der Karte */ kurz: string; /** einmal erklärt, wenn man zum ersten Mal da ist */ text: string }
export const DING: Record<OrtId, DingDef> = {
  gold: { name: 'Goldkäfer', kurz: 'Goldkäfer vergolden Blöcke', text: 'Goldkäfer fliegen von Block zu Block und vergolden ihn. Klick auf einen Käfer: drei auf einmal.' },
  nest: { name: 'Monster-Eier', kurz: 'Eier im Fels, Glibber als Lohn', text: 'Bricht ein Gelege auf, schlüpft ein Monster. Klick auf ein Gelege: Es schlüpft benommen. Alle geräumt gibt Glibber.' },
  pilz: { name: 'Sporenpilze', kurz: 'Sporen machen Krümel flink', text: 'Reife Pilze platzen, dann laufen alle Krümel schneller. Klick auf einen reifen Pilz: Die Sporen wirken länger.' },
  schatz: { name: 'Runen-Truhe', kurz: 'Drei Runen öffnen eine Truhe', text: 'In jeder Ebene stecken drei Runensteine. Sind alle abgebaut, taucht die Truhe auf. Selbst öffnen lohnt sich.' },
  pulver: { name: 'Pulverfässer', kurz: 'Fässer an einer langen Lunte', text: 'Geht ein Fass hoch, läuft der Funke zum nächsten. Klick auf ein freies Fass: größerer Knall.' },
  kristall: { name: 'Kristallblumen', kurz: 'Blumen schießen Lichtstrahlen', text: 'Reife Blumen schicken Strahlen in vier Richtungen durch den Fels. Klick auf eine reife Blume: Die Strahlen brechen ganze Blöcke.' },
  rast: { name: 'Teekessel', kurz: 'Heißer Tee macht munter', text: 'Pfeift der Kessel, trinken alle Krümel Tee und sind munter. Klick auf den vollen Kessel: Es gibt früher Tee.' },
  holz: { name: 'Riesenwurzel', kurz: 'Eine Wurzel wächst durch den Fels', text: 'Die Riesenwurzel bohrt sich Block für Block nach unten und gibt Holz. Klick auf die Spitze: Sie wächst ein Stück.' },
};

/** Späte Felder sind riesig (bis 5000 Blöcke): von allem gibt es dort mehr, 1 bis 6. `peak` = Blöcke am Anfang der Ebene. */
export const groesse = (peak: number) => Math.max(1, Math.min(6, peak / 700));

export const KAEFER = { n: 2, every: 17, fly: 1.3, ready: 7, max: 12, hand: 2, most: 6 };
export const GELEGE = { n: 3, most: 7, glibber: 3, stun: 5, hp: 0.5, maxMonsters: 14 };
export const PILZ = { n: 3, grow: 63, ripe: 0.7, dur: 10, hand: 15, cap: 22, speed: 1.3 };
export const RUNEN = { n: 3, sec: 45, hand: 1.6, wait: 14 };
export const FASS = { chains: 2, most: 7, n: 4, gap: 0.55 };
/** share: von selbst machen alle Strahlen zusammen höchstens diesen Teil des Krümel-Schadens. Ganze Blöcke auf einen
 *  Schlag waren in harten Ebenen viel zu stark (Wand 10 statt 17 min, Tempo +30 %). Nur ein Klick bricht sie ganz. */
export const BLUME = { max: 6, every: 20, grow: 24, burst: 36, len: 2, hand: 3, reach: 6, share: 0.08 };
/** Schaden je Block, wenn eine Blume von selbst aufgeht (`gr` = groesse, höchstens 1 + 4 × len Blöcke je Blume) */
export const blumeDmg = (dps: number, gr: number) => BLUME.share * dps * (BLUME.every / gr) / (1 + 4 * BLUME.len);
export const TEE = { every: 45, ready: 0.55, dur: 12, speed: 1.2, energy: 12 };
export const WURZEL = { every: 13, max: 14, len: 90, woodEach: 5, hand: 3, pause: 25, most: 42 };

/** Stand im Lauf (`s.run.ding`): gehört zu genau einer Ebene. Zellen als [Spalte, Reihe] bei `cols` Spalten. */
export interface DingState {
  id: OrtId; l: number; cols: number;
  c: [number, number][];
  /** je Zelle: 0 = noch da, 1 = erledigt (Pulver: Nummer der Kette + 2, solange heil) */
  d: number[];
  /** schon verbraucht (Käfer: vergoldet, Blumen: gepflanzt, Wurzel: gefressen) */
  n: number;
  /** Zeitgeber und Zustand */
  t: number; z: number;
}
export const newDing = (id: OrtId, l: number, cols: number): DingState => ({ id, l, cols, c: [], d: [], n: 0, t: 0, z: 0 });
export function fixDing(v: unknown): DingState | undefined {
  const o = v as Partial<DingState> | null;
  if (!o || typeof o !== 'object' || !(o.id! in DING) || ![o.l, o.cols, o.n, o.t, o.z].every(Number.isFinite)) return undefined;
  if (!Array.isArray(o.c) || !Array.isArray(o.d) || o.c.length > 99 || o.d.length !== o.c.length) return undefined;
  if (!o.c.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger)) || !o.d.every(Number.isFinite)) return undefined;
  return o as DingState;
}
/** Das Feld wuchs seitlich: neue Spalten kommen links und rechts dazu (wie Field.resize). */
export function shiftDing(d: DingState, cols: number) {
  const add = Math.floor((cols - d.cols) / 2);
  for (const p of d.c) p[0] += add;
  d.cols = cols;
}

/** Wächst die Wurzel weiter? Nur gerade Schritte, meist nach unten, nie zurück. `frei` = dort kommt sie durch. */
export function wurzelSchritt(path: [number, number][], frei: (x: number, y: number) => boolean, h: number): [number, number] | null {
  const [x, y] = path[path.length - 1], p = path[path.length - 2], from = p ? x - p[0] : 0;
  const war = (a: number, b: number) => path.some(q => q[0] === a && q[1] === b);
  const side = from || (h * 97 % 1 < 0.5 ? -1 : 1);
  const lang = path.length > 3 && path.slice(-4).every(q => q[1] === y); // nie ewig quer
  const order: [number, number][] = h < (from ? 0.55 : 0.68) || lang ? [[x, y + 1], [x + side, y], [x - side, y]] : [[x + side, y], [x, y + 1], [x - side, y]];
  return order.find(([a, b]) => !war(a, b) && frei(a, b)) ?? null;
}

/** Holz je so vielen gefressenen Blöcken ein halber Baum, am Ende (`fertig`) noch einer. */
export const wurzelHolz = (n: number, perTree: number, fertig = false) => fertig ? perTree : n % WURZEL.woodEach === 0 ? Math.max(1, Math.round(perTree / 2)) : 0;

/** Welchem freigeschalteten, noch nicht gebauten Gebäude fehlt gerade dieses Material? */
function fehlt(s: GameState, m: Mat): string | null {
  const id = BUILDINGS.find(b => !(s.upgrades[b] > 0) && buildUnlocked(b, s) && (matCost(s, b)[m] || 0) > (s.mats[m] || 0));
  const u = id && UPGRADES.find(q => q.id === id);
  return u ? `Dir fehlt ${MAT_NAME[m]}: ${u.name}` : null;
}
export interface Nutzen { text: string; /** passt gerade besonders gut */ gut: boolean }
/** Wofür nützt diese Gegend gerade? Erst was fehlt, sonst wozu sie allgemein gut ist. `tief` = Tiefe, in der sie beginnt. */
export function nutzen(s: GameState, o: OrtDef, tief: number, rabatt = 0): Nutzen {
  const ja = (text: string): Nutzen => ({ text, gut: true }), so = (text: string): Nutzen => ({ text, gut: false });
  const kern = kernDepth(s), nah = tief < kern && tief > kern - 45;
  switch (o.id) {
    case 'holz': { const t = fehlt(s, 'holz'); return t ? ja(t) : so('Gut für Holz'); }
    case 'nest': {
      const t = fehlt(s, 'glibber'); if (t) return ja(t);
      const w = s.run.wurm, c = w ? mealCost(w, 'glibber') : null;
      return c !== null && c > (s.mats.glibber || 0) ? ja('Dir fehlt Glibber für den Wurm') : so('Gut für Glibber');
    }
    case 'gold': { const u = goalDef(s); return u ? ja(`Erz fürs Spar-Ziel: ${u.name}`) : so('Gut für Erz'); }
    case 'schatz': return s.packs === 0 && s.shards < packCost(s.packsOpened, rabatt) ? ja('Splitter fürs nächste Pack') : so('Gut für Splitter und Münzen');
    case 'rast': return nah ? ja('Der Kern ist nah: Hier geht es leichter') : so('Gut, um schnell tiefer zu kommen');
    case 'pulver': return nah ? ja('Der Kern ist nah: Sprengen hilft') : so('Gut für viele Blöcke auf einmal');
    case 'pilz': return so('Gut, um schneller voranzukommen');
    case 'kristall': return so('Gut für große Erz-Funde');
  }
}
