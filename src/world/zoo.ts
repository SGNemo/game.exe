// Tiergarten (Runde 4): Käfige im Untergrund, Befreien, Tiere im Dorf anschauen und streicheln.
// Ablauf: Ein neues Feld ab ZOO_DEPTH bekommt ab und zu einen Käfig-Block (Field.special 'cage').
// Bricht er, steht ein offener Käfig da; Krümel in der Nähe knacken das Schloss von selbst
// (ein Klick ruckelt kräftig mit). Das Tier hüpft dann in hohem Bogen ins Dorf in den Tiergarten.
// Im Tiergarten laufen die Tiere herum; ein Herz-Bläschen zeigt, wer gestreichelt werden will.
// Streicheln: Herzen, Ton und „Streichel-Glück“ (alles Erz eine Weile mehr). Ein Tierpfleger macht das später von selbst.
// Grafik: Platzhalter aus Rechtecken (Tier-Sprites kommen in der Grafik-Runde, Namen siehe ROADMAP.md).
import { noteMoment } from '../data/recap';
import { sfx } from '../sfx';
import { pct } from '../format';
import { asleep, BIOME_FAVS, FAV_PET_DUR, NIGHT_GLOW, ANIMAL_BY_ID, ANIMALS, BABY_LEVEL, BABY_MAX, cagesPerField, FEED_EVERY, FEED_PER, friendLevel, friendPoints, BONUS_NAME, HELPERS, helperEvery, RARITY_COLOR, RARITY_NAME, rollAnimal, SHINY_CHANCE, ZOO_DEPTH, type AnimalDef, type HelperDef } from '../data/zoo';
import { fmt } from '../format';
import { BLOCK, GROUND_Y, type Field } from './field';
import { glow } from './glow';
import { drawSprite, hasAnim } from '../assets';
import { openZooAlbum } from '../ui/zoo';
import type { Game } from './game';
import { outlined } from './label';
import { dayPhase, daylight } from './sky';
import { surfaceBiome } from '../data/surface';

const rnd = Math.random;

interface Cage { x: number; y: number; id: string; prog: number; shake: number; age: number; rare: boolean }
interface Hopper { x0: number; y0: number; t: number; dur: number; id: string }
interface Pet { id: string; x: number; tx: number; wait: number; dir: number; hop: number; ready: number; love: number; n: number; shiny: boolean; baby: boolean; eat: number; sleep: number; yawn: number;
  /** Runde 13 (nur Optik): wohin das Tier gerade will (Teich trinken, mit einem Freund spielen, zu Mama) und Trink-Zeit */
  goal?: 'pond' | 'play' | 'mom' | ''; drink?: number; pal?: Pet }
/** Runde 6: ein Helfer-Tier unterwegs (hin, Aufgabe erledigen, zurück). */
interface Errand { id: string; x0: number; y0: number; x1: number; y1: number; t: number; dur: number; back: boolean; act: () => void; shiny: boolean }
const FOOD_KINDS = ['beere', 'pilz', 'moos'];
const FOOD_COL: Record<string, string> = { beere: '#ff5a7a', pilz: '#e0a070', moos: '#7ad07a' };
/** Shiny-Tiere: goldene Tönung. */
const SHINY_TINT = '#ffe08a';
interface Heart { x: number; y: number; vy: number; life: number; big: boolean }

/** Breite des Tiergartens im Dorf (Welt-Pixel). */
export const GARDEN_W = 128;
/** Runde 13: Teich im Tiergarten (relativ zur Mitte), dort trinken die Tiere. */
const POND_X = GARDEN_W / 2 - 20;
/** Abklingzeit, bis ein Tier wieder gestreichelt werden will (s). */
export const PET_COOLDOWN = 25;
/** Ab dieser Tiefe steht der (noch leere) Tiergarten als Vorgeschmack im Dorf. */
export const GARDEN_TEASE = 50;

export class Zoo {
  cages: Cage[] = [];
  private hoppers: Hopper[] = [];
  private pets: Pet[] = [];
  /** Runde 11: wo die Tiere im Dorf gerade stehen (für den Kino-Modus). */
  petSpots(): { x: number }[] { return this.pets; }
  private hearts: Heart[] = [];
  /** Runde 12: Noten über Lieblingstieren */
  private notes: { x: number; y: number; life: number }[] = [];
  private lastField: Field | null = null;
  /** Restzeit Streichel-Glück (s) */
  buff = 0;
  private keeperT = 0;
  private petKey = '';
  private loaded = false;
  private feedT = 0;
  private helpT: Record<string, number> = {};
  private errands: Errand[] = [];
  private foodPops: { x: number; y: number; vy: number; life: number; kind: string }[] = [];

  constructor(private g: Game) {}

  private get z() { return this.g.s.zoo; }
  /** Steht der Tiergarten schon im Dorf? */
  hasGarden(): boolean { return (this.z?.freed || 0) > 0 || (this.g.s.totals?.maxDepth || 0) >= GARDEN_TEASE; }
  /** Erz-Faktor durch Streichel-Glück */
  valueMult(): number { return this.buff > 0 ? 1 + this.g.st.zoo.petBuff : 1; }

  // ---------------- Käfige ----------------
  /** Neues Feld: Käfig-Blöcke verteilen (nur ab ZOO_DEPTH, eher in der unteren Hälfte). */
  seed(f: Field) {
    const depth = f.depth0 + f.rows / 2;
    const n = cagesPerField(depth, this.g.s.upgrades.kaefigspur || 0);
    let want = Math.floor(n) + (rnd() < n - Math.floor(n) ? 1 : 0);
    for (let tries = 0; want > 0 && tries < 200; tries++) {
      const y = Math.floor(2 + (f.rows - 2) * (0.35 + 0.65 * rnd()));
      const i = f.at(Math.floor(rnd() * f.cols), Math.min(f.rows - 1, y));
      if (i < 0 || !f.isMinable(i) || f.special[i] || f.link[i] >= 0) continue;
      f.special[i] = 'cage';
      want--;
    }
  }

  /** Ein Käfig-Block ist zerbrochen: der Käfig liegt jetzt frei. */
  onBreak(x: number, y: number, depth: number) {
    this.spawnCage(x, y, depth);
  }

  /**
   * Setzt einen offenen Käfig an Welt-Koordinaten ab (auch für die Expedition).
   * rare = seltenere Tiere wahrscheinlicher.
   */
  spawnCage(x: number, y: number, depth: number, rare = false, forceId?: string) {
    const a = (forceId && ANIMAL_BY_ID[forceId]) || rollAnimal(Math.max(depth, ZOO_DEPTH), this.z.animals, rare);
    this.cages.push({ x, y, id: a.id, prog: 0, shake: 0, age: 0, rare });
    this.syncPending();
    const g = this.g;
    g.ring(x, y, '#ffe08a', 16);
    g.sparkle(x, y, 10);
    g.float(x, y - 14, 'KÄFIG!', '#ffe08a', 9);
    if (g.onScreen(x, y)) sfx('relic', 0.8);
    this.g.rewards.toast({ text: 'Ein Käfig im Untergrund!', sub: `Darin sitzt ${a.name}. Die Krümel knacken das Schloss, ein Klick hilft mit.`, color: RARITY_COLOR[a.rarity] });
  }

