// Runde 10: Oberwelt wächst mit dem Fortschritt und wechselt nach jedem Kernbruch das Biom (das Dorf zieht weiter).
// Regeln in data/surface.ts; hier nur Zeichnen und Meldungen. Reine Optik.
import { RELIEF_H, reliefJob } from './fernrelief';
import { sliceValue, type Job } from './slicejob';
import { HUEGEL_H, HUEGEL_PAL, HUEGEL_W, huegelPixel } from './vorhuegel';
import { wrapX } from './weather';
import { drawSprite, hasAnim, hasSheet, registerRecolor, sheets } from '../assets';
import { BIOME_ANIMALS, BIOME_LOOKS, CARAVAN_TIME, animalCount, SURFACE_STAGES, recolorPixel, stageAlpha, surfaceBiome, surfaceLevel, type BiomeLook, type SurfaceBiome } from '../data/surface';
import { GROUND_Y } from './field';
import { BiomeLife } from './biomelife';
import { FX } from './fx';
import type { Game } from './game';
import { glow } from './glow';
import { dayPhase, daylight } from './sky';
import { WELT_ARTEN } from '../data/weltfx';
import { laubRegel, OBEN } from './weltoben';
import { WILD_NAME } from './wildpets';

/** Runde 27: Höhe der fernen Bergkette an Stelle x (rein): weiche Wellen aus zwei Rauschen, 60..150 Pixel. */
export function ridgeHeight(x: number): number {
  const v = (f: number, sd: number) => {
    const u = x / f, i = Math.floor(u), r = u - i, s = r * r * (3 - 2 * r);
    return h1(i + sd) * (1 - s) + h1(i + 1 + sd) * s;
  };
  return 60 + 70 * v(140, 11) + 20 * v(47, 53);
}
const h1 = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Ab welcher Stufe welcher Teil erscheint (Übersicht, die Stufen-Texte stehen in data/surface.ts). */
export const PART_STAGE = { near: 1, lights: 1, backdrop: 2, deco: 2, shooting: 2, skyline: 3, aurora: 4, lanterns: 4, balloon: 5, castle: 6, zeppelin: 7, observatory: 8 };

/** Schatten, tiefer Schatten, Licht, helle Kante (über der Himmelsfarbe der Bergkette) */
const RELIEF_FARBE = [[0, 0, 0, 0], [16, 8, 40, 38], [16, 8, 40, 72], [214, 190, 255, 24], [232, 218, 255, 52]];

export class Surface {
  /** Stufe mit Nachkomma (0..5) und Biom, jedes Bild neu aus dem Spielstand */
  level = 0;
  biome: SurfaceBiome = surfaceBiome({ kern: { count: 0 } } as never);
  /** Testen: ?oberwelt=Stufe oder dev.debug: erzwingt Stufe/Biom (nur Anzeige) */
  force: { level?: number; biome?: number } = {};
  private seenStage = -1;
  private seenBiome = '';
  private seenWelt: string | null = null;
  private decoCount: Record<string, number> | null = null;

  /** Runde 13: Vögel, Schmetterlinge, Glühwürmchen, Steppenroller … je Biom (nur Optik) */
  readonly life: BiomeLife;

  constructor(private g: Game) {
    this.life = new BiomeLife(g);
    // Testen im Browser: ?oberwelt=0..5 (Stufe) und ?biom=0..5 (0 Tal, 1 Herbst, 2 Winter, 3 Wüste, 4 Küste, 5 Kristall)
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    if (q?.has('oberwelt')) this.force.level = Number(q.get('oberwelt'));
    if (q?.has('biom')) this.force.biome = Number(q.get('biom'));
    if (q?.has('karawane')) this.caravanT = 0;
  }

  update(dt = 0) {
    const s = this.g.s;
    if (this.caravanT >= 0) {
      const T0 = this.caravanT;
      this.caravanT += dt;
      if (T0 < this.caravanArrive() && this.caravanT >= this.caravanArrive()) this.caravanArrived();
      if (this.caravanT > CARAVAN_TIME) this.caravanT = -1;
    }
    this.level = this.force.level ?? surfaceLevel(s);
    const was = this.biome.id;
    this.biome = this.force.biome !== undefined ? surfaceBiomeAt(this.force.biome) : surfaceBiome(s);
    // Runde 35: Haus-Stile hängen am Biom (kuratierte Auswahl) -> Dorf neu legen, wenn es wechselt
    if (was !== this.biome.id && !this.g.headless) this.g.village?.layout?.();
    const st = Math.min(SURFACE_STAGES.length - 1, Math.floor(this.level + 1e-9));
    if (this.g.headless) { this.seenStage = st; this.seenBiome = this.biome.id; return; }
    // Runde 49: neue Welt nach einem Weltenbruch: die Karawane kommt in einer ganz anderen Gegend an
    this.g.weltOben.prepare();
    const wid = this.g.weltOben.id, neu = this.seenWelt !== null && wid !== '' && wid !== this.seenWelt;
    this.seenWelt = wid;
    if (neu && wid) {
      const A = WELT_ARTEN.find(a => a.id === wid)!;
      this.startCaravan();
      this.g.rewards?.toast({ text: `Eine neue Welt: ${A.name}`, sub: OBEN[wid].text, color: A.color, life: 8 });
    } else if (this.seenBiome && this.biome.id !== this.seenBiome) {
      this.startCaravan();
      this.g.rewards?.toast({ text: `Das Dorf zieht weiter: ${this.biome.name}`, sub: this.biome.text, color: '#ffd36a', life: 7 });
    } else if (this.seenStage >= 0 && st > this.seenStage) {
      const S = SURFACE_STAGES[st];
      this.g.rewards?.toast({ text: `Die Oberwelt wächst: ${S.name}`, sub: S.text, color: '#b8a8ff', life: 6, quiet: this.g.calmStart() });
    }
    this.seenStage = st;
    this.seenBiome = this.biome.id;
  }

