// Start-Tutorial und Erklär-Tipps: kleine Blase mit Pfeil und sanft leuchtendem Rahmen um das Neue.
// Blockiert nichts (kein Fenster), wartet, solange ein Fenster/Pack offen ist. Inhalt: data/tutorial.ts.
// Nachschlagen: Knopf „?“ oben (alle bekannten Tipps, nochmal zeigen, an/aus, Tutorial neu).
import { tabArea, type Tab } from './upgrades';
import { RESOURCE_SOURCES } from '../data/sources';
import { moreProxy } from './hudmore';
import { blockLexicon } from '../data/blockinfo';
import { claimTasks, lexiconTips, nextTip, startTask, TIP_BY_ID, type TipDef, type TipKind } from '../data/tutorial';
import { sfx } from '../sfx';
import { BLOCK, GROUND_Y } from '../world/field';
import type { Game } from '../world/game';
import { closeModal, esc, isModalOpen, openModal } from './modal';
import { NeuCard, type CardSource } from './neucard';
import { packOpen } from './rewards';
import { isUnlocked, UNLOCKS } from '../data/unlocks';

const KEY = 'kb-tips';
/** Tipps an? (Einstellung je Gerät, Standard an) */
export function tipsOn(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
function setTipsOn(on: boolean) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* egal */ } }

/** Neu/Hürde-Tipps verschwinden nach so vielen Sekunden von selbst (bleiben im Nachschlagen). */
const AUTO_HIDE = 30;
/** Pause nach einer Freischalt-Meldung, damit nicht alles gleichzeitig aufpoppt. */
const GAP = 1.5;
/** Runde 47 (Erster Eindruck): nach einer großen Neu-Karte etwas Ruhe, damit nicht zwei Karten direkt nacheinander kommen. */
const CARD_GAP = 25;
/** So lange wartet eine Neu-Karte höchstens darauf, dass ihr Ziel sichtbar wird. */
const SRC_WAIT = 2;
/** Sekunden, bis „Dein Ziel“ (letzter Start-Schritt) von selbst geht. */
const ZIEL_HIDE = 15;
/** Zeitlupe bei wichtigen ersten Momenten: Tempo, längste Dauer (echte Sekunden) und wie frisch der Moment sein muss. */
const SLOW_SCALE = 0.25;
const SLOW_MAX = 10;
const SLOW_FRESH = 20;
/** Neu-Fenster (Wunsch der Person 21.12.): nur zeigen, wenn jemand da ist (Sekunden ohne Eingabe). */
const CARD_AWAY = 20;
/** Nach „Cool!“ leuchtet das Neue noch so lange an seinem echten Platz. */
const RING_AFTER = 3.5;
/**
 * Testfeedback 26.12.: Neues war schon da, bevor seine Karte kam (Pause zwischen Karten, niemand an der Maus).
 * Ist die Freischaltung schon passiert, reicht diese kurze Pause, und die Karte kommt auch nach etwas längerem Zuschauen.
 */
const NEU_GAP = 6;
const NEU_AWAY = 90;
const UNLOCK_IDS = new Set(UNLOCKS.map(u => u.id));

type Rect = { l: number; t: number; r: number; b: number };

export class TutorialGuide {
  private box: HTMLElement;
  private ring: HTMLElement;
  private cur: TipDef | null = null;
  /** Nur zum Ansehen aus dem Nachschlagen (nicht im Spielstand merken). */
  private replay = false;
  private shownT = 0;
  /** Zeitlupe läuft seit … Sekunden (-1 = aus). */
  private slowT = -1;
  private waitT = 3; // nach dem Laden kurz warten
  private srcWait = 0;
  private scrolled = false;
  /** Neu-Fenster statt Blase (Freischaltungen und Hürden, nicht beim Nachschlagen). */
  private card = new NeuCard();
  private cardMode = false;
  /** Nach „Cool!“: nur noch der leuchtende Rahmen am echten Platz (Sekunden). */
  private ringT = -1;