  private syncPending() {
    this.z.pending = this.cages.map(c => c.id);
  }

  /** Käfig offen: Tier hüpft ins Dorf. */
  private release(c: Cage) {
    const g = this.g, a = ANIMAL_BY_ID[c.id];
    g.confetti(c.x, c.y, 50);
    g.ring(c.x, c.y, RARITY_COLOR[a.rarity], 26);
    g.sparkle(c.x, c.y, 16);
    g.float(c.x, c.y - 16, 'FREI!', '#ffffff', 10);
    g.shake = Math.max(g.shake, 4);
    if (g.onScreen(c.x, c.y)) sfx(a.rarity === 'legendary' ? 'legendary' : a.rarity === 'epic' ? 'epic' : 'ultra');
    this.hoppers.push({ x0: c.x, y0: c.y, t: 0, dur: 2.2 + Math.min(1.5, Math.abs(c.y - GROUND_Y) / 300), id: c.id });
  }

  /** Tier ist im Tiergarten angekommen: zählen, Bonus, Banner. */
  private arrive(id: string) {
    const g = this.g, z = this.z, a = ANIMAL_BY_ID[id];
    if (!a) return;
    const before = z.animals[id] || 0;
    const ptsBefore = friendPoints(z, id);
    z.animals[id] = before + 1;
    z.freed++;
    const shiny = rnd() < SHINY_CHANCE;
    if (shiny) z.shiny[id] = (z.shiny[id] || 0) + 1;
    noteMoment(g.s, 'hero', `${shiny ? 'Shiny-' : ''}${a.name} befreit`, shiny ? 45 : 18 + 4 * (['common', 'rare', 'epic', 'legendary'].indexOf(a.rarity) + 1));
    const lvlBefore = friendLevel(ptsBefore), lvl = friendLevel(friendPoints(z, id));
    g.refreshStats();
    g.emit('stats');
    const gx = this.gardenX();
    g.confetti(gx, GROUND_Y - 10, 40);
    g.sparkle(gx, GROUND_Y - 10, 12);
    for (let k = 0; k < 6; k++) this.hearts.push({ x: gx + (rnd() - 0.5) * 30, y: -10, vy: -14 - rnd() * 10, life: 1.6, big: true });
    if (shiny) {
      g.banner = { text: 'SHINY-TIER!', sub: `Ein goldener ${a.name} glitzert im Tiergarten · zählt wie ${3} Tiere für die Freundschaft`, life: 4.5, color: '#ffe08a' };
      for (let k = 0; k < 3; k++) g.ring(gx, GROUND_Y - 10, ['#ffe08a', '#ffffff', '#ffd166'][k], 30 + k * 18);
      g.sparkle(gx, GROUND_Y - 10, 40);
      sfx('legendary');
    } else if (!before) {
      g.banner = { text: 'NEUES TIER!', sub: `${a.name} (${RARITY_NAME[a.rarity]}) zieht in den Tiergarten · ${BONUS_NAME[a.bonus]} +${pct(a.per)} für immer`, life: 3.6, color: RARITY_COLOR[a.rarity] };
      sfx('holo');
    } else if (lvl > lvlBefore) {
      g.rewards.toast({ text: `Freundschaft mit ${a.name}: Stufe ${lvl}!`, sub: `${BONUS_NAME[a.bonus]} +${pct(a.per * lvl)} für immer`, color: RARITY_COLOR[a.rarity] });
      sfx('win');
    } else {
      g.rewards.toast({ text: `Noch ein ${a.name}!`, sub: `jetzt ${before + 1} im Tiergarten · nächste Freundschaft bei mehr Tieren`, color: RARITY_COLOR[a.rarity] });
      sfx('win', 1.2);
    }
  }

  // ---------------- Tiergarten ----------------
  private gardenX(): number {
    const p = this.g.village.props.find(q => q.kind === 'tiergarten');
    return p ? p.x : this.g.villageHalf + GARDEN_W / 2;
  }

  /** Sichtbare Tiere: je Art eins, bei vielen Freunden zwei (höchstens 16). */
  private syncPets() {
    const z = this.z;
    const key = ANIMALS.map(a => `${z.animals[a.id] || 0}.${z.babies[a.id] || 0}.${z.shiny[a.id] || 0}`).join(',');
    if (key === this.petKey) return;
    const first = !this.petKey;
    this.petKey = key;
    // je Art: ein Tier (Shiny, wenn vorhanden), bei vielen ein zweites, dazu bis zu 2 Babys
    const want: { id: string; shiny: boolean; baby: boolean }[] = [];
    for (const a of ANIMALS) {
      const n = z.animals[a.id] || 0;
      if (!n) continue;
      const sh = z.shiny[a.id] || 0;
      want.push({ id: a.id, shiny: sh > 0, baby: false });
      if (n >= 6 || sh >= 2) want.push({ id: a.id, shiny: sh >= 2, baby: false });
    }
    for (const a of ANIMALS) for (let b = 0; b < Math.min(2, z.babies[a.id] || 0); b++) want.push({ id: a.id, shiny: false, baby: true });
    const keep: Pet[] = [];
    const pool = [...this.pets];
    for (const w of want.slice(0, 26)) {
      const n = keep.filter(p => p.id === w.id).length;
      const oi = pool.findIndex(p => p.id === w.id && p.baby === w.baby);
      const old = oi >= 0 ? pool.splice(oi, 1)[0] : null;
      if (old) { old.shiny = w.shiny; keep.push(old); continue; }
      keep.push({ id: w.id, x: (rnd() - 0.5) * (GARDEN_W - 24), tx: (rnd() - 0.5) * (GARDEN_W - 24), wait: rnd() * 2, dir: 1, hop: 0, ready: first ? rnd() * PET_COOLDOWN : 0, love: 0, n, shiny: w.shiny, baby: w.baby, eat: 0, sleep: 0, yawn: 0 });
    }
    this.pets = keep;
  }