  /** Farbtausch-Schlüssel für Bäume/Dächer im Dorf im aktuellen Biom (undefined = Original, z. B. im Tal). */
  pal(part: keyof BiomeLook): string | undefined {
    const id = this.biome.id, w = this.g.weltOben.id, laub = w ? laubRegel(w, part) : null; // Runde 49: Laub der Welt
    const rules = laub ?? BIOME_LOOKS[id]?.[part];
    if (!rules?.length) return undefined;
    const key = laub ? `welt_${w}_${part}` : `biome_${id}_${part}`;
    if (!this.pals.has(key)) { this.pals.add(key); registerRecolor(key, (r, g, b) => recolorPixel(rules, r, g, b)); }
    return key;
  }
  private pals = new Set<string>();

  // ---------------- Umzugs-Karawane (nach dem Kernbruch, nur Optik) ----------------
  /** Sekunden seit Start der Karawane (−1 = keine unterwegs) */
  caravanT = -1;
  /** Karawane starten (Test: window.game.surface.startCaravan()) */
  startCaravan() { if (!this.g.headless) this.caravanT = 0; }

  /** Vor den Gebäuden: Karawane zieht von links ins Dorf, hält an, die Leute packen aus und verteilen sich. Boden = 0. */
  /** Weg der Karawane: Start weit links außerhalb, Halt links vom Schacht im Dorf. */
  private caravanPath() {
    const g = this.g, cx = (g.field.shaftX0 + g.field.shaftX1) / 2, half = Math.max(120, g.villageHalf);
    return { stop: cx - half * 0.45, start: cx - half - 340, speed: 22 };
  }
  private caravanArrive() { const p = this.caravanPath(); return (p.stop - p.start) / p.speed; }
  private caravanArrived() {
    const g = this.g;
    if (g.headless) return;
    g.rewards?.toast({ text: 'Die Karawane ist angekommen', sub: `Willkommen im ${this.biome.name}!`, color: '#ffd36a', life: 4 });
    const { stop } = this.caravanPath();
    for (let i = 0; i < 6; i++) g.sparkle(stop - i * 30, GROUND_Y - 10, 6);
  }

