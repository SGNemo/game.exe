// Gem-Laden: rein kosmetische Dinge, gekauft mit Gems aus Erfolgen. Bleiben für immer.
// Skins färben Krümel per Code ein (Platzhalter, bis echte Skin-Sprites kommen), Themes setzen die UI-Farben,
// Titel stehen neben dem Spieler-Level.
import type { GameState } from '../state';

export type LookKind = 'skin' | 'theme' | 'title' | 'trail' | 'back' | 'glow';

export interface LookState {
  owned: string[];   // gekaufte Dinge (ids)
  skin: string;      // aktiver Krümel-Skin ('none' = normal)
  skinAll: boolean;  // Skin für alle Krümel-Arten statt nur die normalen
  theme: string;     // aktives UI-Theme
  title: string;     // aktiver Titel ('' = keiner)
  trail: string;     // 0.10.x: Kugel-Schweif ('none' = Erzfarbe)
  back: string;      // 0.10.x: Kartenrücken ('none' = normal)
  glow: string;      // 0.10.x: Krümel-Glanz ('none' = keiner)
  chests: number;    // 0.10.x: geöffnete Gem-Truhen (nur Statistik)
  gifts?: number;    // Runde 49: genommene Erfolgs-Geschenke
}
export const newLook = (): LookState => ({ owned: [], skin: 'none', skinAll: false, theme: 'standard', title: '', trail: 'none', back: 'none', glow: 'none', chests: 0, gifts: 0 });

export interface SkinDef { id: string; name: string; cost: number; desc: string; tint?: string; tints?: string[] }
export interface ThemeDef { id: string; name: string; cost: number; desc: string; vars: Record<string, string>; chest?: boolean }
export interface TitleDef { id: string; name: string; cost: number; color: string; /** Runde 8: nur verdienbar (nicht kaufbar), Text sagt wofür */ earn?: string; /** schimmert im HUD */ shine?: boolean; chest?: boolean }
/** 0.10.x: Kugel-Schweif (Farben wandern durch die Schweif-Teile), Kartenrücken (Farbe), Krümel-Glanz (kleine Funken). chest = nur aus der Gem-Truhe. */
export interface TrailDef { id: string; name: string; cost: number; desc: string; colors: string[]; chest?: boolean }
export interface BackDef { id: string; name: string; cost: number; desc: string; tint: string; tints?: string[]; chest?: boolean }
export interface GlowDef { id: string; name: string; cost: number; desc: string; colors: string[]; rate: number; rise?: boolean; chest?: boolean }

/** Krümel-Skins (Farben per Code; echte Varianten-Sprites kommen in einer Grafik-Runde). */
export const SKINS: SkinDef[] = [
  { id: 'none', name: 'Klassisch', cost: 0, desc: 'Die Krümel, wie sie sind' },
  { id: 'mint', name: 'Minzkrümel', cost: 30, desc: 'Frisch und grün', tint: '#7af0b0' },
  { id: 'rosa', name: 'Zuckerwatte', cost: 30, desc: 'Süß und rosa', tint: '#ff9ad0' },
  { id: 'blau', name: 'Blaubeere', cost: 40, desc: 'Tiefblau wie die Nacht', tint: '#6a8aff' },
  { id: 'schoko', name: 'Schokokrümel', cost: 50, desc: 'Lecker dunkel', tint: '#6a3f24' },
  { id: 'frost', name: 'Eiskrümel', cost: 60, desc: 'Kalt und glitzernd', tint: '#c8f4ff' },
  { id: 'lava', name: 'Glutkrümel', cost: 80, desc: 'Heiß aus der Tiefe', tint: '#ff5a2a' },
  { id: 'schatten', name: 'Schattenkrümel', cost: 100, desc: 'Fast unsichtbar im Dunkeln', tint: '#1a1028' },
  { id: 'gold', name: 'Goldkrümel', cost: 150, desc: 'Pures Gold', tint: '#ffd04d' },
  { id: 'neon', name: 'Neonkrümel', cost: 200, desc: 'Leuchtet wie ein Erz', tint: '#d06bff' },
  { id: 'disco', name: 'Disco', cost: 300, desc: 'Wechselt ständig die Farbe', tints: ['#ff5a7a', '#ffd04d', '#7af07a', '#5ae0ff', '#b56bff'] },
  { id: 'regenbogen', name: 'Regenbogen', cost: 500, desc: 'Jeder Krümel schimmert in allen Farben',
    tints: ['#ff5a5a', '#ff9a4a', '#ffe04a', '#8af05a', '#4ae0a0', '#4ac0ff', '#6a7aff', '#b05aff', '#ff5ad0'] },
];

