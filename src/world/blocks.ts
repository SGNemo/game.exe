// Block-Arten im Feld (Runde 5): zähe Blöcke, gesperrte Blöcke (Werkzeug/Schlüssel), Werkzeug-Fieber
// und die Glücksader aus dem Glücksautomaten. Zahlen in data/blocks.ts, Feld-Teil in field.ts
// (kindOf, isLocked, effHp, setOpenKinds). game.ts ruft nur this.blocks.* auf.
import { oreTxt } from '../coins';
import { drawSprite, hasAnim, sheets } from '../assets';
import { BLOCK_KINDS, TRESOR_SECS, isBlockKind, openKinds, type BlockKind } from '../data/blocks';
import { sfx } from '../sfx';
import { BLOCK, VEIN_ORES, type VeinOre } from './field';
import { FC } from './fc';
import type { Game } from './game';
import { SIDE_D, SIDE_L, SIDE_R, SIDE_U, raggedSheet } from './blockblend';
import { NATURAL_KINDS, materialCanvas } from './matblend';
import { drawTile, type Tile } from './tilestore';
import { FORM_INFO, SPECIAL_COLOR, SPECIAL_HELP, specialName } from '../data/blockinfo';
import { startDone } from '../data/tutorial';

/** Runde 33: Sonderblöcke beim ersten Sehen erklären, höchstens alle so viele Sekunden einer. */
export const SPECIAL_SEEN_GAP = 25;
/** Alte Spielstände ab dieser Rekordtiefe kennen die Sonderblöcke schon (keine Meldungs-Flut). */
export const SPECIAL_SEEN_OLD_DEPTH = 10;

export class BlockFx {
  /** Werkzeug-Fieber (aus dem Glücksautomaten): so lange sind alle gesperrten Blöcke offen */
  toolT = 0;
  toolMax = 1;
  private syncT = 0;
  private seenT = 2;
  private spGap = 0;

  constructor(private g: Game) {}

  get keys() { return this.g.s.gamble.keys || 0; }

  /** Offene Arten neu berechnen (nach Upgrades, Schlüssel, Fieber). */
  sync() {
    const g = this.g, f = g.field;
    if (f.setOpenKinds(openKinds(g.s.upgrades, this.keys, this.toolT > 0))) {
      g.dirty();
      g.forgetHard();
      if (f.alive === 0 && f.appear >= 1) g.checkCleared();
    }
  }

  update(dt: number) {
    if (this.toolT > 0) { this.toolT = Math.max(0, this.toolT - dt); if (this.toolT === 0) this.sync(); }
    if ((this.syncT -= dt) <= 0) { this.syncT = 0.5; this.sync(); }
    this.spGap -= dt;
    if ((this.seenT -= dt) <= 0) { this.seenT = 3; this.checkSeen(); }
  }

  /** Erste Begegnung mit einer Block-Art: Hinweis, was sie braucht. */
  private checkSeen() {
    const g = this.g, f = g.field, s = g.s;
    if (f.appear < 1) return;
    const seen = (s.seenBlocks ||= {});
    for (let i = 0; i < f.exposed.length; i++) {
      if (!f.exposed[i]) continue;
      const k = f.kindOf(i);
      if (!k || seen[k]) continue;
      seen[k] = 1;
      const def = BLOCK_KINDS[k];
      g.rewards.toast({ text: 'Neu: ' + def.name, sub: def.hint, color: def.color, keep: true });
      const [x, y] = f.center(i);
      g.ring(x, y, def.color, 20);
      g.momentAt = { x, y, t: g.time };
      return; // eine Meldung reicht pro Runde
    }
    this.checkSpecials(seen);
  }

