// Runde 8: Ereignis-Ketten („Höhlen-Geschichten“). Endet ein Zonen-Ereignis, kann ein Folge-Ereignis starten;
// zwei bis drei Kapitel ergeben eine kleine Geschichte, am Ende fällt eine Truhe mit Belohnung ins Feld.
// Die Kette beobachtet nur ZoneFx.active (kein Eingriff in die Ereignisse selbst).
import { oreTxt } from '../coins';
import { drawSprite, hasAnim } from '../assets';
import { GOLD_CHEST_SHARDS, STORIES, STORY_BY_ID, STORY_PAUSE, storiesFor, storyOreSec, storyShards, type StoryDef } from '../data/stories';
import { ZONE_EVENTS, type ZoneEventId } from '../data/zones';
import { sfx } from '../sfx';
import { BLOCK, zoneIndex } from './field';
import { glow } from './glow';
import type { Game } from './game';

const rnd = Math.random;

interface Run {
  def: StoryDef;
  /** Index des Kapitels, das als Nächstes läuft oder gerade läuft */
  step: number;
  /** läuft das Kapitel schon? */
  live: boolean;
  wait: number;
  tries: number;
}
interface Chest { x: number; y: number; ty: number; vy: number; t: number; def: StoryDef; open: boolean; bounce: number }

export class Stories {
  run: Run | null = null;
  private chest: Chest | null = null;
  private last: ZoneEventId | null = null;

  constructor(private g: Game) {}

  reset() { this.run = null; this.chest = null; this.last = null; }
  /** Eine Geschichte läuft: der normale Ereignis-Zeitgeber wartet. */
  get busy(): boolean { return !!this.run || !!this.chest; }

  update(dt: number) {
    const g = this.g, z = g.zones;
    const cur = z.active?.def.id ?? null;
    const ended = this.last && cur !== this.last ? this.last : null;
    this.last = cur;
    const r = this.run;
    if (r) {
      if (r.live) {
        if (ended === r.def.steps[r.step] || (!cur && !ended)) this.advance(r);
      } else if (!cur) {
        r.wait -= dt;
        if (r.wait <= 0) this.play(r);
      }
    } else if (ended && !cur && !this.chest) this.maybeStart(ended);
    if (this.chest) this.updateChest(dt);
  }

  /** Startet eine Geschichte gezielt (Test: window.game.stories.begin('quelle')). */
  begin(id?: string): boolean {
    const def = id ? STORY_BY_ID[id] : STORIES[Math.floor(rnd() * STORIES.length)];
    if (!def) return false;
    this.run = { def, step: 0, live: false, wait: 0, tries: 0 };
    this.play(this.run);
    return true;
  }

  private maybeStart(ev: ZoneEventId) {
    const g = this.g, f = g.field;
    if (f.appear < 1) return;
    const mid = Math.max(0, f.depth0 + Math.floor(f.span / 2));
    const zone = zoneIndex(mid);
    const opts = storiesFor(ev, zone, mid);
    if (!opts.length || rnd() >= g.st.storyChance) return;
    const def = opts[Math.floor(rnd() * opts.length)];
    this.run = { def, step: 1, live: false, wait: STORY_PAUSE, tries: 0 };
    g.rewards.toast({ text: `Eine Geschichte beginnt: ${def.name}`, sub: `Kapitel 2/${def.steps.length}: ${def.texts[0]}`, color: def.color, life: 4 });
    sfx('relic', 1.8);
  }

  private play(r: Run) {
    const g = this.g;
    const id = r.def.steps[r.step];
    if (g.zones.start(id)) {
      r.live = true;
      r.tries = 0;
      // der Ereignis-Banner bekommt den Erzähl-Text und die Kapitel-Nummer
      if (r.step > 0) g.banner = { text: `${ZONE_EVENTS[id].name} (${r.step + 1}/${r.def.steps.length})`, sub: r.def.texts[r.step - 1], life: 3.4, color: r.def.color };
      this.last = id;
    } else if (++r.tries >= 4) this.advance(r); // passt gerade nicht (z. B. kein Platz): Kapitel überspringen
    else r.wait = 3;
  }

  private advance(r: Run) {
    r.step++;
    r.live = false;
    if (r.step >= r.def.steps.length) { this.run = null; this.dropChest(r.def); return; }
    r.wait = STORY_PAUSE;
  }