  /** Ein Tier streicheln (Spieler oder Tierpfleger). */
  pet(p: Pet, byKeeper = false) {
    const g = this.g, gx = this.gardenX();
    const x = gx + p.x, a = ANIMAL_BY_ID[p.id];
    const happy = p.ready <= 0;
    // Runde 12: schlafende Tiere wachen kurz auf und gähnen (Streicheln wirkt trotzdem)
    if (p.sleep > 0.5) { p.yawn = 1.4; g.float(x, GROUND_Y - 14, 'gääähn', '#c8c0e0', 6); }
    p.love = 1.2;
    p.hop = 0.6;
    for (let k = 0; k < (happy ? 7 : 2); k++) this.hearts.push({ x: x + (rnd() - 0.5) * 10, y: -10 - rnd() * 4, vy: -16 - rnd() * 14, life: 1.2 + rnd() * 0.6, big: happy && k < 2 });
    if (!happy) { if (!byKeeper) sfx('tick', 1.4); return; }
    p.ready = PET_COOLDOWN * (0.8 + rnd() * 0.4);
    this.z.pets++;
    const st = g.st.zoo;
    const fav = this.isFav(p.id);
    const dur = st.petDur * (fav ? FAV_PET_DUR : 1);
    this.buff = Math.max(this.buff, dur);
    if (fav && !byKeeper) g.float(x, GROUND_Y - 40, `fühlt sich hier pudelwohl ♪`, '#9af07a', 6);
    g.float(x, GROUND_Y - 22, byKeeper ? `♥ Tierpfleger` : `♥ ${a.name}`, '#ff9ad0', byKeeper ? 6 : 8);
    if (!byKeeper) g.float(x, GROUND_Y - 32, `Erz +${pct(st.petBuff)} · ${fmt(dur)} s`, '#ffd166', 7);
    sfx('card', byKeeper ? 1.6 : 1.9);
    if (!byKeeper) sfx('coin', 1.2);
  }

  /** Klick in Welt-Koordinaten: Käfig rütteln oder Tier streicheln. */
  click(x: number, y: number): boolean {
    for (const c of this.cages) {
      if (Math.abs(c.x - x) > 11 || Math.abs(c.y - y) > 11) continue;
      c.prog = Math.min(1, c.prog + 0.2);
      c.shake = 0.35;
      this.g.float(c.x, c.y - 12, 'Rüttel!', '#ffe08a', 7);
      sfx('click', 1.4);
      return true;
    }
    if (!this.hasGarden()) return false;
    const gx = this.gardenX();
    if (Math.abs(x - gx) > GARDEN_W / 2 + 4 || y < GROUND_Y - 30 || y > GROUND_Y + 4) return false;
    let best: Pet | null = null, bd = 10;
    for (const p of this.pets) {
      const d = Math.abs(gx + p.x - x);
      if (d < bd) { bd = d; best = p; }
    }
    // neben ein Tier geklickt: streicheln, sonst die Sammlung öffnen
    if (best) this.pet(best);
    else openZooAlbum(this.g);
    return true;
  }

  // ---------------- Runde 6: Futter ----------------
  /** Gibt es schon Tiere, die Futter brauchen? */
  feedable(): boolean { return (this.z?.freed || 0) > 0; }

  /** Futter gefunden (Welt-Koordinaten für die kleine Anzeige). */
  addFood(n: number, x: number, y: number) {
    if (!this.feedable() || n <= 0) return;
    const z = this.z, first = !z.food && !Object.keys(z.fed).length;
    z.food += n;
    const kind = FOOD_KINDS[Math.floor(rnd() * FOOD_KINDS.length)];
    for (let k = 0; k < Math.min(4, n); k++) this.foodPops.push({ x: x + (rnd() - 0.5) * 8, y, vy: -30 - rnd() * 20, life: 1.2, kind });
    this.g.float(x, y - 10, `+${n} Tierfutter`, FOOD_COL[kind], 6);
    if (first) this.g.rewards.toast({ text: 'Tierfutter gefunden!', sub: 'Beeren, Pilze und Moos aus dem Untergrund. Die Tiere fressen es an der Krippe: mehr Freundschaft, später Tierbabys.', color: '#7ad07a' });
  }

  /** Ein Block ist abgebaut: manchmal liegt Futter darin; Bäume tragen immer Beeren. */
  onDig(x: number, y: number, tree: boolean) {
    if (!this.feedable()) return;
    if (tree) { this.addFood(1, x, y); return; }
    if (rnd() < this.g.st.zoo.foodChance) this.addFood(1, x, y);
  }

  /** An der Krippe: ein Tier frisst, Freundschaft wächst, manchmal gibt es Nachwuchs. */
  private feed() {
    const g = this.g, z = this.z;
    const adults = this.pets.filter(p => !p.baby && p.eat <= 0);
    if (!adults.length || z.food <= 0) return;
    // wer am wenigsten bekommen hat, frisst zuerst
    adults.sort((a, b) => (z.fed[a.id] || 0) - (z.fed[b.id] || 0) + (rnd() - 0.5));
    const p = adults[0], a = ANIMAL_BY_ID[p.id];
    z.food--;
    const lvlBefore = friendLevel(friendPoints(z, p.id));
    z.fed[p.id] = (z.fed[p.id] || 0) + 1;
    const lvl = friendLevel(friendPoints(z, p.id));
    p.eat = 1.6; p.love = 0; p.wait = 1.6;
    const x = this.gardenX() + p.x;
    g.float(x, GROUND_Y - 20, ['Mampf!', 'Nom nom', 'Lecker!', 'Schmatz'][Math.floor(rnd() * 4)], '#c8ffb0', 6);
    for (let k = 0; k < 3; k++) this.hearts.push({ x: x + (rnd() - 0.5) * 8, y: -10, vy: -12 - rnd() * 8, life: 1, big: false });
    if (g.onScreen(x, GROUND_Y)) sfx('tick', 1.6);
    if ((z.fed[p.id] % FEED_PER) === 0) {
      if (lvl > lvlBefore) {
        g.refreshStats(); g.emit('stats');
        g.rewards.toast({ text: `Freundschaft mit ${a.name}: Stufe ${lvl}!`, sub: `durchs Füttern · ${BONUS_NAME[a.bonus]} +${pct(a.per * lvl)} für immer`, color: RARITY_COLOR[a.rarity] });
        sfx('win');
      } else g.float(x, GROUND_Y - 30, '♥ Freundschaft +1', '#ff9ad0', 7);
    }
    // Nachwuchs
    const babies = z.babies[p.id] || 0;
    if (lvl >= BABY_LEVEL && babies < BABY_MAX && rnd() < g.st.zoo.babyChance) {
      z.babies[p.id] = babies + 1;
      const shiny = rnd() < SHINY_CHANCE;
      if (shiny) z.shiny[p.id] = (z.shiny[p.id] || 0) + 1;
      g.refreshStats(); g.emit('stats');
      g.confetti(x, GROUND_Y - 10, 40);
      g.sparkle(x, GROUND_Y - 10, 16);
      for (let k = 0; k < 8; k++) this.hearts.push({ x: x + (rnd() - 0.5) * 24, y: -10, vy: -14 - rnd() * 12, life: 1.8, big: true });
      g.banner = { text: shiny ? 'SHINY-NACHWUCHS!' : 'NACHWUCHS!', sub: `Ein kleines ${a.name}-Baby im Tiergarten · zählt für die Freundschaft`, life: 4, color: shiny ? '#ffe08a' : '#ff9ad0' };
      sfx(shiny ? 'legendary' : 'holo');
    }
  }