  /**
   * Runde 33 (Wunsch der Person: „welcher Block was macht“): Sonderblöcke (Gold, Bombe, Splitter …) und
   * gesperrte Erz-Adern beim ersten Sehen kurz erklären. Merker `sp_<art>` bzw. `form` in s.seenBlocks.
   */
  private checkSpecials(seen: Record<string, number>) {
    const g = this.g, f = g.field, s = g.s;
    if (!seen.sp_v) { // alte Stände: wer schon tief war, kennt sie (sie stehen dann gleich im Nachschlagen)
      if ((s.totals.maxDepth || 0) >= SPECIAL_SEEN_OLD_DEPTH) { for (const k in SPECIAL_HELP) seen['sp_' + k] = 1; seen.form = 1; }
      seen.sp_v = 1;
    }
    if (this.spGap > 0 || !startDone(s) || g.intro) return;
    for (let i = 0; i < f.exposed.length; i++) {
      if (!f.exposed[i] || !f.isAlive(i) || g.fog.hidden(i)) continue;
      const sp = f.special[i] || '';
      let key = '', name = '', help = '', color = '';
      if (sp && SPECIAL_HELP[sp] && !seen['sp_' + sp]) { key = 'sp_' + sp; name = specialName(sp); help = SPECIAL_HELP[sp]; color = SPECIAL_COLOR[sp] ?? '#ffe066'; }
      else if (!seen.form && f.formClosed(i)) { key = 'form'; name = FORM_INFO.name; help = FORM_INFO.help; color = FORM_INFO.color; }
      if (!key) continue;
      seen[key] = 1;
      this.spGap = SPECIAL_SEEN_GAP;
      g.rewards.toast({ text: 'Neu: ' + name, sub: help, color });
      const [x, y] = f.center(f.anchor(i));
      g.ring(x, y, color, 16);
      return;
    }
  }

  /** Spieler klickt/markiert einen Block: bei gesperrten kurz sagen, was fehlt. true = Hinweis gezeigt. */
  hint(i: number): boolean {
    const g = this.g, f = g.field;
    if (i < 0 || !f.isAlive(i) || !f.isLocked(i) || !f.kindOf(i)) return false; // Taschen: siehe expedition.hint
    const def = BLOCK_KINDS[f.kindOf(i) as BlockKind];
    const [x, y] = f.center(i);
    g.float(x, y - 10, def.hint, FC.bad, 6);
    return true;
  }

  /** Ein Block einer Art ist zerbrochen (Wert ist schon in field.value eingerechnet). */
  onBreak(sp: string, x: number, y: number) {
    if (!isBlockKind(sp)) return;
    const g = this.g, def = BLOCK_KINDS[sp];
    g.sparkle(x, y, sp === 'urgestein' ? 24 : 8);
    g.ring(x, y, def.color, sp === 'urgestein' ? 34 : 16);
    g.float(x, y - 10, `${def.name.toUpperCase()} ×${def.value}`, FC.mult, sp === 'urgestein' ? 10 : 8);
    if (sp === 'urgestein' || sp === 'tresor') g.wucht.schlag(x, y, def.color, 2);
    if (sp === 'urgestein') { g.boom(x, y, 30, 1.2); g.shake = Math.max(g.shake, 6); if (g.onScreen(x, y)) sfx('giga'); }
    else if (sp === 'zaeh') g.shake = Math.max(g.shake, 2);
    if (sp === 'tresor') {
      const s = g.s;
      // Balancing Runde 7: ein Pack nur, wenn ein Schlüssel verbraucht wurde. Im Werkzeug-Fieber (ohne Schlüssel)
      // gab es sonst Hunderte Gratis-Packs (Bot: 386 bis 606 Packs aus Tresoren in 14 h).
      const usedKey = this.keys > 0 && this.toolT <= 0;
      if (usedKey) s.gamble.keys = this.keys - 1;
      const v = Math.max(s.oreRate, 2) * TRESOR_SECS;
      g.addOre(v, x, y, true);
      if (usedKey) { s.packs += 1; g.emitPack(); }
      g.confetti(x, y, 40);
      sfx('relic', 1.2);
      g.rewards.toast({ text: 'Tresor geknackt!', sub: usedKey ? `+1 Booster-Pack · +${oreTxt(v)}` : `+${oreTxt(v)}`, color: def.color });
      this.sync();
    }
  }

  /** Werkzeug-Fieber: alle gesperrten Blöcke für secs Sekunden offen. */
  toolFever(secs: number) {
    this.toolT = Math.max(this.toolT, secs);
    this.toolMax = Math.max(this.toolT, 1);
    this.sync();
  }