  constructor(private game: Game) {
    this.box = document.createElement('div');
    this.box.id = 'tipbox';
    this.box.hidden = true;
    this.box.setAttribute('role', 'status');
    this.ring = document.createElement('div');
    this.ring.id = 'tipring';
    this.ring.hidden = true;
    document.body.append(this.ring, this.box);
    // Freischaltung mit eigenem Tipp: die Blase erklärt sie, die Meldung rechts entfällt
    game.tipCovers = id => tipsOn() && !!TIP_BY_ID[id] && TIP_BY_ID[id].kind === 'neu' && !game.s.tips?.[id];
    // Klick auf das Ziel selbst = verstanden (z. B. Reiter angeklickt)
    document.addEventListener('click', e => {
      const t = this.cur;
      if (!t || t.kind === 'start') return;
      const el = this.targetEl();
      if (el && el.contains(e.target as Node) && !this.box.contains(e.target as Node)) {
        // Reiter angeklickt: der Pfeil wandert zur Upgrade-Zeile, wenn es eine gibt; sonst fertig
        setTimeout(() => { if (this.cur === t && this.targetEl() === el) this.close(); }, 60);
      }
    }, true);
    // Knopf „?“ in der Knopfreihe oben
    const views = document.getElementById('views');
    const gear = document.getElementById('btn-settings');
    if (views) {
      const b = document.createElement('button');
      b.id = 'btn-help';
      b.className = 'sq';
      b.title = 'Tipps und Erklärungen';
      b.setAttribute('aria-label', 'Tipps und Erklärungen');
      b.textContent = '?';
      b.addEventListener('click', () => openLexicon(this.game, this));
      views.insertBefore(b, gear ?? null);
    }
  }

  /** Läuft mit dem HUD (10x pro Sekunde). */
  update(dt: number) {
    const s = this.game.s;
    // Runde 17: erste Aufgabe zum Neuen geschafft (auch lange nach dem Tipp) = kleine Feier
    for (const t of claimTasks(s)) {
      this.game.rewards.toast({ text: 'Erste Aufgabe geschafft!', sub: t.task!.text, color: '#9fe3a0', icon: 'feat' });
      this.game.confetti(0, -BLOCK * 3, 30);
      sfx('milestone');
      if (this.cur === t && !this.replay) { this.box.querySelector('.ttask')?.classList.add('done'); this.card.taskDone(); this.shownT = Math.max(this.shownT, AUTO_HIDE - 3); }
    }
    if (this.slowT >= 0 && ((this.slowT += dt) > SLOW_MAX || isModalOpen())) this.endSlow(); // nie hängen bleiben
    if (isModalOpen() || packOpen()) { this.hideVisual(); if (this.cardMode) this.card.root.hidden = true; return; }
    if (this.cardMode && this.card.root.hidden) this.card.root.hidden = false;
    if (this.ringT >= 0) { if ((this.ringT -= dt) < 0) this.close(); else this.placeRing(); return; }
    if (this.cur && this.cardMode) { this.shownT += dt; return; } // wartet auf „Cool!“
    if (this.cur) {
      this.shownT += dt;
      const t = this.cur;
      if (!this.replay && t.done?.(s)) { this.close(); return; }
      // Erster Eindruck: der letzte Start-Schritt („Dein Ziel“) hat keine Aufgabe und verschwindet von selbst,
      // statt ewig über dem HUD zu stehen, wenn niemand „OK“ drückt.
      if (!this.replay && t.id === 'start_ziel' && this.shownT > ZIEL_HIDE) { this.close(); return; }
      if (!this.replay && t.kind !== 'start' && this.shownT > (t.task && !this.box.querySelector('.ttask.done') ? AUTO_HIDE * 1.5 : AUTO_HIDE)) { this.close(); return; }
      this.place();
      return;
    }
    if ((this.waitT -= dt * this.mal) > 0) {
      if (this.waitT > CARD_GAP - NEU_GAP) return;
      const n = nextTip(s);
      if (!n || !this.dringend(n)) return;
    }
    const t = nextTip(s);
    if (!t) return;
    if (!tipsOn()) { s.tips![t.id] = 1; if (t.kind === 'start') s.tips!.start_done = 1; return; }
    // Neu-Fenster nur, wenn jemand da ist (sonst wartet es, bis die Person zurück ist)
    if (t.kind !== 'start' && this.game.awaySec > (this.dringend(t) ? NEU_AWAY : CARD_AWAY)) return;
    // Runde 47: das Ziel (z. B. ein neuer Reiter) erscheint oft erst ein Bild später; kurz warten, sonst zeigt die Karte nur ✦
    if (t.kind !== 'start' && !this.srcOk(t) && (this.srcWait += dt) < SRC_WAIT) return;
    this.srcWait = 0;
    this.show(t, false);
  }