  // ---------------- Runde 6: Helfer-Tiere ----------------
  private updateHelpers(dt: number) {
    const g = this.g, z = this.z;
    for (const h of HELPERS) {
      if (!(z.animals[h.id] > 0) || this.errands.some(e => e.id === h.id)) continue;
      const every = helperEvery(h, friendLevel(friendPoints(z, h.id)), g.st.zoo.helperUp);
      const t = (this.helpT[h.id] ?? rnd() * every * 0.5) + dt;
      this.helpT[h.id] = t;
      if (t < every) continue;
      if (this.startErrand(h)) this.helpT[h.id] = 0;
      else this.helpT[h.id] = every - 5; // gerade nichts zu tun: gleich nochmal schauen
    }
    for (const e of this.errands) {
      e.t += dt;
      if (e.t < e.dur) continue;
      if (!e.back) { e.act(); e.back = true; e.t = 0; [e.x0, e.y0, e.x1, e.y1] = [e.x1, e.y1, e.x0, e.y0]; }
    }
    this.errands = this.errands.filter(e => !(e.back && e.t >= e.dur));
  }

  /** Schickt ein Helfer-Tier los. false = gerade nichts zu tun. */
  private startErrand(h: HelperDef): boolean {
    const g = this.g, f = g.field, z = this.z, st = g.st;
    const gx = this.gardenX(), gy = GROUND_Y - 4;
    let tx = 0, ty = 0, act: () => void;
    const done = (text: string, x: number, y: number, col = '#ffe08a') => {
      z.helped++;
      g.float(x, y - 14, text, col, 7);
      g.sparkle(x, y, 6);
      if (z.helped === 1) g.rewards.toast({ text: `${ANIMAL_BY_ID[h.id].name} hilft jetzt mit!`, sub: `Helfer-Tiere: ${ANIMAL_BY_ID[h.id].name} ${h.text}. Mehr Freundschaft = öfter.`, color: '#ff9ad0' });
    };
    if (h.id === 'maus') {
      tx = 0; ty = g.boardTop - 26;
      act = () => {
        // Wert wie frisch abgebaute Blöcke (nicht aus der Erz-Rate, sonst schaukelt es sich auf)
        const ff = g.field;
        let i = -1;
        for (let k = 0; k < 20 && i < 0; k++) { const j = Math.floor(rnd() * ff.hp.length); if (ff.isMinable(j)) i = j; }
        if (i < 0) return;
        const n = 3, v = ff.value(i) * st.valueMult * st.oreMult;
        g.addToDrop(n, v);
        done(`Maus bringt ${n} Kugeln`, tx, ty);
      };
    } else if (h.id === 'kauz') {
      const cand: number[] = [];
      for (let i = 0; i < f.hp.length; i++) if (f.isMinable(i) && !f.special[i] && f.link[i] < 0 && !f.isLocked(i) && f.y(i) >= 1) cand.push(i);
      if (!cand.length) return false;
      const i = cand[Math.floor(rnd() * cand.length)];
      [tx, ty] = f.center(i);
      act = () => {
        if (rnd() < 0.35 && f === g.field && f.isMinable(i) && !f.special[i]) {
          f.special[i] = 'treasure';
          g.dirty();
          g.ring(tx, ty, '#e0b060', 20);
          done('Kauz entdeckt einen Schatz!', tx, ty);
        } else {
          const n = 2 + Math.floor(rnd() * 3);
          g.addShards(n, tx, ty);
          done(`Kauz findet ${n} Pack-Splitter`, tx, ty);
        }
      };
    } else if (h.id === 'otter') {
      tx = (f.shaftX0 + f.shaftX1) / 2; ty = -6;
      act = () => {
        const n = 2 + Math.floor(rnd() * 3) + Math.floor(friendLevel(friendPoints(z, 'otter')) / 2);
        g.s.mats.holz = (g.s.mats.holz || 0) + n;
        done(`Otter bringt ${n} Holz`, tx, ty, '#e0c090');
      };
    } else if (h.id === 'maulwurf') {
      const ex: number[] = [];
      for (let i = 0; i < f.hp.length; i++) if (f.exposed[i] && f.isMinable(i) && !f.isLocked(i) && !f.solid[i]) ex.push(i);
      if (!ex.length) return false;
      const i = ex[Math.floor(rnd() * ex.length)];
      [tx, ty] = f.center(i);
      act = () => {
        if (f !== g.field) return;
        const cells = [i, ...f.neighbors(i)].filter(j => f.isMinable(j));
        for (const j of cells.slice(0, 3)) g.hit(j, st.dmg * 25);
        g.chips(tx, ty, '#6a4a3a', 12);
        done('Maulwurf buddelt mit!', tx, ty, '#d8c0a0');
      };
    } else if (h.id === 'igel') {
      const m = g.monsters.list.find(o => o.dying < 0 && o.burrow < 0 && o.rise <= 0);
      if (!m) return false;
      tx = m.x; ty = m.y;
      act = () => {
        const hit = g.monsters.poke(tx, ty);
        if (hit) done('Igel pikst!', hit[0], hit[1], '#ffd8b0');
      };
    } else return false;
    const dist = Math.hypot(tx - gx, ty - gy);
    this.errands.push({ id: h.id, x0: gx, y0: gy, x1: tx, y1: ty, t: 0, dur: Math.min(5, 1.2 + dist / 260), back: false, act, shiny: (z.shiny[h.id] || 0) > 0 });
    return true;
  }

