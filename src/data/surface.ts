// Runde 10: Fortschritt oben sichtbar machen. Reine Regeln (ohne Zeichnen), damit Tests sie prüfen können.
// - Oberwelt-Stufe 0..5: Die Oberwelt startet schlicht und wird mit der Tiefe des Laufs reicher (Berge, Wald,
//   ferne Siedlung, Polarlicht, Himmelslaternen, Ballon). Alles, was es vor Runde 10 gab, ist ab Stufe 2 da.
// - Oberwelt-Biom: Nach jedem Kernbruch zieht das Dorf weiter (Tal → Herbstwald → Schneeberge → Wüste → Küste → Kristalltal).
// Nur Optik: keine Werte im Spiel hängen daran.
import type { GameState } from '../state';

export interface SurfaceStage { at: number; name: string; text: string }
/** Ab welcher Rekordtiefe (Meter in diesem Lauf) welche Stufe kommt. */
export const SURFACE_STAGES: SurfaceStage[] = [
  { at: 0, name: 'Lichtung', text: 'Nur ein Schacht, ein paar Bäume und weite Berge.' },
  { at: 6, name: 'Lager', text: 'Der Wald rückt näher, die Lichterkette brennt.' },
  { at: 20, name: 'Weiler', text: 'Im Tal gehen die ersten fernen Lichter an, Blumen wachsen.' },
  { at: 40, name: 'Dorf', text: 'Am Horizont wächst eine Nachbar-Siedlung.' },
  { at: 80, name: 'Marktflecken', text: 'Nachts tanzt Polarlicht, Himmelslaternen steigen auf.' },
  { at: 120, name: 'Bergstadt', text: 'Ein Heißluftballon kommt zu Besuch.' },
];
/** Wie viele Meter eine neue Stufe zum Einblenden braucht (weicher Übergang statt Sprung). */
export const STAGE_FADE = 4;

export interface SurfaceBiome {
  id: string; name: string; text: string;
  /** Sprite-Sheet der Berge (far/near) */
  sheet: string;
  /** Gras an der Kante: dunkel, hell, Spitzen */
  grass: [string, string, string];
  /** Himmel-Tönung [r,g,b] für oben und Horizont, Stärke 0..1 */
  tint: { hi: number[]; lo: number[]; k: number };
}

export const SURFACE_BIOMES: SurfaceBiome[] = [
  { id: 'tal', name: 'Lila Tal', text: 'Hier fing alles an.', sheet: 'mountains', grass: ['#2f6e4f', '#3f8a5c', '#6fc98a'], tint: { hi: [0, 0, 0], lo: [0, 0, 0], k: 0 } },
  { id: 'herbst', name: 'Herbstwald', text: 'Das Dorf zieht in einen bunten Herbstwald.', sheet: 'mountains_herbst', grass: ['#6a4a26', '#8a5a2a', '#d08a3a'], tint: { hi: [70, 30, 60], lo: [190, 100, 90], k: 0.35 } },
  { id: 'winter', name: 'Schneeberge', text: 'Das Dorf zieht hinauf in die Schneeberge.', sheet: 'mountains_winter', grass: ['#7f8cbc', '#b8c4e8', '#f6f8ff'], tint: { hi: [26, 30, 70], lo: [110, 130, 190], k: 0.4 } },
  { id: 'wueste', name: 'Rote Wüste', text: 'Das Dorf zieht zu den Tafelbergen der Wüste.', sheet: 'mountains_wueste', grass: ['#8a5a3a', '#a8804a', '#d0a060'], tint: { hi: [70, 26, 50], lo: [230, 130, 100], k: 0.4 } },
  { id: 'kueste', name: 'Sternenküste', text: 'Das Dorf zieht ans Meer, ein Leuchtturm wacht.', sheet: 'mountains_kueste', grass: ['#2e4a40', '#4a6a50', '#8ac8a0'], tint: { hi: [20, 34, 70], lo: [90, 140, 180], k: 0.35 } },
  { id: 'kristall', name: 'Kristalltal', text: 'Das Dorf zieht in ein Tal voller leuchtender Kristalle.', sheet: 'mountains_kristall', grass: ['#3a2e5e', '#5a4a8e', '#4ee0d0'], tint: { hi: [24, 20, 60], lo: [80, 180, 190], k: 0.35 } },
];

/** Biom des aktuellen Laufs: wechselt mit jedem Kernbruch, danach wieder von vorn. */
export function surfaceBiome(s: Pick<GameState, 'kern'>): SurfaceBiome {
  const n = Math.max(0, s.kern.count | 0);
  return SURFACE_BIOMES[n % SURFACE_BIOMES.length];
}

/** Stufe mit Nachkomma (für weiches Einblenden): 2,5 = Stufe 2 voll, Stufe 3 halb da. */
export function surfaceLevel(s: Pick<GameState, 'kern' | 'run'>): number {
  const d = Math.max(0, s.run.maxDepth || 0);
  let lvl = 0;
  for (let i = 1; i < SURFACE_STAGES.length; i++) {
    const t = (d - SURFACE_STAGES[i].at + STAGE_FADE) / STAGE_FADE;
    if (t <= 0) break;
    lvl = i - 1 + Math.min(1, t);
  }
  // Nach einem Umzug ist die Lichtung schon eingerichtet: Wald und Lichterkette gleich da (höchstens Stufe 2 geschenkt).
  return Math.max(lvl, Math.min(2, s.kern.count | 0));
}

/** Ganze Stufe (für Meldungen). */
export function surfaceStage(s: Pick<GameState, 'kern' | 'run'>): number {
  return Math.min(SURFACE_STAGES.length - 1, Math.floor(surfaceLevel(s) + 1e-9));
}

/** Wie weit ein Teil der Stufe `n` schon zu sehen ist (0..1). */
export function stageAlpha(level: number, n: number): number {
  return Math.max(0, Math.min(1, level - n + 1));
}