const T = (bg: string, panel: string, panel2: string, line: string, line2: string, ink: string, neon: string, cyan: string, dim: string): Record<string, string> =>
  ({ '--bg': bg, '--panel': panel, '--panel2': panel2, '--line': line, '--line2': line2, '--ink': ink, '--neon': neon, '--cyan': cyan, '--dim': dim });

/** UI-Themes: überschreiben die Farb-Variablen aus style.css. */
export const THEMES: ThemeDef[] = [
  { id: 'standard', name: 'Lila Höhle', cost: 0, desc: 'Das Original', vars: {} },
  { id: 'nacht', name: 'Mitternacht', cost: 40, desc: 'Kühles Blau', vars: T('#060a18', '#0d1428', '#14203a', '#223a6a', '#3a5aa0', '#e6eeff', '#6a9aff', '#5ae0ff', '#a8bade') },
  { id: 'moos', name: 'Moosgrotte', cost: 40, desc: 'Grün und gemütlich', vars: T('#06120a', '#0d1f14', '#143020', '#24503a', '#3a7a56', '#e6ffee', '#6ae08a', '#a0f0c0', '#a8dcb8') },
  { id: 'glut', name: 'Glutofen', cost: 60, desc: 'Warmes Orange', vars: T('#140806', '#24100a', '#341a10', '#6a2a1a', '#a04428', '#fff0e6', '#ff8a4a', '#ffd04d', '#dcbaa6') },
  { id: 'bonbon', name: 'Bonbon', cost: 60, desc: 'Rosa und verspielt', vars: T('#14060e', '#240d1a', '#341428', '#6a2350', '#a03a7a', '#ffe6f4', '#ff6ad5', '#ffb0e0', '#dca8c8') },
  { id: 'eis', name: 'Eispalast', cost: 80, desc: 'Hell und frostig', vars: T('#0a1018', '#142030', '#1c2c40', '#3a6a8a', '#5a9ac0', '#f0faff', '#9ae8ff', '#ffffff', '#bcd6e2') },
  { id: 'gold', name: 'Schatzkammer', cost: 120, desc: 'Alles glänzt golden', vars: T('#100c04', '#1e1608', '#2c200c', '#6a5018', '#a07a28', '#fff6dc', '#ffd04d', '#ffe9a8', '#dcc89c') },
  { id: 'terminal', name: 'Retro-Terminal', cost: 150, desc: 'Grün auf Schwarz', vars: T('#000000', '#020a02', '#041404', '#0a4a0a', '#1a8a1a', '#7aff7a', '#3aff3a', '#aaffaa', '#5ac85a') },
  { id: 'nordlicht', name: 'Nordlicht', cost: Infinity, desc: 'Grün und lila, nur aus der Truhe', chest: true, vars: T('#040c10', '#081a1e', '#0e2a2e', '#1a5a5a', '#3aa08a', '#e6fff8', '#5affc0', '#c08aff', '#a8d8cc') },
  { id: 'abendrot', name: 'Abendrot', cost: Infinity, desc: 'Warmes Rot und Gold, nur aus der Truhe', chest: true, vars: T('#140608', '#240c12', '#34121a', '#6a1a2a', '#b03a3a', '#fff0e0', '#ff6a5a', '#ffc04d', '#e0b0a8') },
  { id: 'kern', name: 'Kernglühen', cost: 250, desc: 'Pink und lila Neon', vars: T('#0c0414', '#1a0828', '#280c3a', '#6a1a8a', '#b03ad0', '#ffe6ff', '#ff4ae0', '#b06bff', '#d4a8e2') },
];