  // ---------------- Ablauf ----------------
  update(dt: number) {
    const g = this.g;
    if (!this.loaded) {
      this.loaded = true;
      // offene Käfige aus dem letzten Besuch: Tiere sind inzwischen von selbst herausgeklettert
      for (const id of this.z.pending) if (ANIMAL_BY_ID[id]) this.hoppers.push({ x0: (g.field.shaftX0 + g.field.shaftX1) / 2, y0: 0, t: 0, dur: 2.4, id });
      this.z.pending = [];
    }
    // neues Feld: Käfige darin verteilen; noch offene Käfige im alten Feld öffnen sich sofort
    if (g.field !== this.lastField) {
      this.lastField = g.field;
      for (const c of this.cages) this.release(c);
      this.cages = [];
      this.syncPending();
      if (g.field.appear < 1) this.seed(g.field); // frisch erzeugt (geladene Felder haben ihre Käfige schon)
    }
    this.buff = Math.max(0, this.buff - dt);
    if (this.feedable()) {
      this.updateHelpers(dt);
      this.feedT += dt;
      if (this.feedT >= FEED_EVERY) { this.feedT = 0; this.feed(); }
    }
    for (const fp of this.foodPops) { fp.life -= dt; fp.y += fp.vy * dt; fp.vy += 40 * dt; }
    if (this.foodPops.length) this.foodPops = this.foodPops.filter(fp => fp.life > 0);
    // Schlösser knacken: von selbst langsam, mit Krümeln daneben schneller
    if (this.cages.length) {
      const lock = g.st.zoo.lockTime;
      for (const c of this.cages) {
        c.age += dt;
        c.shake = Math.max(0, c.shake - dt);
        let near = 0;
        for (const k of g.krumel) if (k.mode === 'work' && Math.abs(k.x - c.x) < 26 && Math.abs(k.y - c.y) < 20) near++;
        c.prog += dt / lock * (0.35 + 0.35 * Math.min(4, near));
        if (near && rnd() < dt * 3) { c.shake = Math.max(c.shake, 0.12); if (g.onScreen(c.x, c.y) && rnd() < 0.3) sfx('tick', 0.8 + rnd() * 0.4); }
      }
      const done = this.cages.filter(c => c.prog >= 1);
      if (done.length) {
        for (const c of done) this.release(c);
        this.cages = this.cages.filter(c => c.prog < 1);
        this.syncPending();
      }
    }
    // Tiere fliegen ins Dorf
    for (const h of this.hoppers) h.t += dt;
    const landed = this.hoppers.filter(h => h.t >= h.dur);
    if (landed.length) {
      this.hoppers = this.hoppers.filter(h => h.t < h.dur);
      for (const h of landed) this.arrive(h.id);
    }
    // Tiere im Garten
    this.syncPets();
    const half = GARDEN_W / 2 - 10;
    const night = this.night();
    for (const p of this.pets) {
      p.ready = Math.max(0, p.ready - dt);
      p.love = Math.max(0, p.love - dt);
      p.eat = Math.max(0, p.eat - dt);
      p.hop = Math.max(0, p.hop - dt);
      p.yawn = Math.max(0, p.yawn - dt);
      if (p.drink) p.drink = Math.max(0, p.drink - dt);
      // Runde 12: nachts schlafen die meisten Tiere (Nachteulen tagsüber), langsam ein- und ausdämmern
      const wantSleep = asleep(p.id, night) && p.yawn <= 0 && p.eat <= 0;
      p.sleep = Math.max(0, Math.min(1, p.sleep + (wantSleep ? dt / 2.5 : -dt / 1.2)));
      if (p.love > 0 || p.sleep > 0) continue;
      // Lieblingstiere im eigenen Biom hüpfen öfter vor Freude
      if (p.hop <= 0 && this.isFav(p.id) && rnd() < dt * 0.12) { p.hop = 0.5; this.notes.push({ x: p.x, y: -16, life: 1.4 }); }
      p.wait -= dt;
      if (p.wait > 0) continue;
      const d = p.tx - p.x;
      if (Math.abs(d) < 1) { this.arrive2(p); p.wait = (p.drink ? p.drink : 0) + 1 + rnd() * 4; this.wander(p, half); if (!p.goal && rnd() < 0.3) p.hop = 0.4; continue; }
      p.dir = Math.sign(d);
      p.x += Math.sign(d) * Math.min(Math.abs(d), dt * (ANIMAL_BY_ID[p.id].shape === 'bird' ? 14 : 8) * (p.baby ? 1.3 : 1));
    }
    // Tierpfleger streichelt von selbst
    const every = g.st.zoo.keeperEvery;
    if (every > 0 && this.pets.length) {
      this.keeperT += dt;
      if (this.keeperT >= every) {
        this.keeperT = 0;
        const ready = this.pets.filter(p => p.ready <= 0);
        const awake = ready.filter(p => p.sleep <= 0.5); // Schlafende lässt der Pfleger lieber in Ruhe
        const pool = awake.length ? awake : ready;
        if (pool.length) this.pet(pool[Math.floor(rnd() * pool.length)], true);
      }
    }
    for (const nt of this.notes) { nt.y -= 10 * dt; nt.life -= dt; }
    if (this.notes.length) this.notes = this.notes.filter(nt => nt.life > 0);
    for (const h of this.hearts) { h.y += h.vy * dt; h.life -= dt; }
    if (this.hearts.length) this.hearts = this.hearts.filter(h => h.life > 0);
  }