  /** Test-Tempo: Pausen zwischen Karten laufen mit, sonst kämen Erklärungen im Zeitraffer zu spät. */
  mal = 1;

  /** Freischaltung ist schon da, ihre Erklärung fehlt noch. */
  private dringend(t: TipDef): boolean { return t.kind === 'neu' && UNLOCK_IDS.has(t.id) && isUnlocked(this.game.s, t.id); }

  /** Tipp zeigen (replay = aus dem Nachschlagen, ändert den Spielstand nicht). */
  show(t: TipDef, replay: boolean) {
    this.cur = t;
    this.replay = replay;
    this.shownT = 0;
    this.scrolled = false;
    const start = t.kind === 'start';
    const step = start ? `<span class="tstep">${startIndex(t.id)} / 4</span>` : '';
    const world = t.targets.find(x => x.startsWith('world:'));
    const btns: string[] = [];
    if (world) btns.push('<button class="tlook">Hinsehen</button>');
    // Jeder Tipp lässt sich wegklicken (Wunsch der Person: beim Feld-Schritt gab es kein „Weiter“)
    btns.push(`<button class="tok primary">${start && !replay && t.id !== 'start_ziel' ? 'Weiter' : 'OK'}</button>`);
    if (start && !replay) btns.push('<button class="tskip">Tutorial überspringen</button>');
    this.box.className = 'tip-' + t.kind;
    // Runde 17: kleine erste Aufgabe zum Neuen (Haken, sobald erledigt)
    if (t.task && !replay) startTask(this.game.s, t);
    const taskDone = !!t.task && (this.game.s.tips?.['a_' + t.id] === 2 || t.task.done(this.game.s));
    const taskHtml = t.task ? `<div class="ttask${taskDone ? ' done' : ''}"><i></i>Erste Aufgabe: ${esc(t.task.text)}</div>` : '';
    this.box.innerHTML = `<i class="tarrow"></i><b>${esc(t.title)}</b>${step}<p>${esc(t.text)}</p>${taskHtml}<div class="trow">${btns.join('')}</div>`;
    this.box.querySelector('.tok')?.addEventListener('click', () => this.close());
    this.box.querySelector('.tskip')?.addEventListener('click', () => {
      const tp = this.game.s.tips!;
      tp.start_done = 1;
      for (const id of Object.keys(TIP_BY_ID)) if (TIP_BY_ID[id].kind === 'start') tp[id] = 1;
      this.close();
    });
    this.box.querySelector('.tlook')?.addEventListener('click', () => {
      const a = world!.slice(6);
      if (a.startsWith('prop:')) this.lookProp(a.slice(5));
      else this.game.focus(a as 'field' | 'board' | 'village');
    });
    // Runde 17: bei Neuem in der Welt fährt die Kamera einmal von selbst hin (nicht beim Nachschlagen)
    if (t.cam && !replay && t.kind === 'neu') this.game.focus(t.cam);
    // Erster Eindruck: frischer wichtiger Moment = Zeitlupe + Kamera an die Stelle (verpasst, z. B. offline: nur der Tipp)
    const m = this.game.momentAt;
    if (t.slow && !replay && !this.game.headless && m && this.game.time - m.t < SLOW_FRESH) {
      this.game.timeScale = SLOW_SCALE;
      this.slowT = 0;
      this.game.zoomTo(m.x, m.y, 4);
    }
    this.cardMode = !replay && !start;
    this.ringT = -1;
    if (this.cardMode) { this.showCard(t, !!world, taskHtml); return; }
    this.box.hidden = false;
    this.box.classList.remove('pop'); void this.box.offsetWidth; this.box.classList.add('pop');
    this.place();
  }