/** Titel neben dem Spieler-Level. */
export const TITLES: TitleDef[] = [
  { id: 'graeber', name: 'Gräber', cost: 15, color: '#c9a27a' },
  { id: 'kumpel', name: 'Krümel-Kumpel', cost: 25, color: '#ffd166' },
  { id: 'plinkoprofi', name: 'Plinko-Profi', cost: 40, color: '#5ae0ff' },
  { id: 'gluecks', name: 'Glückspilz', cost: 50, color: '#8af07a' },
  { id: 'sammler', name: 'Kartensammler', cost: 60, color: '#c77dff' },
  { id: 'baumeister', name: 'Baumeister', cost: 60, color: '#ffb36a' },
  { id: 'monsterschreck', name: 'Monsterschreck', cost: 80, color: '#ff7a7a' },
  { id: 'tiefseher', name: 'Tiefenseher', cost: 100, color: '#7aa8ff' },
  { id: 'krumelchef', name: 'Krümel-Chef', cost: 150, color: '#ffd04d' },
  { id: 'kernbrecher', name: 'Kernbrecher', cost: 250, color: '#ff6ad5' },
  { id: 'legende', name: 'Lebende Legende', cost: 400, color: '#b8a0ff' },
  // 0.10.x: teure Glanz-Titel für Gem-Sparer (schimmern im HUD)
  { id: 'gembaron', name: 'Gem-Baron', cost: 750, color: '#7ef0ff', shine: true },
  { id: 'kristallkrone', name: 'Kristallkrone', cost: 1200, color: '#e0b0ff', shine: true },
  // nur aus der Gem-Truhe
  { id: 'glueckskind', name: 'Truhen-Glückskind', cost: Infinity, color: '#8af07a', shine: true, chest: true },
];

/** 0.10.x: Kugel-Schweife (nur normale Erz-Kugeln; Spezial-Kugeln behalten ihren Schweif). */
export const TRAILS: TrailDef[] = [
  { id: 'none', name: 'Erzfarbe', cost: 0, desc: 'Wie das Erz in der Kugel', colors: [] },
  { id: 'glut', name: 'Glutschweif', cost: 40, desc: 'Orange wie Funken', colors: ['#ffd04d', '#ff8a3a', '#ff4a2a'] },
  { id: 'minze', name: 'Minzwind', cost: 60, desc: 'Frisch und grün', colors: ['#d0fff0', '#7af0b0', '#3ac08a'] },
  { id: 'eis', name: 'Frosthauch', cost: 80, desc: 'Kalt und hell', colors: ['#ffffff', '#c8f4ff', '#6ac8ff'] },
  { id: 'zucker', name: 'Zuckerwatte', cost: 120, desc: 'Rosa und weich', colors: ['#fff0fa', '#ff9ad0', '#d06bff'] },
  { id: 'gift', name: 'Giftnebel', cost: 160, desc: 'Leuchtet grünlich', colors: ['#e0ff5a', '#8aff3a', '#3a8a2a'] },
  { id: 'nacht', name: 'Nachtschweif', cost: 220, desc: 'Lila mit Sternen', colors: ['#ffffff', '#6a7aff', '#3a2a8a', '#ffffff', '#b56bff'] },
  { id: 'gold', name: 'Goldstaub', cost: 300, desc: 'Glänzt wie ein Schatz', colors: ['#fff6c0', '#ffd04d', '#e0a030', '#ffffff'] },
  { id: 'regenbogen', name: 'Regenbogen', cost: 450, desc: 'Alle Farben auf einmal', colors: ['#ff5a5a', '#ff9a4a', '#ffe04a', '#8af05a', '#4ac0ff', '#b05aff'] },
  { id: 'komet', name: 'Kometenschweif', cost: Infinity, desc: 'Weiß glühend, nur aus der Truhe', colors: ['#ffffff', '#fff2b0', '#ffb36a', '#ff6a3a'], chest: true },
  { id: 'herz', name: 'Herzklopfen', cost: Infinity, desc: 'Rot und rosa, nur aus der Truhe', colors: ['#ff4a7a', '#ff9ad0', '#ffffff', '#ff4a7a'], chest: true },
];

