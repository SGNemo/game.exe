// Dorfleben (Runde 6): Bewohner mit Jobs, Dorffeste und was die Gebäude-Info zeigt.
// Reine Inhalte und Zahlen; das Verhalten steckt in src/world/villagelife.ts.

/** Was ein Bewohner gerade trägt (Sprites im Sheet `ore`, sonst Platzhalter). */
export type Carry = '' | 'bread' | 'pack' | 'book' | 'coin' | 'log' | 'bucket' | 'flour' | 'tool' | 'veg';
/** Arbeits-Bewegung am Arbeitsplatz (Sheet `villager_job`, sonst Platzhalter). */
export type WorkAnim = 'chop' | 'hammer' | 'stir' | 'sell' | 'dig' | 'read' | 'pump';

export interface JobDef {
  id: string;
  /** Name für die Gebäude-Info („Hier arbeitet: …“) */
  name: string;
  /** Gebäude, das gebaut sein muss (Stufe > 0); 'house' = so viele Häuser wie minHouses */
  need: string;
  minHouses?: number;
  /** Arbeitsplatz (Prop-Art im Dorf) und wohin geliefert wird */
  at: string;
  to: string[];
  carry: Carry;
  work: WorkAnim;
  /** Sekunden am Arbeitsplatz */
  workSec: number;
}

/**
 * Jobs der Bewohner. Jeder Job wird höchstens einmal vergeben (Holzfäller ab vielen Häusern zweimal),
 * in dieser Reihenfolge. Ziele: Prop-Arten; 'house' = irgendein Haus, 'shaft' = Schacht.
 */
export const JOBS: JobDef[] = [
  { id: 'holz', name: 'Holzfäller', need: 'house', minHouses: 2, at: 'tree', to: ['woodpile'], carry: 'log', work: 'chop', workSec: 4 },
  { id: 'wasser', name: 'Wasserträgerin', need: 'well', at: 'well', to: ['house', 'campfire', 'bakery'], carry: 'bucket', work: 'pump', workSec: 2 },
  { id: 'schmied', name: 'Schmied', need: 'smithy', at: 'smithy', to: ['shaft'], carry: 'tool', work: 'hammer', workSec: 5 },
  { id: 'baecker', name: 'Bäckerin', need: 'bakery', at: 'bakery', to: ['house', 'tavern'], carry: 'bread', work: 'stir', workSec: 3 },
  { id: 'haendler', name: 'Händler', need: 'stall', at: 'stall', to: ['bank', 'storehouse', 'house'], carry: 'coin', work: 'sell', workSec: 7 },
  { id: 'gaertner', name: 'Gärtnerin', need: 'house', minHouses: 6, at: 'garden_patch', to: ['tavern', 'house'], carry: 'veg', work: 'dig', workSec: 4 },
  { id: 'mueller', name: 'Müller', need: 'windmill', at: 'windmill', to: ['bakery', 'storehouse', 'house'], carry: 'flour', work: 'stir', workSec: 4 },
  { id: 'buecher', name: 'Bücherwurm', need: 'library', at: 'library', to: ['house', 'observatory'], carry: 'book', work: 'read', workSec: 5 },
  { id: 'holz2', name: 'Holzfäller', need: 'house', minHouses: 10, at: 'tree', to: ['woodpile'], carry: 'log', work: 'chop', workSec: 4 },
];

/** Welche Jobs gibt es gerade? L = Stufe eines Upgrades (house = Häuserzahl). */
export function openJobs(L: (id: string) => number): JobDef[] {
  return JOBS.filter(j => j.need === 'house' ? L('house') >= (j.minHouses ?? 1) : L(j.need) > 0);
}

// ---------------- Dorffeste ----------------
export interface FestDef {
  id: string;
  name: string;
  /** Untertitel im Banner: was das Fest bringt */
  sub: string;
  /** Gebäude, das dafür stehen muss */
  need: string;
  /** Runde 49: ohne Raketen, Konfetti-Regen und Festgeschenk */
  calm?: boolean;
  /** nur nachts (mit Feuerwerk) */
  night?: boolean;
  dur: number;
  /** Faktoren während des Fests: Tempo, Schaden, Erz */
  speed: number; dmg: number; ore: number;
  color: string;
  /** Runde 16: was am Festplatz aufgebaut wird (Optik) */
  deco: FestDeco;
  /** Runde 16: kommt nicht per Zufall, sondern zu einem Anlass (Kernbruch-Feier) */
  special?: boolean;
}

/** Runde 16: Fest-Aufbauten am Festplatz (nur Optik). */
export type FestDeco = 'drum' | 'pumpkin' | 'cake' | 'lukas' | 'lantern' | 'scope' | 'core' | 'punsch';

