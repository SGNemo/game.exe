// Gem-Laden: rein kosmetische Dinge, gekauft mit Gems aus Erfolgen. Bleiben für immer.
// Skins färben Krümel per Code ein (Platzhalter, bis echte Skin-Sprites kommen), Themes setzen die UI-Farben,
// Titel stehen neben dem Spieler-Level.
import type { GameState } from '../state';

export type LookKind = 'skin' | 'theme' | 'title';

export interface LookState {
  owned: string[];   // gekaufte Dinge (ids)
  skin: string;      // aktiver Krümel-Skin ('none' = normal)
  skinAll: boolean;  // Skin für alle Krümel-Arten statt nur die normalen
  theme: string;     // aktives UI-Theme
  title: string;     // aktiver Titel ('' = keiner)
}
export const newLook = (): LookState => ({ owned: [], skin: 'none', skinAll: false, theme: 'standard', title: '' });

export interface SkinDef { id: string; name: string; cost: number; desc: string; tint?: string; tints?: string[] }
export interface ThemeDef { id: string; name: string; cost: number; desc: string; vars: Record<string, string> }
export interface TitleDef { id: string; name: string; cost: number; color: string; /** Runde 8: nur verdienbar (nicht kaufbar), Text sagt wofür */ earn?: string }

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
  { id: 'nacht', name: 'Mitternacht', cost: 40, desc: 'Kühles Blau', vars: T('#060a18', '#0d1428', '#14203a', '#223a6a', '#3a5aa0', '#e6eeff', '#6a9aff', '#5ae0ff', '#8ca0c8') },
  { id: 'moos', name: 'Moosgrotte', cost: 40, desc: 'Grün und gemütlich', vars: T('#06120a', '#0d1f14', '#143020', '#24503a', '#3a7a56', '#e6ffee', '#6ae08a', '#a0f0c0', '#8cc8a0') },
  { id: 'glut', name: 'Glutofen', cost: 60, desc: 'Warmes Orange', vars: T('#140806', '#24100a', '#341a10', '#6a2a1a', '#a04428', '#fff0e6', '#ff8a4a', '#ffd04d', '#c8a08c') },
  { id: 'bonbon', name: 'Bonbon', cost: 60, desc: 'Rosa und verspielt', vars: T('#14060e', '#240d1a', '#341428', '#6a2350', '#a03a7a', '#ffe6f4', '#ff6ad5', '#ffb0e0', '#c88cb0') },
  { id: 'eis', name: 'Eispalast', cost: 80, desc: 'Hell und frostig', vars: T('#0a1018', '#142030', '#1c2c40', '#3a6a8a', '#5a9ac0', '#f0faff', '#9ae8ff', '#ffffff', '#a0c0d0') },
  { id: 'gold', name: 'Schatzkammer', cost: 120, desc: 'Alles glänzt golden', vars: T('#100c04', '#1e1608', '#2c200c', '#6a5018', '#a07a28', '#fff6dc', '#ffd04d', '#ffe9a8', '#c8b080') },
  { id: 'terminal', name: 'Retro-Terminal', cost: 150, desc: 'Grün auf Schwarz', vars: T('#000000', '#020a02', '#041404', '#0a4a0a', '#1a8a1a', '#7aff7a', '#3aff3a', '#aaffaa', '#3a9a3a') },
  { id: 'kern', name: 'Kernglühen', cost: 250, desc: 'Pink und lila Neon', vars: T('#0c0414', '#1a0828', '#280c3a', '#6a1a8a', '#b03ad0', '#ffe6ff', '#ff4ae0', '#b06bff', '#c08cd0') },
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
];

/** Runde 8: Titel, die man nur verdienen kann (Lauf-Herausforderungen, Tagesaufgaben). Nicht im Gem-Laden kaufbar. */
export const EARN_TITLES: TitleDef[] = [
  { id: 'mutprobe', name: 'Mutprobe', cost: Infinity, color: '#7dffd0', earn: 'Schaffe die erste Stufe einer Lauf-Herausforderung' },
  { id: 'regelbrecher', name: 'Regelbrecher', cost: Infinity, color: '#ff8a4a', earn: 'Schaffe alle Lauf-Herausforderungen bis Stufe 3' },
  { id: 'fleissbiene', name: 'Fleißbiene', cost: Infinity, color: '#ffe066', earn: 'Schaffe an 7 Tagen alle Tagesaufgaben (keine Serie nötig)' },
];

export const LOOK_BY_ID: Record<string, { kind: LookKind; cost: number; name: string }> = {};
for (const x of SKINS) LOOK_BY_ID['skin:' + x.id] = { kind: 'skin', cost: x.cost, name: x.name };
for (const x of THEMES) LOOK_BY_ID['theme:' + x.id] = { kind: 'theme', cost: x.cost, name: x.name };
for (const x of [...TITLES, ...EARN_TITLES]) LOOK_BY_ID['title:' + x.id] = { kind: 'title', cost: x.cost, name: x.name };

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
  else s.look.title = s.look.title === id ? '' : id; // Titel: nochmal klicken = ablegen
  return true;
}

const SKIN_BY_ID: Record<string, SkinDef> = Object.fromEntries(SKINS.map(x => [x.id, x]));
export const THEME_BY_ID: Record<string, ThemeDef> = Object.fromEntries(THEMES.map(x => [x.id, x]));
export const TITLE_BY_ID: Record<string, TitleDef> = Object.fromEntries([...TITLES, ...EARN_TITLES].map(x => [x.id, x]));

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
  };
  return look;
}