/** 0.10.x: Kartenrücken beim Pack-Öffnen. */
export const BACKS: BackDef[] = [
  { id: 'none', name: 'Klassisch', cost: 0, desc: 'Der normale Rücken', tint: '' },
  { id: 'moos', name: 'Moosrücken', cost: 30, desc: 'Grün wie die Grotte', tint: '#3ac08a' },
  { id: 'glut', name: 'Glutrücken', cost: 50, desc: 'Heißes Orange', tint: '#ff6a2a' },
  { id: 'nacht', name: 'Nachtrücken', cost: 70, desc: 'Tiefes Blau', tint: '#3a5aff' },
  { id: 'bonbon', name: 'Bonbonrücken', cost: 100, desc: 'Süßes Rosa', tint: '#ff6ad5' },
  { id: 'schatten', name: 'Schattenrücken', cost: 150, desc: 'Fast schwarz', tint: '#140a20' },
  { id: 'gold', name: 'Goldrücken', cost: 250, desc: 'Jede Karte ein Schatz', tint: '#ffd04d' },
  { id: 'sternennacht', name: 'Sternennacht', cost: Infinity, desc: 'Nur aus der Truhe', tint: '#8a6aff', tints: ['#8a6aff', '#5ae0ff', '#ff6ad5'], chest: true },
];

/** 0.10.x: Krümel-Glanz: kleine Funken um die Krümel (nur Optik). rate = Funken je Krümel und Sekunde. */
export const GLOWS: GlowDef[] = [
  { id: 'none', name: 'Kein Glanz', cost: 0, desc: 'Ganz normal', colors: [], rate: 0 },
  { id: 'funkeln', name: 'Funkeln', cost: 100, desc: 'Ab und zu ein Glitzern', colors: ['#ffffff', '#fff2b0'], rate: 0.25 },
  { id: 'gluehwurm', name: 'Glühwürmchen', cost: 250, desc: 'Grüne Lichter schweben hoch', colors: ['#c8ff7a', '#8af05a'], rate: 0.4, rise: true },
  { id: 'sternenstaub', name: 'Sternenstaub', cost: 500, desc: 'Bunter Staub bei jedem Schritt', colors: ['#ff9ad0', '#7ef0ff', '#ffe04a', '#b56bff'], rate: 0.8 },
  { id: 'irrlicht', name: 'Irrlicht', cost: Infinity, desc: 'Blaue Flämmchen, nur aus der Truhe', colors: ['#5ae0ff', '#a0f0ff', '#6a7aff'], rate: 0.6, rise: true, chest: true },
];

/** Runde 8: Titel, die man nur verdienen kann (schwere Lauf-Themen, Dorfkisten). Nicht im Gem-Laden kaufbar. */
export const EARN_TITLES: TitleDef[] = [
  { id: 'mutprobe', name: 'Mutprobe', cost: Infinity, color: '#7dffd0', earn: 'Schaffe die erste Stufe eines schweren Lauf-Themas' },
  { id: 'regelbrecher', name: 'Regelbrecher', cost: Infinity, color: '#ff8a4a', earn: 'Schaffe alle schweren Lauf-Themen bis Stufe 3' },
  { id: 'fleissbiene', name: 'Fleißbiene', cost: Infinity, color: '#ffe066', earn: 'Öffne an 7 Tagen eine Dorfkiste (keine Serie nötig)' },
  // Runde 14: Denkmäler (Meister-Rang, data/denkmal.ts)
  { id: 'denkmalbauer', name: 'Denkmalbauer', cost: Infinity, color: '#d08a50', earn: 'Erreiche 10 Denkmal-Stufen' },
  { id: 'hueter', name: 'Hüter der Tiefe', cost: Infinity, color: '#7af0e0', earn: 'Erreiche 26 Denkmal-Stufen' },
  { id: 'sternenmeister', name: 'Sternenmeister', cost: Infinity, color: '#8a8ae8', earn: 'Alle Denkmäler auf Sternen' },
];