  // ---------------- Zeichnen ----------------
  /** Käfig-Blöcke im Feld, offene Käfige und fliegende Tiere (Welt-Koordinaten). */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time;
    // noch geschlossene Käfig-Blöcke: Gitterstäbe auf dem Block, leicht leuchtend
    for (let i = 0; i < f.special.length; i++) {
      if (f.special[i] !== 'cage' || f.hp[i] <= 0) continue;
      const [x, y] = f.center(i);
      if (hasAnim('cage', 'cage_still')) drawSprite(ctx, 'cage', 'cage_still', t, x, y, { alpha: f.exposed[i] ? 1 : 0.55 });
      else this.drawBars(ctx, x, y, 0.9, f.exposed[i] ? 1 : 0.55);
      if (Math.sin(t * 3 + i) > 0.7) glow(ctx, x, y, 12, '255,224,138', 0.35);
    }
    for (const c of this.cages) {
      const a = ANIMAL_BY_ID[c.id];
      const sx = c.shake > 0 ? Math.sin(t * 60) * 1.2 : 0;
      glow(ctx, c.x, c.y, 18 + Math.sin(t * 4) * 2, c.rare ? '255,209,102' : '255,224,138', 0.4);
      drawAnimal(ctx, a, c.x + sx, c.y + 6, t, Math.sin(t * 1.3) > 0 ? 1 : -1, 0, 0.9);
      const spr = hasAnim('cage', 'cage_open');
      if (spr) drawSprite(ctx, 'cage', c.shake > 0 ? 'cage_open' : 'cage_still', t, c.x, c.y);
      else this.drawBars(ctx, c.x + sx, c.y, 1, 1);
      // Fortschritt des Schlosses
      const w = 14;
      ctx.fillStyle = 'rgba(20,10,30,0.85)';
      ctx.fillRect(Math.round(c.x - w / 2 - 1), Math.round(c.y - 13), w + 2, 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(c.x - w / 2), Math.round(c.y - 12), Math.round(w * Math.min(1, c.prog)), 2);
      // Schloss (im Sprite schon drin)
      if (!spr) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(Math.round(c.x - 2 + sx), Math.round(c.y + 1), 4, 3);
        ctx.fillStyle = '#8a5a1a';
        ctx.fillRect(Math.round(c.x + sx), Math.round(c.y + 2), 1, 1);
      }
    }
    for (const e of this.errands) {
      const a = ANIMAL_BY_ID[e.id];
      const p = Math.min(1, e.t / e.dur);
      const x = e.x0 + (e.x1 - e.x0) * p;
      const y = e.y0 + (e.y1 - e.y0) * p - Math.sin(p * Math.PI) * Math.min(60, 20 + Math.abs(e.x1 - e.x0) * 0.2);
      if (!this.g.inView(x, y, 20)) continue;
      glow(ctx, x, y, 12, '255,200,230', 0.35);
      drawAnimal(ctx, a, x, y + 4, t * 1.5, e.x1 >= e.x0 ? 1 : -1, 0, 1, { moving: true, shiny: e.shiny });
      if (rnd() < 0.25) this.g.sparkle(x, y, 1);
    }
    for (const fp of this.foodPops) {
      ctx.globalAlpha = Math.min(1, fp.life * 2);
      if (hasAnim('item_food', fp.kind)) drawSprite(ctx, 'item_food', fp.kind, 0, fp.x, fp.y);
      else { ctx.fillStyle = FOOD_COL[fp.kind]; ctx.fillRect(Math.round(fp.x) - 1, Math.round(fp.y) - 1, 3, 3); }
      ctx.globalAlpha = 1;
    }
    for (const h of this.hoppers) {
      const a = ANIMAL_BY_ID[h.id];
      const p = Math.min(1, h.t / h.dur);
      const tx = this.gardenX(), ty = GROUND_Y - 4;
      const x = h.x0 + (tx - h.x0) * p;
      const y = h.y0 + (ty - h.y0) * p - Math.sin(p * Math.PI) * 90;
      glow(ctx, x, y, 16, '255,154,208', 0.5);
      drawAnimal(ctx, a, x, y + 4, t, tx > h.x0 ? 1 : -1, 0.5, 1);
      if (rnd() < 0.3) this.g.sparkle(x, y, 1);
    }
  }

  private drawBars(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, alpha: number) {
    const h = BLOCK * s, w = BLOCK * s;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#5a4a3a';
    ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), 2);
    ctx.fillRect(Math.round(x - w / 2), Math.round(y + h / 2 - 2), Math.round(w), 2);
    ctx.fillStyle = '#c8b090';
    for (let k = 0; k < 4; k++) ctx.fillRect(Math.round(x - w / 2 + 2 + k * (w - 4) / 3 - 0.5), Math.round(y - h / 2 + 2), 1, Math.round(h - 4));
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), 1);
    ctx.globalAlpha = 1;
  }

  /** Runde 13 (nur Optik): nächstes Ziel. Babys laufen gern der Mama nach, Tiere trinken am Teich oder spielen zu zweit. */
  private wander(p: Pet, half: number) {
    p.goal = ''; p.pal = undefined;
    const r = rnd();
    const mom = p.baby ? this.pets.find(o => o.id === p.id && !o.baby) : undefined;
    if (mom && r < 0.7) { p.goal = 'mom'; p.tx = Math.max(-half, Math.min(half, mom.x + (rnd() < 0.5 ? -6 : 6))); return; }
    if (r < 0.18 && ANIMAL_BY_ID[p.id].shape !== 'bird') { p.goal = 'pond'; p.tx = POND_X - 8 + rnd() * 4; return; }
    if (r < 0.32) {
      const pals = this.pets.filter(o => o !== p && o.sleep <= 0 && o.love <= 0 && Math.abs(o.x - p.x) < 50);
      if (pals.length) { const o = pals[Math.floor(rnd() * pals.length)]; p.goal = 'play'; p.pal = o; p.tx = Math.max(-half, Math.min(half, o.x + (o.x > p.x ? -7 : 7))); return; }
    }
    p.tx = (rnd() * 2 - 1) * half;
  }
  /** Runde 13: am Ziel angekommen. */
  private arrive2(p: Pet) {
    if (p.goal === 'pond') { p.drink = 2.5; p.dir = 1; }
    else if (p.goal === 'play' && p.pal && p.pal.sleep <= 0) {
      p.hop = 0.5; p.pal.hop = 0.5; p.dir = Math.sign(p.pal.x - p.x) || p.dir; p.pal.dir = -p.dir;
      this.notes.push({ x: (p.x + p.pal.x) / 2, y: -16, life: 1.4 });
    }
    p.goal = ''; p.pal = undefined;
  }

  private petMoving(p: Pet): boolean { return p.sleep <= 0 && p.wait <= 0 && Math.abs(p.tx - p.x) >= 1; }

  /** Runde 12: 0 = Tag, 1 = tiefe Nacht (Dorf-Himmel). */
  night(): number { return 1 - daylight(dayPhase(this.g.time)); }
  /** Lieblingstier im aktuellen Biom der Oberwelt? */
  isFav(id: string): boolean { return (BIOME_FAVS[surfaceBiome(this.g.s).id] || []).includes(id); }
  /** Lieblingstiere im aktuellen Biom, die schon im Tiergarten wohnen (für die Sammlung). */
  favs(): string[] { return (BIOME_FAVS[surfaceBiome(this.g.s).id] || []).filter(id => (this.z.animals[id] || 0) > 0); }

  /** Tiergarten im Dorf (ctx steht auf Bodenhöhe). */
  drawGarden(ctx: CanvasRenderingContext2D, x: number) {
    const t = this.g.time, half = GARDEN_W / 2;
    const r = (xx: number, yy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(xx), Math.round(yy), w, h); };
    // Wiese, Teich, Futterkrippe
    r(x - half, -2, GARDEN_W, 2, '#3a7a4a');
    for (let k = 0; k < 14; k++) r(x - half + 3 + k * 6.5, -3 - (k % 3), 1, 2 + (k % 2), '#5ab06a');
    const bg = hasAnim('zoo_bg', 'idle');
    if (bg) {
      // Runde 11 (Polish): Hintergrund als ein Bild (Stall, Zaun, Torbogen, Hundehütte, Vogelhaus, Baum, Pumpe)
      drawSprite(ctx, 'zoo_bg', 'idle', t + x * 0.1, x, -24);
      if (hasAnim('zoo_props', 'hay')) {
        drawSprite(ctx, 'zoo_props', 'hay', 0, x - half + 12, -11);
        drawSprite(ctx, 'zoo_props', 'trough', 0, x - half + 34, -11);
        drawSprite(ctx, 'zoo_props', 'pond', 0, x + half - 20, -11);
      }
    } else if (hasAnim('zoo_props', 'fence')) {
      // Pixel-Sprites: Zaun hinten, Heu, Krippe, Teich (je 32x24, Unterkante = Boden)
      for (let fx = x - half + 16; fx <= x + half - 16; fx += 30) drawSprite(ctx, 'zoo_props', 'fence', 0, fx, -14, { alpha: 0.9 });
      drawSprite(ctx, 'zoo_props', 'hay', 0, x - half + 14, -11);
      drawSprite(ctx, 'zoo_props', 'trough', 0, x - half + 34, -11);
      drawSprite(ctx, 'zoo_props', 'pond', 0, x + half - 20, -11);
    } else {
      r(x + half - 26, -3, 14, 2, '#3a7ab0'); r(x + half - 24, -4, 10, 1, '#7ac8ff');
      r(x - half + 10, -7, 10, 5, '#8a5a3a'); r(x - half + 11, -8, 8, 1, '#e0c070');
      // Zaun
      for (let fx = x - half + 2; fx <= x + half - 2; fx += 7) { r(fx, -10, 2, 10, '#9a6a4a'); r(fx, -11, 2, 1, '#c89a6a'); }
      r(x - half + 2, -8, GARDEN_W - 4, 1, '#b07a50');
      r(x - half + 2, -4, GARDEN_W - 4, 1, '#b07a50');
    }
    // Schild (beim Hintergrund-Bild hängt es am Torbogen, hier nur die Schrift)
    if (!bg) {
      r(x - 1, -22, 2, 12, '#7a5a3a');
      r(x - 13, -27, 26, 7, '#c89a6a');
      r(x - 12, -26, 24, 5, '#e8c890');
    }
    ctx.fillStyle = '#5a3a2a';
    ctx.font = '6px Silkscreen, monospace';
    ctx.textAlign = 'center';
    outlined(ctx, 'TIERGARTEN', x, -22);
    ctx.textAlign = 'left';
    if (!this.pets.length) {
      // Vorgeschmack: leer, mit Hinweis
      ctx.fillStyle = 'rgba(255,240,210,0.8)';
      ctx.font = '6px Silkscreen, monospace';
      ctx.textAlign = 'center';
      outlined(ctx, `ab ${ZOO_DEPTH} m: Tiere befreien`, x, -32 + Math.sin(t * 2) * 1);
      ctx.textAlign = 'left';
      return;
    }
    this.g.village.places.zooBack(ctx, x);
    if (this.buff > 0) glow(ctx, x, -8, 40, '255,154,208', 0.25 + 0.05 * Math.sin(t * 3), 'lin');
    if (this.z.food > 0) {
      // Futter in der Krippe
      for (let k = 0; k < Math.min(5, this.z.food); k++) r(x - half + 30 + k * 2, -12 - (k % 2), 2, 2, FOOD_COL[FOOD_KINDS[k % 3]]);
      ctx.fillStyle = '#e0ffd0';
      ctx.font = '6px Silkscreen, monospace';
      outlined(ctx, fmt(this.z.food), x - half + 28, -16);
    }
    const night = this.night();
    for (const p of this.pets) {
      const a = ANIMAL_BY_ID[p.id];
      // Runde 12: Leuchte-Tiere nachts mit kleinem Schein
      const gl = NIGHT_GLOW[p.id];
      if (gl && night > 0.3) glow(ctx, x + p.x, -6, p.baby ? 10 : 14, gl, 0.35 * night * (0.85 + 0.15 * Math.sin(t * 2 + p.n)), 'soft');
      if (p.sleep > 0.5) {
        // schlafend: Augen zu (Blinzel-Bild), leises Atmen, Zzz steigen auf
        const breath = Math.sin(t * 1.6 + p.n) > 0.6 ? 0.5 : 0;
        drawAnimal(ctx, a, x + p.x, -1 + breath, 1.17, p.dir, 0, p.baby ? 0.6 : 1, { shadow: true, shiny: p.shiny, sleep: true });
        const ph = ((t * 0.5 + p.n * 0.37) % 1);
        ctx.globalAlpha = 0.7 * Math.min(1, (1 - ph) * 1.6) * Math.min(1, (p.sleep - 0.5) * 2);
        ctx.fillStyle = '#d8d0ff';
        ctx.font = `${ph < 0.5 ? 5 : 6}px Silkscreen, monospace`;
        ctx.fillText('z', Math.round(x + p.x + 3 + ph * 5), Math.round(-12 - ph * 10));
        ctx.globalAlpha = 1;
        continue;
      }
      const hop = p.hop > 0 ? Math.abs(Math.sin(p.hop * 12)) * 3 : 0;
      const wiggle = p.love > 0 ? Math.sin(t * 30) * 0.7 : 0;
      const chew = p.eat > 0 ? Math.abs(Math.sin(t * 14)) * 0.6 : 0;
      drawAnimal(ctx, a, x + p.x + wiggle, -1 - hop + chew, t + p.n, p.dir, p.love > 0 || p.eat > 0 ? 1 : 0, p.baby ? 0.6 : 1, { moving: this.petMoving(p), shadow: hop < 1, shiny: p.shiny, drink: (p.drink || 0) > 0 });
      if (p.shiny && Math.sin(t * 5 + p.n * 2) > 0.85) this.g.sparkle(this.gardenX() + p.x + (rnd() - 0.5) * 8, GROUND_Y - 6 - rnd() * 8, 1);
      if (p.eat > 0) {
        const kind = FOOD_KINDS[p.n % FOOD_KINDS.length];
        if (hasAnim('item_food', kind)) drawSprite(ctx, 'item_food', kind, 0, x + p.x + p.dir * 6, -4);
        else r(x + p.x + p.dir * 6 - 1, -4, 3, 2, FOOD_COL[kind]);
      }
      // Herz-Bläschen: will gestreichelt werden
      if (p.ready <= 0 && p.love <= 0 && !p.baby) {
        const by = -18 + Math.sin(t * 3 + p.x) * 1.5;
        r(x + p.x - 3, by - 1, 7, 6, '#ffffff');
        drawHeart(ctx, x + p.x, by + 2, '#ff5a9a');
      }
    }
    for (const nt of this.notes) {
      ctx.globalAlpha = Math.min(1, nt.life);
      ctx.fillStyle = '#9af07a';
      ctx.font = '6px Silkscreen, monospace';
      ctx.fillText('♪', Math.round(x + nt.x + 2), Math.round(nt.y));
    }
    for (const h of this.hearts) {
      ctx.globalAlpha = Math.min(1, h.life * 1.5);
      drawHeart(ctx, h.x - (this.gardenX() - x), h.y, h.big ? '#ff7ab0' : '#ffb0d0', h.big ? 2 : 1);
    }
    ctx.globalAlpha = 1;
    this.g.village.places.zooFront(ctx, x);
  }

  lights(): [number, number, number][] {
    const out: [number, number, number][] = [];
    for (const c of this.cages) out.push([c.x, c.y, 22]);
    return out;
  }
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, c: string, s = 1) {
  ctx.fillStyle = c;
  const X = Math.round(x), Y = Math.round(y);
  ctx.fillRect(X - 2 * s, Y - 1 * s, 2 * s, 2 * s);
  ctx.fillRect(X + 0 * s, Y - 1 * s, 2 * s, 2 * s);
  ctx.fillRect(X - 1 * s, Y + 1 * s, 2 * s, 1 * s);
}