  /** Neu-Fenster (Vorbild „It's Fine“): Karte in der Mitte, Ausschnitt mit Pfeil, „Cool!“. */
  private showCard(t: TipDef, look: boolean, taskHtml: string) {
    this.hideVisual();
    this.card.onCool = () => this.cool();
    this.card.onLook = () => { this.cool(); this.box.querySelector<HTMLElement>('.tlook')?.click(); };
    this.card.show(t, this.cardSource(), { look, taskHtml });
    sfx('unlock');
  }

  /** Runde 47: hätte die Karte für Tipp t schon ein Bild (Welt-Ausschnitt im Bild oder sichtbaren Knopf)? */
  private srcOk(t: TipDef): boolean {
    const c = this.cur, sc = this.scrolled;
    this.cur = t;
    const ok = !!this.cardSource().rect;
    this.cur = c; this.scrolled = sc;
    return ok;
  }

  private cardSource(): CardSource {
    // Im Neu-Fenster lieber die Welt zeigen (Brett, Dorf, Gebäude): ein Bild sagt mehr als ein Reiter
    const w = this.cur?.targets.find(x => x.startsWith('world:'));
    const wr = w ? this.worldRect(w.slice(6)) : null;
    if (wr) return { rect: wr, el: null, world: true };
    const tr = this.targetRect();
    return { rect: tr?.r ?? null, el: tr && !tr.world ? this.targetEl() : null, world: !!tr?.world };
  }

  /** „Cool!“: Karte zu, das Neue leuchtet noch kurz an seinem echten Platz. */
  private cool() {
    if (!this.cardMode) return;
    this.cardMode = false;
    this.card.hide();
    if (this.cur && !this.replay) this.game.s.tips![this.cur.id] = 1;
    this.ringT = RING_AFTER;
    this.placeRing();
  }

  private placeRing() {
    const tr = this.cur ? this.targetRect() : null;
    if (!tr) { this.ring.hidden = true; return; }
    const r = tr.r, pad = tr.world ? 2 : 4;
    this.ring.hidden = false;
    this.ring.classList.toggle('world', tr.world);
    this.ring.classList.toggle('gross', !!tr.gross);
    Object.assign(this.ring.style, { left: `${r.l - pad}px`, top: `${r.t - pad}px`, width: `${r.r - r.l + 2 * pad}px`, height: `${r.b - r.t + 2 * pad}px` });
  }

  /**
   * Jedes Bild direkt nach dem Zeichnen der Welt: Blase und Rahmen kleben am Ziel, auch wenn die
   * Kamera fährt (vorher nur 10x pro Sekunde = hing hinterher).
   */
  follow() {
    if (this.cardMode) { if (!this.card.root.hidden) this.card.follow(this.cardSource()); return; }
    // Fenster offen: Rahmen bleibt weg (vorher blinkte er über den Einstellungen, weil update ihn versteckte und follow ihn wieder zeigte)
    if (this.ringT >= 0) { if (!isModalOpen() && !packOpen()) this.placeRing(); return; }
    if (this.cur && !this.box.hidden && !isModalOpen()) this.place();
  }