export const LOOK_BY_ID: Record<string, { kind: LookKind; cost: number; name: string }> = {};
for (const x of SKINS) LOOK_BY_ID['skin:' + x.id] = { kind: 'skin', cost: x.cost, name: x.name };
for (const x of THEMES) LOOK_BY_ID['theme:' + x.id] = { kind: 'theme', cost: x.cost, name: x.name };
for (const x of [...TITLES, ...EARN_TITLES]) LOOK_BY_ID['title:' + x.id] = { kind: 'title', cost: x.cost, name: x.name };
for (const x of TRAILS) LOOK_BY_ID['trail:' + x.id] = { kind: 'trail', cost: x.cost, name: x.name };
for (const x of BACKS) LOOK_BY_ID['back:' + x.id] = { kind: 'back', cost: x.cost, name: x.name };
for (const x of GLOWS) LOOK_BY_ID['glow:' + x.id] = { kind: 'glow', cost: x.cost, name: x.name };

/** 0.10.x: Gem-Truhe: kostet Gems, gibt ein zufälliges Ding nur aus der Truhe. Doppelt = ein Teil der Gems zurück. */
export const CHEST_COST = 60, CHEST_REFUND = 20;
export const CHEST_POOL: string[] = [
  ...THEMES.filter(x => x.chest).map(x => 'theme:' + x.id),
  ...TITLES.filter(x => x.chest).map(x => 'title:' + x.id),
  ...TRAILS.filter(x => x.chest).map(x => 'trail:' + x.id),
  ...BACKS.filter(x => x.chest).map(x => 'back:' + x.id),
  ...GLOWS.filter(x => x.chest).map(x => 'glow:' + x.id),
];
export interface ChestResult { key: string; dupe: boolean; refund: number }
/** Öffnet eine Truhe (zieht CHEST_COST ab). Null, wenn zu wenig Gems oder alles schon gefunden. Gleiche Chance je Ding. */
export function openChest(s: GameState, rnd: () => number = Math.random): ChestResult | null {
  if (s.gems < CHEST_COST || chestLeft(s) === 0) return null;
  s.gems -= CHEST_COST;
  s.look.chests = (s.look.chests || 0) + 1;
  const key = CHEST_POOL[Math.min(CHEST_POOL.length - 1, Math.floor(rnd() * CHEST_POOL.length))];
  if (s.look.owned.includes(key)) { s.gems += CHEST_REFUND; return { key, dupe: true, refund: CHEST_REFUND }; }
  s.look.owned.push(key);
  return { key, dupe: false, refund: 0 };
}
export const chestLeft = (s: GameState) => CHEST_POOL.filter(k => !s.look.owned.includes(k)).length;

/** Besitzt man es? Kostenlose Dinge immer. key = 'skin:gold', 'theme:nacht', 'title:kumpel' */
export function owns(s: GameState, key: string): boolean {
  const d = LOOK_BY_ID[key];
  return !!d && (d.cost === 0 || s.look.owned.includes(key));
}

/** Kaufen (zieht Gems ab). Gibt false zurück, wenn zu teuer oder schon gekauft. */
export function buyLook(s: GameState, key: string): boolean {
  const d = LOOK_BY_ID[key];
  if (!d || owns(s, key) || s.gems < d.cost) return false;
  s.gems -= d.cost;
  s.look.owned.push(key);
  return true;
}