  renderFront(ctx: CanvasRenderingContext2D, x0 = -Infinity, x1 = Infinity) {
    if (Number.isFinite(x0)) this.life.renderFront(ctx, x0, x1);
    if (this.caravanT < 0) return;
    const T = this.caravanT, g = this.g, t = g.time;
    const { start, speed } = this.caravanPath();
    const arrive = this.caravanArrive();
    const head = start + Math.min(T, arrive) * speed;
    const moving = T < arrive;
    const fade = Math.min(1, (CARAVAN_TIME - T) / 3);
    // Reihenfolge von vorne nach hinten: Fahnenträger, Fohlen + Planwagen, Leute, Handkarren, Krümel
    const walk = (dx: number) => head - dx;
    const bob = (i: number) => moving ? Math.round(Math.abs(Math.sin(t * 8 + i)) * 1) : 0;
    ctx.globalAlpha = fade;
    // Fahnenträger mit Biom-Fahne
    const fx = walk(0);
    if (hasSheet('villager')) drawSprite(ctx, 'villager', moving ? 'walk' : 'idle', t, fx, -6 - bob(0), { alpha: fade });
    ctx.fillStyle = '#d8c8e8'; ctx.fillRect(Math.round(fx + 3), -24 - bob(0), 1, 16);
    const wave = Math.round(Math.sin(t * 6) * 1);
    ctx.fillStyle = this.biome.grass[2]; ctx.fillRect(Math.round(fx + 4), -24 - bob(0) + wave, 6, 2);
    ctx.fillStyle = this.biome.grass[1]; ctx.fillRect(Math.round(fx + 4), -22 - bob(0) + wave, 5, 2);
    // Fohlen zieht den Planwagen
    const hx = walk(22);
    if (hasSheet('animal') && hasAnim('animal', 'fohlen_walk')) drawSprite(ctx, 'animal', moving ? 'fohlen_walk' : 'fohlen_idle', t, hx, -9, { alpha: fade });
    if (hasSheet('caravan')) drawSprite(ctx, 'caravan', 'wagon', moving ? t : 0, walk(50), -12, { alpha: fade });
    // Leute neben dem Wagen
    const people = ['walk_b', 'walk_c', 'walk'];
    for (let i = 0; i < people.length; i++) {
      const px = walk(82 + i * 16);
      const anim = moving ? people[i] : people[i].replace('walk', 'idle');
      if (hasSheet('villager')) drawSprite(ctx, 'villager', anim, t + i, px, -6 - bob(i + 1), { alpha: fade });
    }
    if (hasSheet('caravan')) drawSprite(ctx, 'caravan', 'cart', moving ? t : 0, walk(140), -12, { alpha: fade });
    // ein paar Krümel hüpfen hinterher
    for (let i = 0; i < 3; i++) {
      const kx = walk(166 + i * 14);
      if (hasSheet('krumel')) drawSprite(ctx, 'krumel', moving ? 'walk' : 'cheer', t + i * 0.3, kx, -8 - (moving ? 0 : Math.round(Math.abs(Math.sin(t * 5 + i)) * 2)), { alpha: fade });
    }
    ctx.globalAlpha = 1;
    // Staubwölkchen hinter den Rädern
    if (moving && FX.level !== 'low') {
      ctx.fillStyle = 'rgba(200,180,160,0.35)';
      for (let i = 0; i < 6; i++) {
        const u = (t * 1.5 + i / 6) % 1, bx = walk(i < 3 ? 62 : 146) - u * 14 - (i % 3) * 3;
        ctx.globalAlpha = fade * (1 - u);
        ctx.fillRect(Math.round(bx), Math.round(-2 - u * 5), 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  /** Berge, ferne Siedlung, Wald und Dorf-Hintergrund. ctx ist schon um GROUND_Y verschoben (Boden = 0). */
  renderBack(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const g = this.g, t = g.time, L = this.level, b = this.biome;
    const sheet = hasSheet(b.sheet) ? b.sheet : 'mountains';
    const tile = (name: string, anim: string, par: number, lift: number, alpha: number, tint?: string) => {
      if (alpha <= 0.01 || !hasSheet(name) || !hasAnim(name, anim)) return;
      const sh = sheets[name], off = g.camX * par;
      ctx.globalAlpha = alpha;
      for (let x = Math.floor((x0 - off) / sh.frameW) * sh.frameW; x < x1 - off + sh.frameW; x += sh.frameW)
        drawSprite(ctx, name, anim, t, x + off + sh.frameW / 2, -sh.frameH / 2 - lift, tint ? { tint } : undefined);
      ctx.globalAlpha = 1;
    };
    this.renderAurora(ctx, x0, x1);
    // Runde 27: ganz hinten eine ferne Bergkette als Silhouette in Himmelsfarbe (Tiefe am Horizont)
    this.renderRidge(ctx, x0, x1);
    this.g.weltOben.renderFar(ctx, x0, x1, this.night()); // Runde 49: Wahrzeichen der Welt
    // Runde 49: am Anfang sind die Berge blasser; erst eine deckende Fassung in Himmelsfarbe, sonst scheint der Mond durch
    if (L < 1) tile(sheet, 'far', 0.88, 14, 1, this.ridgeTint);
    // weite Berge sind immer da, am Anfang etwas blasser
    const farA = 0.75 + 0.25 * Math.min(1, L);
    tile(sheet, 'far', 0.88, 14, farA);
    // Runde 27: Luft-Perspektive: nachts werden die fernen Berge zu dunklen Silhouetten, am Tag liegt leichter Dunst darauf
    const nt = this.night(), day = 1 - nt;
    tile(sheet, 'far', 0.88, 14, farA * 0.55 * nt, '#1c1234');
    tile(sheet, 'far', 0.88, 14, farA * 0.16 * day, '#b8a8dc');
    const wt = this.g.weltOben.look?.cloud; // Runde 49: Hauch der Welt auf den Bergen
    if (wt) tile(sheet, 'far', 0.88, 14, farA * (0.1 + 0.14 * day), wt);
    const hz = this.g.weather.haze; // Runde 49: Wetter-Schleier liegt auch auf den Bergen
    if (hz) tile(sheet, 'far', 0.88, 14, farA * hz.a * 0.8, `rgb(${hz.rgb.join(',')})`);
    if (b.id === 'kueste') this.renderSea(ctx, x0, x1);
    // ferne Siedlung: im Tal ab Stufe 3, nach einem Umzug schon ab Stufe 2 (dort ersetzt sie den alten Dorf-Hintergrund)
    const tal = b.id === 'tal';
    const skyA = stageAlpha(L, tal ? PART_STAGE.skyline : PART_STAGE.backdrop);
    if (!tal) tile('skyline', 'mid_' + b.id, 0.82, 28, skyA);
    // Runde 10: Burg (Stufe 6) und Sternwarte (Stufe 8) stehen fern auf den Hügeln, zwischen Bergen und Wald
    this.renderVorhuegel(ctx, x0, x1);
    this.renderLandmark(ctx, 'castle', PART_STAGE.castle, 300, 0.8, 18);
    this.renderLandmark(ctx, 'observatory', PART_STAGE.observatory, -320, 0.8, 16);
    tile(sheet, 'near', 0.75, 0, stageAlpha(L, PART_STAGE.near));
    tile(sheet, 'near', 0.75, 0, stageAlpha(L, PART_STAGE.near) * 0.38 * nt, '#1c1234');
    if (wt) tile(sheet, 'near', 0.75, 0, stageAlpha(L, PART_STAGE.near) * (0.05 + 0.09 * day), wt);
    // alter Dorf-Hintergrund (Hügel mit Häuschen) gehört zum lila Tal
    if (b.id === 'tal' && hasSheet('village')) {
      const sh = sheets.village, a = stageAlpha(L, PART_STAGE.backdrop) * 0.9;
      if (a > 0.01) {
        ctx.globalAlpha = a;
        for (let x = Math.floor(x0 / sh.frameW) * sh.frameW; x < x1 + sh.frameW; x += sh.frameW)
          drawSprite(ctx, 'village', 'day', t, x + sh.frameW / 2, -sh.frameH / 2);
        ctx.globalAlpha = 1;
      }
    }
    // im Tal steht die ferne Siedlung auf den Hügeln des alten Dorf-Hintergrunds
    if (tal) tile('skyline', 'mid_tal', 0.82, 22, skyA);
    this.renderDrift(ctx, x0, x1);
    this.life.renderSky(ctx, x0, x1);
    this.renderLanterns(ctx);
    this.renderBalloon(ctx);
    this.renderZeppelin(ctx);
  }

  /**
   * Runde 27: ferne Bergkette hinter den Bergen, als treppige Pixel-Silhouette in der Farbe des Himmels (etwas dunkler
   * als der Horizont, so wirkt sie weit weg). Ein Pfad, ein Zeichen-Aufruf. Boden = 0.
   */
  private ridgePath: Path2D | null = null;
  private ridgeA = 0;
  private ridgeB = 0;
  private ridgeTint = '#1c1234';
  private renderRidge(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const sky = this.g.sky, lo = sky.lo, hi = sky.hi;
    const k = 0.35, dark = 0.72 - 0.08 * this.night();
    const c = [0, 1, 2].map(i => Math.round((lo[i] + (hi[i] - lo[i]) * k) * (dark * 0.9 + 0.1)));
    // Runde 49: derselbe Wetter-Schleier wie auf dem Himmel, sonst leuchten die Berge vor dem trüben Himmel heraus
    const hz = this.g.weather.haze;
    if (hz) for (let i = 0; i < 3; i++) c[i] = Math.round(c[i] + (hz.rgb[i] * 0.8 - c[i]) * hz.a);
    const off = this.g.camX * 0.94, step = 3;
    // Leistung (Runde 27): Pfad in eigenen Koordinaten (ohne Parallaxe) zwischenspeichern, nur bei neuem Bereich neu bauen
    const CH = 384, a = Math.floor((x0 - off) / CH), b = Math.ceil((x1 - off) / CH);
    if (!this.ridgePath || this.ridgeA !== a || this.ridgeB !== b) {
      const path = new Path2D();
      const sx0 = a * CH, end = b * CH + step;
      path.moveTo(sx0, 2);
      for (let x = sx0; x <= end; x += step) {
        const hgt = Math.round(ridgeHeight(x) / 2) * 2;
        path.lineTo(x, -hgt);
        path.lineTo(x + step, -hgt);
      }
      path.lineTo(end + step, 2);
      path.closePath();
      this.ridgePath = path; this.ridgeA = a; this.ridgeB = b;
    }
    const path = this.ridgePath;
    ctx.save();
    ctx.translate(off, 0);
    ctx.fillStyle = `rgb(${c.join(',')})`;
    this.ridgeTint = `rgb(${c.map(q => Math.round(q / 24) * 24).join(',')})`; // grobe Stufen: jede Farbe legt ein gefärbtes Bild an
    // Runde 49: deckend, sonst schimmern Mond, Sonne und Sterne durch den Berg
    ctx.fill(path);
    // Politur 25.12.: vorher eine glatte Fläche. Ein Bild je Abschnitt, entsteht in Häppchen und blendet weich ein.
    ctx.globalAlpha *= (hz ? 1 - 0.7 * hz.a : 1) * (1 - 0.35 * this.night());
    const deck = ctx.globalAlpha; let dran = false;
    ctx.imageSmoothingEnabled = false;
    for (let q = a; q < b; q++) {
      let c2 = this.relief.get(q);
      if (!c2) {
        if (this.relief.size > 14) for (const k2 of this.relief.keys()) if (k2 < a - 2 || k2 > b + 2) this.relief.delete(k2);
        // ein Abschnitt nach dem anderen; wer weggeschaut hat, braucht den angefangenen nicht mehr
        if (this.reliefNeu && (this.reliefNeu.q < a || this.reliefNeu.q >= b)) this.reliefNeu = null;
        this.reliefNeu ??= { q, job: reliefJob(q * CH, CH, x => Math.round(ridgeHeight(Math.floor(x / step) * step) / 2) * 2) };
        if (this.reliefNeu.q !== q || dran) continue;
        dran = true;
        const px = sliceValue(this.reliefNeu.job);
        if (!px) continue;
        this.reliefNeu = null;
        c2 = document.createElement('canvas'); c2.width = CH; c2.height = RELIEF_H;
        const z = c2.getContext('2d')!, im = z.createImageData(CH, RELIEF_H);
        px.forEach((v, i) => { if (v) im.data.set(RELIEF_FARBE[v], i * 4); });
        z.putImageData(im, 0, 0);
        this.relief.set(q, c2); this.reliefAb.set(q, performance.now());
      }
      const auf = (performance.now() - this.reliefAb.get(q)!) / 700;
      ctx.globalAlpha = auf < 1 ? deck * auf : deck;
      ctx.drawImage(c2, q * CH, -RELIEF_H);
    }
    ctx.restore();
  }
  private relief = new Map<number, HTMLCanvasElement>();
  private reliefAb = new Map<number, number>();
  private reliefNeu: { q: number; job: Job<Uint8Array> } | null = null;

  /** Waldhügel vor den Bergen, solange die eigenen Hügel des Bioms noch fehlen (vorhuegel.ts). */
  private huegel: HTMLCanvasElement | null = null;
  private renderVorhuegel(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    if (stageAlpha(this.level, PART_STAGE.near) >= 1) return;
    if (!this.huegel) {
      const c = this.huegel = document.createElement('canvas'); c.width = HUEGEL_W; c.height = HUEGEL_H;
      const k = c.getContext('2d')!;
      huegelPixel().forEach((v, i) => { if (v) { k.fillStyle = HUEGEL_PAL[v]; k.fillRect(i % HUEGEL_W, Math.floor(i / HUEGEL_W), 1, 1); } });
    }
    const off = this.g.camX * 0.75;
    for (let x = Math.floor((x0 - off) / HUEGEL_W) * HUEGEL_W; x < x1 - off; x += HUEGEL_W) ctx.drawImage(this.huegel, Math.round((x + off) * 4) / 4, -HUEGEL_H);
  }

  /** Ein fernes Bauwerk (Sheet surface_late): sitzt bei Kamera über dem Dorf `dx` neben dem Schacht, wandert mit Parallaxe. */
  private renderLandmark(ctx: CanvasRenderingContext2D, anim: string, stage: number, dx: number, par: number, lift: number) {
    const a = stageAlpha(this.level, stage);
    if (a <= 0.01 || !hasSheet('surface_late') || !hasAnim('surface_late', anim)) return;
    const g = this.g, f = g.field, cx = (f.shaftX0 + f.shaftX1) / 2, sh = sheets.surface_late;
    const x = cx + dx + (g.camX - cx) * par;
    drawSprite(ctx, 'surface_late', anim, g.time, Math.round(x), -sh.frameH / 2 - lift, { alpha: a * 0.95 });
    // nachts leuchten die Fenster ein wenig ins Land
    const n = this.night();
    if (n > 0.2) glow(ctx, x, -sh.frameH / 2 - lift + 8, 26, '255,190,110', 0.18 * a * n);
  }

  /** Zeppelin (Stufe 7): zieht langsam in Gegenrichtung zum Ballon, hoch über dem Dorf. */
  private renderZeppelin(ctx: CanvasRenderingContext2D) {
    const g = this.g, t = g.time, f = g.field, cx = (f.shaftX0 + f.shaftX1) / 2, span = 1800, gone = (t * 7 + 600) % span;
    const a = stageAlpha(this.level, PART_STAGE.zeppelin) * inDistance(gone, span);
    if (a <= 0.05 || !hasSheet('sky_zeppelin')) return;
    const x = cx + span / 2 - gone, y = -235 + Math.sin(t * 0.17) * 8;
    drawSprite(ctx, 'sky_zeppelin', 'zeppelin', t, Math.round(x), Math.round(y), { alpha: a, flip: true });
    glow(ctx, x, y + 11, 10, '255,200,120', 0.3 * a * (0.3 + 0.7 * this.night()));
  }

  /** Runde 10: Tiere je Biom streifen links und rechts vom Dorf umher (ab Stufe 1, eins mehr je Stufe). Boden = 0. */
  renderAnimals(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const names = BIOME_ANIMALS[this.biome.id];
    const n = animalCount(this.level);
    if (!names || !n || !hasSheet('surface_animal')) return;
    const g = this.g, t = g.time, f = g.field, cx = (f.shaftX0 + f.shaftX1) / 2, half = Math.max(100, g.villageHalf);
    const fh = sheets.surface_animal.frameH;
    for (let i = 0; i < n; i++) {
      const name = names[(i + (i >> 1)) % names.length];
      const slow = name === 'glimmerschnecke' || name === 'eidechse';
      const side = i % 2 ? -1 : 1;
      const home = cx + side * (half + 50 + h1(i * 3 + 1) * 260);
      const range = (slow ? 18 : 40) + h1(i * 5 + 2) * 50;
      const per = (slow ? 50 : 22) + h1(i * 7 + 3) * 20;
      const u = ((t / per + h1(i + 9)) % 1 + 1) % 1;
      // Weg: rechts laufen, stehen, links laufen, stehen
      let pos: number, walking: boolean, left: boolean;
      if (u < 0.35) { pos = u / 0.35; walking = true; left = false; }
      else if (u < 0.5) { pos = 1; walking = false; left = false; }
      else if (u < 0.85) { pos = 1 - (u - 0.5) / 0.35; walking = true; left = true; }
      else { pos = 0; walking = false; left = true; }
      const x = home + (pos - 0.5) * range;
      if (x < x0 - 30 || x > x1 + 30) continue;
      const a = Math.min(1, this.level - i);
      // stehend: mal grasen, mal ein kleiner Hopser (nur Optik)
      const rest = walking ? 'walk' : h1(i * 13 + Math.floor(t / 4)) < 0.45 ? 'graze' : h1(i * 17 + Math.floor(t / 4)) < 0.25 && t % 4 < 1 ? 'hop' : 'idle';
      // Runde 19: anklickbar zum Streicheln; gestreichelt hüpft es vor Freude
      const key = `wild:${this.biome.id}:${i}`, pets = g.pets, joy = pets.happy(key);
      const an0 = joy ? 'hop' : rest;
      const an = hasAnim('surface_animal', `${name}_${an0}`) ? `${name}_${an0}` : `${name}_${walking ? 'walk' : 'idle'}`;
      drawSprite(ctx, 'surface_animal', an, t + i * 0.37, Math.round(x + pets.wiggle(key)), -fh / 2 - pets.lift(key), { flip: left, alpha: a });
      if (a > 0.5) pets.add({ key, x, y: GROUND_Y, w: Math.min(20, sheets.surface_animal.frameW - 4), h: Math.min(16, fh - 2), name: WILD_NAME[name] ?? 'Tier' });
      if (name === 'glimmerschnecke' && this.night() > 0.3) glow(ctx, x, -8, 8, '78,224,208', 0.25 * this.night());
    }
  }

  /** Bodendeko je Biom (Blumen, Kürbisse, Kakteen, Muscheln, Kristalle): dichter mit jeder Stufe. Boden = 0. */
  renderGround(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const a = stageAlpha(this.level, PART_STAGE.deco);
    if (a <= 0.01 || !hasSheet('surface_deco')) return;
    const n = this.decoN(this.biome.id);
    if (!n) return;
    const f = this.g.field, S0 = f.shaftX0 - 10, S1 = f.shaftX1 + 10;
    const dens = (0.16 + 0.06 * Math.max(0, this.level - 2)) * a;
    // Runde 13: im Kristalltal glimmen die Bodenkristalle nachts sanft (langsames Auf und Ab, kein Blinken)
    const shine = this.biome.id === 'kristall' ? 0.4 + 0.6 * this.night() : 0;
    for (let x = Math.floor(x0 / 10) * 10; x < x1; x += 10) {
      const r = h1(x * 0.37 + 5);
      if (r > dens || (x > S0 && x < S1)) continue;
      const k = 1 + Math.floor(h1(x * 1.3 + 17) * n);
      const dx = x + Math.floor(h1(x) * 6);
      drawSprite(ctx, 'surface_deco', `${this.biome.id}_${k}`, 0, dx, -8, { flip: h1(x + 3) < 0.5 });
      if (shine && k % 2) glow(ctx, dx, -6, 9, k % 4 === 1 ? '78,224,208' : '190,140,255', shine * a * (0.18 + 0.08 * Math.sin(this.g.time * 0.8 + x)));
    }
  }

  private decoN(id: string): number {
    if (!this.decoCount) {
      this.decoCount = {};
      for (const k of Object.keys(sheets.surface_deco?.animations ?? {})) {
        const bid = k.replace(/_\d+$/, '');
        this.decoCount[bid] = (this.decoCount[bid] ?? 0) + 1;
      }
    }
    return this.decoCount[id] ?? 0;
  }

  private night() { return 1 - daylight(dayPhase(this.g.time)); }

  /** Polarlicht (ab Stufe 4, nachts): weiche, wehende Bänder in Pixel-Streifen. */
  private auroraCv: HTMLCanvasElement | null = null;
  private auroraImg: ImageData | null = null;
  private auroraKey = '';
  private renderAurora(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const a = stageAlpha(this.level, PART_STAGE.aurora) * this.night();
    if (a <= 0.02 || FX.level === 'low') return;
    // Runde 14 (Leistung): nur den sichtbaren Teil zeichnen (Bänder liegen etwa 200-300 px über dem Boden)
    const v = this.g.view;
    if (v.y1 < GROUND_Y - 300 || v.y0 > GROUND_Y - 90) return;
    x0 = Math.max(x0, v.x0 - 3); x1 = Math.min(x1, v.x1 + 3);
    const par = this.g.camX * 0.9;
    const cols = this.g.weltOben.look?.aurora ?? (this.biome.id === 'kristall' ? ['120,240,230', '190,140,255'] : this.biome.id === 'wueste' ? ['255,150,190', '160,120,255'] : ['110,240,170', '150,120,255']);
    // Runde 49: weiche Vorhänge als kleines Bild (vorher Streifen mit harten Kanten: geschwungene Linien quer über den
    // Himmel). Das Bild hängt nicht an der Kamera und wird nur alle AURORA_DT Sekunden neu gerechnet, es bewegt sich ja kaum.
    const n = Math.ceil((x1 - x0) / AURORA_W / 32) * 32 + 32, c0 = Math.floor((x0 - par) / AURORA_W / 32) * 32, rows = Math.ceil(AURORA_H / AURORA_PX);
    const tick = Math.floor(this.g.time / AURORA_DT), key = `${n}|${c0}|${tick}|${cols}`;
    const cv = this.auroraCv ??= document.createElement('canvas');
    if (this.auroraKey !== key) {
      this.auroraKey = key;
      const c = cv.getContext('2d')!;
      if (cv.width !== n || cv.height !== rows || !this.auroraImg) { cv.width = n; cv.height = rows; this.auroraImg = c.createImageData(n, rows); }
      const d = this.auroraImg.data, t = tick * AURORA_DT, col = cols.map(q => q.split(',').map(Number));
      d.fill(0);
      for (let band = 0; band < 2; band++) for (let q = 0; q < n; q++) {
        const [y, h, k] = auroraAt((c0 + q) * AURORA_W, band, t), r0 = Math.max(0, Math.floor((y - AURORA_Y) / AURORA_PX)), r1 = Math.min(rows - 1, Math.ceil((y + h - AURORA_Y) / AURORA_PX));
        for (let r = r0; r <= r1; r++) {
          const al = auroraFall(((r + 0.5) * AURORA_PX + AURORA_Y - y) / h) * (0.3 + 0.7 * k) * 0.13;
          if (al <= 0) continue;
          const o = (r * n + q) * 4, C = col[band];
          if (!d[o + 3]) { d[o] = C[0]; d[o + 1] = C[1]; d[o + 2] = C[2]; d[o + 3] = al * 255; continue; }
          const was = d[o + 3] / 255, sum = Math.min(1, was + al);
          d[o] = (d[o] * was + C[0] * al) / sum; d[o + 1] = (d[o + 1] * was + C[1] * al) / sum; d[o + 2] = (d[o + 2] * was + C[2] * al) / sum;
          d[o + 3] = sum * 255;
        }
      }
      c.putImageData(this.auroraImg, 0, 0);
    }
    const op = ctx.globalCompositeOperation, sm = ctx.imageSmoothingEnabled, z = this.g.zoom;
    ctx.globalCompositeOperation = 'lighter'; // Licht addiert sich, dunkelt den Himmel nie ab
    ctx.imageSmoothingEnabled = true; ctx.globalAlpha = a;
    ctx.drawImage(cv, Math.round((c0 * AURORA_W + par) * z) / z, AURORA_Y, n * AURORA_W, rows * AURORA_PX);
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = sm;
    ctx.globalCompositeOperation = op;
  }

  /** Küste: Glitzern auf dem Meer (liegt in der fernen Berg-Ebene). */
  private renderSea(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const t = this.g.time, off = this.g.camX * 0.88, gap = 30;
    for (let x = Math.floor((x0 - off) / gap) * gap; x < x1 - off; x += gap) {
      const j = x / gap, tw = Math.sin(t * (1 + h1(j) * 2) + j * 4);
      if (tw < 0.4) continue;
      ctx.fillStyle = `rgba(190,210,255,${(0.25 + 0.6 * (tw - 0.4)).toFixed(2)})`;
      ctx.fillRect(Math.round(x + off + h1(j + 5) * gap), Math.round(-26 - h1(j + 9) * 30), 2 + (j % 3), 1);
    }
  }

  /** Herbst: ein paar fallende Blätter vor dem Wald. Winter: feiner Pulverschnee. Kristall: schwebende Funken. */
  private renderDrift(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const id = this.biome.id;
    if (FX.level === 'low' || (id !== 'herbst' && id !== 'winter' && id !== 'kristall')) return;
    const t = this.g.time, n = Math.round((FX.level === 'high' ? 26 : 16) * (0.4 + 0.6 * Math.min(1, this.level / 3)));
    const w = x1 - x0 + 80;
    for (let i = 0; i < n; i++) {
      const sp = id === 'kristall' ? -6 - h1(i) * 6 : 8 + h1(i) * 10;
      const life = 260 / Math.abs(sp);
      const u = ((t / life + h1(i + 40)) % 1 + 1) % 1;
      const y = id === 'kristall' ? -10 - u * 220 : -230 + u * 230;
      const x = wrapX(h1(i + 7) * w + Math.sin(t * 0.8 + i) * 14 + t * (id === 'herbst' ? 6 : 2), w, x0 - 40);
      const fade = Math.min(1, u * 5, (1 - u) * 5);
      if (id === 'herbst') {
        ctx.fillStyle = ['#c0702a', '#a04a2a', '#d08a3a'][i % 3];
        ctx.globalAlpha = 0.8 * fade;
        const flip = Math.sin(t * 3 + i) > 0;
        ctx.fillRect(Math.round(x), Math.round(y), flip ? 2 : 1, flip ? 1 : 2);
      } else if (id === 'winter') {
        ctx.fillStyle = '#e8f0ff'; ctx.globalAlpha = 0.55 * fade;
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      } else {
        ctx.fillStyle = i % 2 ? '#7ef0e0' : '#c8a8ff'; ctx.globalAlpha = 0.7 * fade * (0.6 + 0.4 * Math.sin(t * 4 + i));
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Himmelslaternen (ab Stufe 4, nachts): steigen aus dem Dorf auf und verglühen hoch oben. */
  private renderLanterns(ctx: CanvasRenderingContext2D) {
    const a = stageAlpha(this.level, PART_STAGE.lanterns) * this.night();
    if (a <= 0.05 || !hasSheet('sky_extra')) return;
    const g = this.g, t = g.time, f = g.field, cx = (f.shaftX0 + f.shaftX1) / 2, half = Math.max(80, g.villageHalf);
    const n = FX.level === 'high' ? 7 : FX.level === 'low' ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const per = 34 + h1(i + 1) * 20, u = ((t / per + h1(i + 11)) % 1 + 1) % 1;
      if (u > 0.85) continue; // kurze Pause zwischen zwei Laternen
      const k = u / 0.85;
      const x = cx + (h1(i + 21) * 2 - 1) * half + Math.sin(t * 0.4 + i * 2) * 10 + k * 30;
      const y = -30 - k * 300;
      const al = a * Math.min(1, k * 6, (1 - k) * 3);
      drawSprite(ctx, 'sky_extra', 'lantern', t + i, x, y, { alpha: al });
      glow(ctx, x, y, 10, '255,180,90', 0.5 * al);
    }
  }

  /** Heißluftballon (Stufe 5): zieht gemütlich über das Dorf. */
  private renderBalloon(ctx: CanvasRenderingContext2D) {
    const g = this.g, t = g.time, f = g.field, cx = (f.shaftX0 + f.shaftX1) / 2, span = 1400, gone = (t * 5) % span;
    const a = stageAlpha(this.level, PART_STAGE.balloon) * inDistance(gone, span);
    if (a <= 0.05 || !hasSheet('sky_extra')) return;
    const x = cx - span / 2 + gone, y = -170 + Math.sin(t * 0.21) * 12;
    drawSprite(ctx, 'sky_extra', 'balloon', t, x, y, { alpha: a });
    glow(ctx, x, y + 7, 8, '255,190,110', 0.35 * a * (0.4 + 0.6 * this.night()));
  }
}

/** Polarlicht-Bild: Breite/Höhe eines Bildpunkts in Welt-Pixeln, Oberkante und Höhe über dem Boden, Sekunden bis zum nächsten Bild. */
const AURORA_W = 3, AURORA_PX = 3, AURORA_Y = -292, AURORA_H = 210, AURORA_DT = 0.12;
/** Vorhang an der Stelle x (ohne Parallaxe): Oberkante, Länge und Helligkeit 0..1. Rein. */
function auroraAt(x: number, band: number, t: number): [number, number, number] {
  const u = x * 0.004 + band * 2, k = 0.5 + 0.5 * Math.sin(u * 3.1 + t * 0.4 + band);
  const ray = Math.sin(x * 0.09 + band * 4 + t * 0.2) * Math.sin(x * 0.037 - t * 0.13); // feine Strahlen im Vorhang
  return [-258 + band * 34 + Math.sin(u * 2 + t * 0.15) * 22 + Math.sin(u * 5.3 - t * 0.27) * 8, 62 + 36 * k + ray * 10, k * (0.85 + 0.15 * ray)];
}
/** Helligkeit eines Vorhangs von oben (0) bis unten (1): kommt weich, klingt lang aus. Rein. */
export function auroraFall(q: number): number {
  if (q <= 0 || q >= 1) return 0;
  const up = Math.min(1, q / 0.3), dn = 1 - Math.max(0, (q - 0.3) / 0.7);
  return up * up * (3 - 2 * up) * dn * dn;
}

/** Runde 49: Ballon, Zeppelin und Boot blenden an den Enden ihrer Bahn weich ein und aus (rausgezoomt sah man sie springen). Rein. */
export function inDistance(gone: number, span: number): number {
  return Math.max(0, Math.min(1, gone / 90, (span - gone) / 90));
}

function surfaceBiomeAt(i: number): SurfaceBiome {
  return surfaceBiome({ kern: { count: i } } as never);
}