  /** Zeitlupe beenden: Spiel läuft wieder normal schnell. */
  private endSlow() {
    this.slowT = -1;
    this.game.timeScale = 1;
  }

  close() {
    if (this.slowT >= 0) this.endSlow();
    const t = this.cur, rep = this.replay;
    if (t && !rep) this.game.s.tips![t.id] = 1;
    this.cur = null;
    this.replay = false;
    this.waitT = t && t.kind !== 'start' && !rep ? CARD_GAP : GAP;
    this.ringT = -1;
    if (this.cardMode) { this.cardMode = false; this.card.hide(); }
    this.hideVisual();
  }

  private hideVisual() {
    if (!this.box.hidden) this.box.hidden = true;
    if (!this.ring.hidden) this.ring.hidden = true;
  }

  /** Erstes sichtbares Ziel-Element (DOM-Ziele). */
  private targetEl(): HTMLElement | null {
    const t = this.cur;
    if (!t) return null;
    for (const sel of [`[data-tip="${t.id}"]`, ...t.targets]) {
      if (sel.startsWith('world:')) continue;
      const el = findEl(sel);
      if (el && visible(el)) return el;
    }
    return null;
  }

  /** Ziel-Rechteck auf dem Bildschirm (erstes sichtbares). */
  private targetRect(): { r: Rect; world: boolean; gross?: boolean } | null {
    const t = this.cur!;
    for (const sel of [`[data-tip="${t.id}"]`, ...t.targets]) {
      if (sel.startsWith('world:')) {
        const r = this.worldRect(sel.slice(6));
        if (r) return { r, world: true, gross: !sel.startsWith('world:prop:') };
        continue;
      }
      const el = findEl(sel);
      if (!el || !visible(el)) continue;
      if (sel.startsWith('up:') && !this.scrolled) { this.scrolled = true; el.scrollIntoView({ block: 'nearest' }); }
      const b = el.getBoundingClientRect();
      return { r: { l: b.left, t: b.top, r: b.right, b: b.bottom }, world: false };
    }
    // Ziel liegt in der eingeklappten Upgrade-Leiste: auf den Knopf zum Aufklappen zeigen
    if (document.body.classList.contains('collapsed') && t.targets.some(x => x.startsWith('tab:') || x.startsWith('up:'))) {
      const sb = document.getElementById('sidebtn');
      if (sb && visible(sb)) { const b = sb.getBoundingClientRect(); return { r: { l: b.left, t: b.top, r: b.right, b: b.bottom }, world: false }; }
    }
    return null;
  }

  /** Runde 30: Gebäude im Dorf, auf das ein Tipp zeigt. */
  private propOf(kind: string) { return this.game.village.props.find(p => p.kind === kind); }

  /** Runde 30: Kamera fährt zum Gebäude (Knopf „Hinsehen“). */
  private lookProp(kind: string) {
    const p = this.propOf(kind);
    if (p) this.game.zoomTo(p.x, (this.game.village.topY(p) + GROUND_Y) / 2, 6);
    else this.game.focus('village');
  }

  private worldRect(which: string): Rect | null {
    const g = this.game, f = g.field;
    let x0: number, x1: number, y0: number, y1: number;
    if (which.startsWith('prop:')) {
      const p = this.propOf(which.slice(5));
      if (!p) return null;
      const w = Math.max(24, p.w || 30);
      x0 = p.x - w / 2; x1 = p.x + w / 2; y0 = Math.min(GROUND_Y - 24, g.village.topY(p)); y1 = GROUND_Y;
    } else if (which === 'field') { x0 = f.left; x1 = f.left + f.width; y0 = 0; y1 = Math.min(f.height, 8 * BLOCK); }
    else if (which === 'board') { x0 = g.boardLeft; x1 = g.boardRight; y0 = g.boardTop; y1 = g.boardBottom(); }
    else { x0 = -Math.min(200, f.width * 0.45); x1 = -x0; y0 = GROUND_Y - 60; y1 = GROUND_Y; }
    const [ax, ay] = g.toScreen(x0, y0), [bx, by] = g.toScreen(x1, y1);
    const vx = g.viewX;
    const r = { l: Math.max(vx, ax + vx), t: Math.max(0, ay), r: Math.min(vx + g.viewW, bx + vx), b: Math.min(g.viewH, by) };
    if (r.r - r.l < 24 || r.b - r.t < 24) return null; // nicht im Bild
    return r;
  }