/** Anlegen (nur, was man besitzt). */
export function equipLook(s: GameState, key: string): boolean {
  if (!owns(s, key)) return false;
  const [kind, id] = key.split(':') as [LookKind, string];
  if (kind === 'skin') s.look.skin = id;
  else if (kind === 'theme') s.look.theme = id;
  else if (kind === 'trail') s.look.trail = id;
  else if (kind === 'back') s.look.back = id;
  else if (kind === 'glow') s.look.glow = id;
  else s.look.title = s.look.title === id ? '' : id; // Titel: nochmal klicken = ablegen
  return true;
}

const SKIN_BY_ID: Record<string, SkinDef> = Object.fromEntries(SKINS.map(x => [x.id, x]));
export const THEME_BY_ID: Record<string, ThemeDef> = Object.fromEntries(THEMES.map(x => [x.id, x]));
export const TITLE_BY_ID: Record<string, TitleDef> = Object.fromEntries([...TITLES, ...EARN_TITLES].map(x => [x.id, x]));
export const TRAIL_BY_ID: Record<string, TrailDef> = Object.fromEntries(TRAILS.map(x => [x.id, x]));
export const BACK_BY_ID: Record<string, BackDef> = Object.fromEntries(BACKS.map(x => [x.id, x]));
export const GLOW_BY_ID: Record<string, GlowDef> = Object.fromEntries(GLOWS.map(x => [x.id, x]));

/** Schweif-Farbe für ein Schweif-Teil (k = 1, 2, 3 …) einer normalen Kugel; undefined = Erzfarbe. */
export function trailTint(look: LookState, k: number, t: number, seed: number): string | undefined {
  const tr = TRAIL_BY_ID[look.trail];
  if (!tr || !tr.colors.length) return undefined;
  return tr.colors[(k + Math.floor(t * 6 + seed)) % tr.colors.length];
}
/** Farbe des Kartenrückens ('' = normal). Bunte Rücken wechseln je Karte. */
export function backTint(look: LookState, i = 0): string {
  const b = BACK_BY_ID[look.back];
  if (!b) return '';
  return b.tints ? b.tints[i % b.tints.length] : b.tint;
}

/**
 * Farbe für einen Krümel mit aktivem Skin (undefined = nicht einfärben).
 * Bunte Skins wechseln in festen Stufen (wenige Farben = wenige eingefärbte Sheets im Speicher).
 */
export function skinTint(look: LookState, kind: string, time: number, phase: number): string | undefined {
  if (look.skin === 'none' || (!look.skinAll && kind !== 'normal')) return undefined;
  const sk = SKIN_BY_ID[look.skin];
  if (!sk) return undefined;
  if (sk.tints) return sk.tints[Math.floor(time * 2 + phase * 3) % sk.tints.length];
  return sk.tint;
}

/** Normalisiert einen geladenen Look (alte Spielstände, kaputte Werte). */
export function loadLook(raw: unknown): LookState {
  const base = newLook();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<LookState>;
  const owned = Array.isArray(r.owned) ? r.owned.filter(k => typeof k === 'string' && LOOK_BY_ID[k]) : [];
  const look: LookState = {
    owned,
    skin: typeof r.skin === 'string' && SKIN_BY_ID[r.skin] ? r.skin : 'none',
    skinAll: !!r.skinAll,
    theme: typeof r.theme === 'string' && THEME_BY_ID[r.theme] ? r.theme : 'standard',
    title: typeof r.title === 'string' && TITLE_BY_ID[r.title] ? r.title : '',
    trail: typeof r.trail === 'string' && TRAIL_BY_ID[r.trail] ? r.trail : 'none',
    back: typeof r.back === 'string' && BACK_BY_ID[r.back] ? r.back : 'none',
    glow: typeof r.glow === 'string' && GLOW_BY_ID[r.glow] ? r.glow : 'none',
    chests: Math.max(0, Number(r.chests) || 0),
    gifts: Math.max(0, Math.floor(Number(r.gifts) || 0)),
  };
  return look;
}