  /**
   * Glücksader: an einer Stelle nahe der Krümel wird Gestein zu einer dicken Ader des besten
   * freigeschalteten Erzes (size Zellen). Gibt die Zahl der Zellen zurück.
   */
  luckyVein(size: number): number {
    const g = this.g, f = g.field;
    if (f.appear < 1) return 0;
    const cand: number[] = [];
    for (let i = 0; i < f.exposed.length; i++) if (f.exposed[i] && !f.special[i] && !f.isGiga(i)) cand.push(i);
    if (!cand.length) return 0;
    const tiers = Math.max(1, Math.min(VEIN_ORES.length, g.st.oreTiers));
    const ore: VeinOre = VEIN_ORES[tiers - 1];
    const n = f.paintLucky(cand[Math.floor(Math.random() * cand.length)], size, ore);
    if (n) g.dirty();
    return n;
  }

  // ---------------- Zeichnen ----------------
  /** Block einer Art zeichnen (Sprite aus 'block_kind', sonst Platzhalter auf dem Gestein). */
  /** Runde 22: ausgefranstes Material-Bild; Seiten zu Block-Nachbarn anderer Art bekommen Franse (zum Gang bleibt die Kante). */
  private ragged(i: number, k: BlockKind, hh: number): Tile | null {
    const f = this.g.field, cx = f.x(i), cy = f.y(i);
    const other = (dx: number, dy: number) => { const j = f.at(cx + dx, cy + dy); return j >= 0 && f.isAlive(j) && !f.solid[j] && f.kindOf(j) !== k; };
    const mask = (other(-1, 0) ? SIDE_L : 0) | (other(1, 0) ? SIDE_R : 0) | (other(0, -1) ? SIDE_U : 0) | (other(0, 1) ? SIDE_D : 0);
    // Runde 22 (zweite Bewertung): zäh/Eisen als Material im Gestein statt als Kachel (matblend.ts); ?natur=0 = Kachel
    if (this.natural && NATURAL_KINDS.has(k)) return materialCanvas(k, cx, cy + f.depth0 * 8, mask);
    const n = sheets.block_kind.animations[k].frames.length;
    return raggedSheet('block_kind', k, n > 1 ? hh % n : 0, mask);
  }
  /** zäh/Eisen als Material im Gestein (Vergleich: ?natur=0 oder game.blocks.natural = false). */
  natural = typeof location === 'undefined' || !/[?&]natur=0/.test(location.search);
  draw(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, t: number) {
    const f = this.g.field;
    const k = f.kindOf(i) as BlockKind;
    const hh = ((i + f.depth0 * 977) * 2654435761) >>> 0;
    const locked = f.isLocked(i);
    const h = BLOCK / 2;
    const rg = this.g.blend && k !== 'tresor' && hasAnim('block_kind', k) ? this.ragged(i, k, hh) : null;
    if (k === 'tresor' && hasAnim('block_kind', k)) {
      // Runde 49: der Tresor ist ein Ding im Gestein (Bild ohne Stein-Hintergrund), kein Material
      this.g.paintHost(ctx, i, x, y, hh, null);
      drawSprite(ctx, 'block_kind', k, t, x, y, { frame: hh % sheets.block_kind.animations[k].frames.length });
    } else if (rg) {
      // Runde 22: Material im Gestein, ohne Fase, Kante zu anderen Nachbarn ausgefranst
      this.g.paintHost(ctx, i, x, y, hh, null);
      drawTile(ctx, rg, Math.round(x - h), Math.round(y - h));
    } else if (hasAnim('block_kind', k)) {
      const n = sheets.block_kind.animations[k].frames.length;
      drawSprite(ctx, 'block_kind', k, t, x, y, { frame: n > 1 ? hh % n : undefined });
    } else {
      drawSprite(ctx, 'block', f.rock(i), t, x, y);
      this.placeholder(ctx, k, x - h, y - h, t, hh);
    }
    if (locked) {
      if (hasAnim('block_kind', 'lock')) drawSprite(ctx, 'block_kind', 'lock', t * 0.25, x, y);
      else {
        // Kette quer drüber und ein kleines Schloss
        ctx.fillStyle = 'rgba(10,6,20,0.35)';
        ctx.fillRect(x - h, y - h, BLOCK, BLOCK);
        ctx.fillStyle = '#b8b0c8';
        for (let d = -6; d <= 6; d += 3) ctx.fillRect(Math.round(x + d), Math.round(y + d * 0.5) - 1, 2, 2);
        ctx.fillStyle = '#e0b060';
        ctx.fillRect(x - 2, y - 1, 5, 4);
        ctx.fillStyle = '#3a2a10';
        ctx.fillRect(x, y, 1, 2);
        ctx.strokeStyle = '#e0b060';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 1.5, y - 3.5, 3, 3);
      }
    } else if (this.toolT > 0 && BLOCK_KINDS[k].need) {
      // Werkzeug-Fieber: offene Sperr-Blöcke schimmern
      ctx.globalAlpha = 0.22 + 0.08 * Math.sin(t * 2 + i); // sanft statt flackernd
      ctx.fillStyle = '#7dff9a';
      ctx.fillRect(x - h, y - h, BLOCK, BLOCK);
      ctx.globalAlpha = 1;
    }
    // Fortschritt bei langen Blöcken: kleiner Balken, sobald angeknabbert
    const fr = f.hp[i] / f.maxHp[i];
    if (fr < 0.999 && fr > 0 && (k === 'zaeh' || k === 'urgestein' || !locked)) {
      ctx.fillStyle = 'rgba(10,6,20,0.7)';
      ctx.fillRect(x - h + 1, y + h - 3, BLOCK - 2, 2);
      ctx.fillStyle = BLOCK_KINDS[k].color;
      ctx.fillRect(x - h + 1, y + h - 3, Math.max(1, Math.round((BLOCK - 2) * (1 - fr))), 2);
    }
  }

  private placeholder(ctx: CanvasRenderingContext2D, k: BlockKind, x0: number, y0: number, t: number, hh: number) {
    const px = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x0 + x, y0 + y, w, h); };
    switch (k) {
      case 'zaeh':
        px(0, 0, 16, 16, 'rgba(40,30,55,0.45)');
        for (let b = 0; b < 3; b++) px(0, 3 + b * 5 + (hh % 2), 16, 2, 'rgba(20,14,30,0.55)');
        px(0, 0, 16, 1, 'rgba(255,255,255,0.12)');
        break;
      case 'urgestein':
        px(0, 0, 16, 16, 'rgba(120,90,50,0.5)');
        px(4, 4, 2, 6, '#e0c080'); px(8, 6, 4, 2, '#e0c080'); px(10, 9, 2, 3, '#e0c080');
        if (Math.sin(t * 1.5 + hh) > 0.7) px(7, 7, 2, 2, '#fff0c0');
        break;
      case 'eisen':
        px(1, 1, 14, 14, '#6a7080'); px(1, 1, 14, 1, '#aab4c4'); px(1, 8, 14, 1, '#4a5060');
        for (const [a, b] of [[3, 3], [12, 3], [3, 12], [12, 12]]) px(a, b, 1, 1, '#d0d8e8');
        break;
      case 'panzer':
        px(0, 0, 16, 16, 'rgba(110,90,255,0.4)');
        px(3, 2, 3, 6, '#b8a8ff'); px(9, 5, 4, 7, '#8a7cff'); px(5, 10, 3, 4, '#d8d0ff');
        break;
      case 'glut': {
        px(0, 0, 16, 16, 'rgba(30,15,15,0.6)');
        const p = 0.5 + 0.5 * Math.sin(t * 3 + hh);
        ctx.globalAlpha = 0.6 + 0.4 * p;
        px(5, 5, 6, 6, '#ff7a3c'); px(7, 7, 2, 2, '#ffd23f');
        ctx.globalAlpha = 1;
        break;
      }
      case 'tresor':
        px(2, 3, 12, 11, '#6a4a2a'); px(2, 3, 12, 2, '#8a6a3a'); px(2, 8, 12, 1, '#e0b060');
        px(7, 7, 2, 3, '#e0b060');
        break;
    }
  }
}