/** Dorffeste als Zufallsereignis. Wirkung klein und kurz: ein Fest ist Stimmung, kein Pflicht-Termin. */
export const FESTS: FestDef[] = [
  { id: 'tanz', name: 'Tanzfest', sub: 'alle tanzen ums Feuer · Krümel ×1,25 Tempo', need: 'campfire', dur: 90, speed: 1.25, dmg: 1, ore: 1, color: '#ffb36a', deco: 'drum' },
  { id: 'ernte', name: 'Erntefest', sub: 'der Markt feiert · Erz ×1,3', need: 'stall', dur: 90, speed: 1, dmg: 1, ore: 1.3, color: '#ffd76a', deco: 'pumpkin' },
  { id: 'kuchen', name: 'Kuchenfest', sub: 'Kuchen für alle · ×1,2 Tempo und Schaden', need: 'bakery', dur: 90, speed: 1.2, dmg: 1.2, ore: 1, color: '#ff9ad0', deco: 'cake' },
  { id: 'hammer', name: 'Hammerfest', sub: 'Hau den Krümel! · Schaden ×1,3', need: 'smithy', dur: 90, speed: 1, dmg: 1.3, ore: 1, color: '#ff7a5a', deco: 'lukas' },
  { id: 'laternen', name: 'Laternenfest', sub: 'Lichter und Feuerwerk · Erz ×1,2, Tempo ×1,15', need: 'lanterns', night: true, dur: 100, speed: 1.15, dmg: 1, ore: 1.2, color: '#9fe8ff', deco: 'lantern' },
  { id: 'sterne', name: 'Sternennacht', sub: 'alle schauen in den Himmel · Schaden ×1,25, Erz ×1,1', need: 'observatory', night: true, dur: 100, speed: 1, dmg: 1.25, ore: 1.1, color: '#c8b0ff', deco: 'scope' },
  { id: 'kern', name: 'Kernbruch-Feier', sub: 'das Dorf feiert den Kernbruch · ×1,15 Tempo und Schaden', need: 'campfire', dur: 120, speed: 1.15, dmg: 1.15, ore: 1, color: '#ffe08a', deco: 'core', special: true },
  // Runde 45: nur in der Winterfest-Zeit (data/winterfest.ts), dann jedes zweite Fest, rund um den Baum
  { id: 'punsch', name: 'Punschabend', sub: 'heißer Punsch am Winterbaum · ×1,15 Tempo und Schaden', need: 'campfire', dur: 90, speed: 1.15, dmg: 1.15, ore: 1, color: '#ff9a8a', deco: 'punsch', special: true },
  // Runde 49: die zwei besonderen Momente im Winterfest (Klick auf Sack bzw. Kiste am Baum, je Winter einmal)
  { id: 'bescherung', name: 'Bescherung', sub: 'alle packen am Baum aus · ×1,15 Tempo und Schaden', need: 'campfire', dur: 90, speed: 1.15, dmg: 1.15, ore: 1, color: '#ffcf8a', deco: 'punsch', special: true, calm: true },
  { id: 'silvester', name: 'Silvester', sub: 'Feuerwerk über dem Dorf · ×1,15 Tempo und Schaden', need: 'campfire', dur: 80, speed: 1.15, dmg: 1.15, ore: 1, color: '#a8b8f0', deco: 'punsch', special: true, calm: true },
];
export const FEST_BY_ID: Record<string, FestDef> = Object.fromEntries(FESTS.map(f => [f.id, f]));

/** Ab so vielen Häusern (und mit Lagerfeuer) gibt es Dorffeste. */
export const FEST_MIN_HOUSES = 4;
/** Erstes Fest so viele Sekunden nach der Bedingung, danach zufällig zwischen MIN und MAX. */
export const FEST_FIRST = 240;
export const FEST_GAP_MIN = 900, FEST_GAP_MAX = 1500;

/**
 * Runde 16: Festgeschenk. Über dem Festplatz schwebt ein Geschenk am Ballon. Wer es anklickt, bekommt
 * so viele Sekunden Erz-Einkommen als Bonus, und das Fest dauert etwas länger. Wer nicht klickt, verpasst
 * nur das Extra (der Ballon fliegt am Ende davon).
 */
export const FEST_GIFT_SEC = 45;
export const FEST_GIFT_EXTEND = 20;

/** Zufälliger Abstand bis zum nächsten Fest (r = Zufallszahl 0..1). */
export const festGap = (r: number) => FEST_GAP_MIN + (FEST_GAP_MAX - FEST_GAP_MIN) * r;

/** Feste, die gerade möglich sind (Nacht-Feste nur nachts, Tag-Feste immer). */
export function possibleFests(L: (id: string) => number, night: boolean): FestDef[] {
  if (L('house') < FEST_MIN_HOUSES || L('campfire') <= 0) return [];
  return FESTS.filter(f => !f.special && L(f.need) > 0 && (!f.night || night));
}

// ---------------- Anlaufstellen (Gratis-Plätze im Dorf) ----------------
/** Kleine Plätze ohne Upgrade, die mit dem Dorf wachsen und zu denen Bewohner gehen. */
export const SPOTS: { kind: string; name: string; minHouses: number; text: string }[] = [
  { kind: 'woodpile', name: 'Holzplatz', minHouses: 2, text: 'Hier stapelt der Holzfäller seine Scheite.' },
  { kind: 'notice_board', name: 'Schwarzes Brett', minHouses: 4, text: 'Aushänge: wann das nächste Dorffest ist und was im Dorf gerade los ist.' },
  { kind: 'garden_patch', name: 'Gemüsebeet', minHouses: 6, text: 'Die Gärtnerin zieht hier Kürbisse und Rüben für die Taverne.' },
];

/** Maibaum: steht nach dem ersten Dorffest für immer (im Lauf) am Festplatz. */
export const MAYPOLE = { kind: 'maypole', name: 'Maibaum', text: 'Erinnert an das erste Dorffest. Hier wird bei jedem Fest getanzt.' };

/** Zeit hübsch: „42 s“, „3 min 5 s“, „12 min“. */
export function fmtLeft(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), r = s % 60;
  return m < 10 && r ? `${m} min ${r} s` : `${m} min`;
}