  private place() {
    const box = this.box, ring = this.ring;
    if (box.hidden) { box.hidden = false; }
    const tr = this.targetRect();
    const W = innerWidth, H = innerHeight;
    const bw = box.offsetWidth, bh = box.offsetHeight;
    const gap = 14, m = 8;
    const arrow = box.querySelector<HTMLElement>('.tarrow')!;
    if (!tr) {
      // kein Ziel sichtbar: oben in der Mitte, ohne Pfeil
      ring.hidden = true;
      setPos(box, this.game.viewX + (this.game.viewW - bw) / 2, 70);
      arrow.className = 'tarrow none';
      return;
    }
    const r = tr.r;
    ring.hidden = false;
    const pad = tr.world ? 2 : 4;
    ring.classList.toggle('world', tr.world);
    this.ring.classList.toggle('gross', !!tr.gross);
    Object.assign(ring.style, { left: `${r.l - pad}px`, top: `${r.t - pad}px`, width: `${r.r - r.l + 2 * pad}px`, height: `${r.b - r.t + 2 * pad}px` });
    const cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2;
    const clampX = (x: number) => Math.max(m, Math.min(W - bw - m, x));
    const clampY = (y: number) => Math.max(m, Math.min(H - bh - m, y));
    let x: number, y: number, side: string;
    if (r.b + gap + bh < H - m) { side = 'up'; x = clampX(cx - bw / 2); y = r.b + gap; }
    else if (r.t - gap - bh > m) { side = 'down'; x = clampX(cx - bw / 2); y = r.t - gap - bh; }
    else if (r.r + gap + bw < W - m) { side = 'left'; x = r.r + gap; y = clampY(cy - bh / 2); }
    else if (r.l - gap - bw > m) { side = 'right'; x = r.l - gap - bw; y = clampY(cy - bh / 2); }
    else { side = 'none'; x = clampX(cx - bw / 2); y = clampY(r.t + 20); } // großes Ziel (Feld): Blase hinein
    setPos(box, x, y);
    arrow.className = 'tarrow ' + side;
    if (side === 'up' || side === 'down') arrow.style.left = `${Math.max(10, Math.min(bw - 22, cx - x - 6))}px`, arrow.style.top = '';
    else if (side === 'left' || side === 'right') arrow.style.top = `${Math.max(8, Math.min(bh - 20, cy - y - 6))}px`, arrow.style.left = '';
  }
}

function setPos(el: HTMLElement, x: number, y: number) {
  const l = `${Math.round(x)}px`, t = `${Math.round(y)}px`;
  if (el.style.left !== l) el.style.left = l;
  if (el.style.top !== t) el.style.top = t;
}

function findEl(sel: string): HTMLElement | null {
  try {
    if (sel.startsWith('up:')) return document.getElementById('up-' + sel.slice(3));
    if (sel.startsWith('tab:')) {
      const el = document.querySelector<HTMLElement>(`#uptabs [data-tab="${sel.slice(4)}"]`);
      // Runde 45: Reiter liegt in einem anderen Bereich (Dorf/Mine/Plinko) -> auf dessen Knopf zeigen
      if (el?.dataset.other) return document.querySelector<HTMLElement>(`#uparea [data-area="${tabArea(sel.slice(4) as Tab)}"]`);
      return el;
    }
    return moreProxy(document.querySelector<HTMLElement>(sel));
  } catch { return null; }
}