  // ---------------- Truhe ----------------
  private dropChest(def: StoryDef) {
    const g = this.g, f = g.field;
    // am liebsten auf festem Boden in einem offenen Gang, sonst oben auf einem freiliegenden Block
    const floor: number[] = [];
    for (let i = 0; i < f.hp.length; i++) {
      if (!f.isOpen(i) || f.build[i]) continue;
      const below = f.at(f.x(i), f.y(i) + 1);
      if (below >= 0 && f.isAlive(below)) floor.push(i);
    }
    let x = f.left + f.width / 2, ty = Math.max(30, f.height * 0.2);
    if (floor.length) {
      const [cx, cy] = f.center(floor[Math.floor(rnd() * floor.length)]);
      x = cx; ty = cy + BLOCK / 2 - 6;
    } else {
      const ex = g.exposed();
      if (ex.length) { const [cx, cy] = f.center(ex[Math.floor(rnd() * ex.length)]); x = cx; ty = cy - BLOCK / 2 - 6; }
    }
    this.chest = { x, y: ty - 220, ty, vy: 0, t: 0, def, open: false, bounce: 0 };
    g.float(x, ty - 30, def.gold ? 'Eine GOLDENE Truhe fällt!' : 'Eine Truhe fällt!', def.gold ? '#ffd04d' : def.color, def.gold ? 11 : 9);
  }

  private updateChest(dt: number) {
    const c = this.chest!, g = this.g;
    c.t += dt;
    if (c.y < c.ty) {
      c.vy += 600 * dt; c.y += c.vy * dt;
      if (c.y >= c.ty) { c.y = c.ty; c.bounce = 0.3; g.boom(c.x, c.y, 8, 0.4); g.shake = Math.max(g.shake, 3); }
      return;
    }
    c.bounce = Math.max(0, c.bounce - dt);
    if (!c.open && c.t > 3) this.openChest();
    if (c.open && c.t > 5.5) this.chest = null;
  }

  /** Klick auf die Truhe öffnet sie sofort. */
  click(x: number, y: number): boolean {
    const c = this.chest;
    if (!c || c.open || c.y < c.ty || Math.abs(x - c.x) > 16 || Math.abs(y - c.y) > 16) return false;
    this.openChest();
    return true;
  }

  private openChest() {
    const c = this.chest!, g = this.g, s = g.s, def = c.def, n = def.steps.length;
    c.open = true; c.t = 3;
    const ore = Math.max(5, s.oreRate) * storyOreSec(n);
    g.addOre(ore, c.x, c.y, true);
    g.addShards(storyShards(n) + (def.gold ? GOLD_CHEST_SHARDS : 0), c.x, c.y);
    if (def.gold || rnd() < 0.5) g.luck.addTicket(1, c.x, c.y);
    if (def.gold) { g.confetti(c.x, c.y, 60); g.shake = Math.max(g.shake, 3); }
    g.floatNum(c.x, c.y - 16, ore, def.color, 10);
    g.ring(c.x, c.y, def.color, 40);
    g.sparkle(c.x, c.y, 24);
    if (!s.stories) s.stories = {};
    const first = !s.stories[def.id];
    s.stories[def.id] = (s.stories[def.id] || 0) + 1;
    const known = STORIES.filter(d => s.stories![d.id]).length;
    g.rewards.toast({ text: `Geschichte geschafft: ${def.name}`, sub: `+${oreTxt(ore)} · ${first ? `neue Geschichte (${known}/${STORIES.length})` : `${s.stories[def.id]}× erlebt`}`, color: def.color, life: 4 });
    sfx('relic', 1.2);
  }

  render(ctx: CanvasRenderingContext2D) {
    const c = this.chest;
    if (!c) return;
    const g = this.g, t = g.time;
    const sq = c.bounce > 0 ? 1 + c.bounce : 1;
    const al = c.open ? Math.max(0, 1 - (c.t - 3) / 2.5) : 1;
    glow(ctx, c.x, c.y, 22 + 4 * Math.sin(t * 5), hexRgb(c.def.color), 0.5 * al);
    if (c.def.gold) glow(ctx, c.x, c.y, 34 + 6 * Math.sin(t * 3), '255,210,90', 0.35 * al);
    const anim = !c.open ? 'closed' : c.t - 3 < 0.6 ? 'open' : 'opened';
    if (hasAnim('story_chest', anim)) drawSprite(ctx, 'story_chest', anim, c.open ? c.t - 3 : c.t, c.x, c.y, { alpha: al });
    else {
      // Platzhalter: kleine Pixel-Truhe
      ctx.globalAlpha = al;
      const w = 16, h = 11 / sq;
      ctx.fillStyle = c.def.gold ? '#c8962a' : '#6b3f1f'; ctx.fillRect(c.x - w / 2, c.y - h / 2, w, h);
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(c.x - w / 2, c.y - h / 2 + 3, w, 2); ctx.fillRect(c.x - 1, c.y - h / 2 + 2, 2, 4);
      if (c.open) { ctx.fillStyle = c.def.color; ctx.fillRect(c.x - w / 2 + 2, c.y - h / 2 - 4, w - 4, 3); }
      else { ctx.fillStyle = '#8a5a2f'; ctx.fillRect(c.x - w / 2, c.y - h / 2 - 3, w, 3); }
      ctx.globalAlpha = 1;
    }
    if (!c.open && c.y >= c.ty && Math.floor(t * 3) % 2 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(c.x + 6, c.y - 10, 2, 2); }
  }
}

export function hexRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}