/** Nur Optik: stehende Tiere schnuppern, schauen sich um oder hopsen ab und zu (feste Zeitfenster je Tier). */
export function idleVariant(id: string, t: number): string {
  const win = Math.floor(t / 3.2);
  let h = win * 374761393;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 668265263);
  const r = ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  const inWin = t - win * 3.2;
  const pick = r < 0.5 ? '_idle' : r < 0.68 ? '_sniff' : r < 0.84 ? '_look' : inWin < 1 ? '_hop' : '_idle';
  return pick === '_idle' || hasAnim('animal', id + pick) ? pick : '_idle';
}

/**
 * Platzhalter-Tier aus Rechtecken. (x, y) = Füße, dir = Blickrichtung, happy = Augen zu (freut sich).
 * Wird ersetzt, sobald es Tier-Sprites gibt (animal_<id>).
 */
export function drawAnimal(ctx: CanvasRenderingContext2D, a: AnimalDef, x: number, y: number, t: number, dir: number, happy: number, s: number, opts: { moving?: boolean; shadow?: boolean; shiny?: boolean; sleep?: boolean; drink?: boolean } = {}) {
  // Echte Tier-Sprites (Sheet animal: <id>_idle/_walk/_happy, 20x18, Füße unten mittig, schauen nach rechts)
  if (opts.shadow) {
    const w = a.shape === 'big' ? 6 : 4;
    ctx.fillStyle = 'rgba(4,1,10,0.34)';
    ctx.fillRect(Math.round(x - w + 1), Math.round(y - 1), w * 2 - 2, 1);
    ctx.fillStyle = 'rgba(4,1,10,0.22)';
    ctx.fillRect(Math.round(x - w), Math.round(y), w * 2, 1);
  }
  const anim = a.id + (opts.sleep && hasAnim('animal', a.id + '_sleep') ? '_sleep' : happy > 0 ? '_happy' : opts.moving ? '_walk' : opts.drink && hasAnim('animal', a.id + '_sniff') ? '_sniff' : idleVariant(a.id, t));
  if (hasAnim('animal', anim)) {
    drawSprite(ctx, 'animal', anim, t, x, y - 9 * s, { flip: dir < 0, scale: s, smooth: true, tint: opts.shiny ? SHINY_TINT : undefined });
    return;
  }
  const [body, dark, acc] = opts.shiny ? [SHINY_TINT, '#c8a040', a.col[2]] : a.col;
  const r = (xx: number, yy: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    const X = dir >= 0 ? xx : -xx - w;
    ctx.fillRect(Math.round(x + X * s), Math.round(y + yy * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  };
  const step = Math.sin(t * 8) > 0 ? 1 : 0;
  const eye = happy > 0 ? acc : opts.sleep ? dark : '#1a1020';
  switch (a.shape) {
    case 'hop': // Hase / Frosch: Körper, langer Kopf, Ohren
      r(-4, -5, 7, 4, body); r(1, -8, 4, 4, body); r(-5, -4, 2, 2, acc);
      if (a.id === 'hase') { r(2, -12, 1, 4, body); r(4, -12, 1, 4, dark); } else { r(2, -9, 2, 1, acc); r(4, -9, 1, 1, acc); }
      r(3, -7, 1, 1, eye); r(-3, -1, 2, 1, dark); r(1, -1, 2, 1, dark);
      break;
    case 'round': // Igel / Maus: runde Kugel
      r(-4, -6, 8, 5, body); r(-3, -7, 6, 1, body); r(4, -4, 2, 2, body); r(6, -3, 1, 1, acc);
      if (a.id === 'igel') { for (let k = 0; k < 4; k++) r(-4 + k * 2, -8, 1, 2, dark); } else { r(-1, -9, 2, 2, acc); r(2, -9, 2, 2, acc); r(-6, -3, 2, 1, dark); }
      r(3, -5, 1, 1, eye); r(-3, -1, 1, 1 + step, dark); r(2, -1, 1, 2 - step, dark);
      break;
    case 'long': // Fuchs / Otter / Axolotl: lang, Schwanz
      r(-5, -5, 9, 3, body); r(3, -7, 4, 4, body); r(6, -5, 2, 1, acc); r(-9, -6, 4, 2, a.id === 'fuchs' ? acc : dark);
      if (a.id === 'axolotl') { r(2, -9, 1, 2, acc); r(6, -9, 1, 2, acc); } else { r(3, -8, 1, 1, dark); r(6, -8, 1, 1, dark); }
      r(5, -6, 1, 1, eye); r(-4, -2, 1, 2 - step, dark); r(2, -2, 1, 1 + step, dark);
      break;
    case 'bird': // Kauz: rund, Flügel, Federohren
      r(-3, -9, 7, 8, body); r(-4, -6, 1, 4, dark); r(4, -6, 1, 4, dark); r(-3, -10, 1, 1, dark); r(3, -10, 1, 1, dark);
      r(-2, -8, 2, 2, acc); r(1, -8, 2, 2, acc); r(-1, -7, 1, 1, eye); r(2, -7, 1, 1, eye); r(0, -6, 1, 1, '#d08a3a');
      r(-1, -1, 1, 1, '#d08a3a'); r(1, -1, 1, 1, '#d08a3a');
      break;
    case 'shell': // Kröte mit Kristall
      r(-5, -4, 10, 3, body); r(-3, -6, 6, 2, dark); r(-1, -9, 3, 3, acc); r(4, -5, 3, 2, body);
      r(5, -5, 1, 1, eye); r(-5, -1, 2, 1, dark); r(3, -1, 2, 1, dark);
      break;
    case 'big': // Panda / Drache / Fohlen: größer
      r(-6, -8, 11, 6, body); r(3, -12, 6, 6, body); r(-3, -2, 2, 2, dark); r(2, -2, 2, 2, dark);
      if (a.id === 'panda') { r(3, -13, 2, 2, dark); r(7, -13, 2, 2, dark); r(5, -10, 2, 2, dark); r(-4, -8, 6, 3, dark); }
      else if (a.id === 'drache') { r(-9, -7, 3, 2, body); r(-3, -11, 3, 3, dark); r(1, -12, 2, 2, dark); r(8, -9, 2, 1, acc); }
      else { r(4, -15, 1, 3, acc); r(-9, -8, 3, 5, acc); r(2, -13, 3, 1, acc); }
      r(6, -10, 1, 1, eye);
      break;
  }
}