function visible(el: HTMLElement): boolean {
  if (el.closest('[hidden]')) return false;
  const b = el.getBoundingClientRect();
  if (b.width < 2 || b.height < 2) return false;
  if (b.right < 0 || b.bottom < 0 || b.left > innerWidth || b.top > innerHeight) return false;
  // in einer Scroll-Liste versteckt (Upgrade-Leiste eingeklappt o. Ä.)?
  const side = el.closest<HTMLElement>('#side');
  if (side && document.body.classList.contains('collapsed')) return false;
  return true;
}

const START_IDS = ['start_kruemel', 'start_feld', 'start_drop', 'start_ziel'];
const startIndex = (id: string) => START_IDS.indexOf(id) + 1;

const KIND_LABEL: Record<TipKind, string> = { start: 'Erste Schritte', neu: 'Freigeschaltet', huerde: 'Hürden' };

/** Nachschlagen: alle bekannten Tipps, nochmal zeigen, an/aus, Tutorial neu starten. */
export function openLexicon(game: Game, guide: TutorialGuide) {
  const s = game.s;
  const list = lexiconTips(s);
  const groups = (['start', 'neu', 'huerde'] as TipKind[]).map(k => {
    const items = list.filter(t => t.kind === k);
    if (!items.length) return '';
    return `<h3>${KIND_LABEL[k]}</h3><div class="lexlist">${items.map(t => `
      <div class="lexrow"><div><b>${esc(t.title.replace(/^Neu: /, ''))}</b><p>${esc(t.text)}</p><small>Wo: ${esc(t.where)}</small></div>
      <button data-show="${t.id}">Zeigen</button></div>`).join('')}</div>`;
  }).join('');
  // Runde 33 (Wunsch der Person): woher kommt was, welcher Block macht was
  const res = RESOURCE_SOURCES.filter(r => r.known(s)).map(r => `
      <div class="lexrow lexsrc"><div><b>${esc(r.name)}</b><p>${esc(r.from)}</p><small>${esc(r.use)}</small></div></div>`).join('');
  const blocks = blockLexicon(s);
  const nSeen = blocks.filter(b => b.seen).length;
  const blk = blocks.map(b => b.seen
    ? `<div class="lexblk" style="--c:${b.color}"><b>${esc(b.name)}</b><p>${esc(b.help)}</p></div>`
    : `<div class="lexblk unk"><b>???</b><p>Noch nicht entdeckt.</p></div>`).join('');
  const p = openModal(`
    <h2>Tipps und Erklärungen</h2>
    <p>Alles, was du schon freigeschaltet hast. „Zeigen“ zeigt mit dem Pfeil, wo es ist.</p>
    <div class="row"><button id="tipsonoff">${tipsOn() ? 'Neue Tipps: an' : 'Neue Tipps: aus'}</button><button id="tipsrestart">Tutorial neu starten</button></div>
    ${groups}
    <h3>Woher kommt was?</h3><div class="lexlist">${res}</div>
    <h3>Blöcke <small>${nSeen} / ${blocks.length} entdeckt</small></h3><p class="lexnote">Klick auf einen Block im Feld sagt auch, was er macht.</p><div class="lexblocks">${blk}</div>`);
  p.querySelector('#tipsonoff')!.addEventListener('click', e => {
    setTipsOn(!tipsOn());
    (e.currentTarget as HTMLElement).textContent = tipsOn() ? 'Neue Tipps: an' : 'Neue Tipps: aus';
  });
  p.querySelector('#tipsrestart')!.addEventListener('click', () => {
    guide.close();
    const tp = s.tips!;
    delete tp.start_done;
    for (const id of START_IDS) delete tp[id];
    setTipsOn(true);
    closeModal();
  });
  p.querySelectorAll<HTMLElement>('[data-show]').forEach(b => b.addEventListener('click', () => {
    const t = TIP_BY_ID[b.dataset.show!];
    closeModal();
    if (t) setTimeout(() => guide.show(t, true), 50);
  }));
}
