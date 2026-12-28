// Runde 40: Monster und Bosse spannender (rein, getestet in tests/monsterkampf40.test.ts).
// - Jede Monster-Art hat eine Eigenart (hüpfen, Tunnel, Sturm-Lauf, Panzer, Spur).
// - Bosse kündigen sich an (Beben), stampfen mit Vorwarnung, werden bei halbem Leben wütend
//   und taumeln am Ende: dann werfen Krümel in der Nähe Steinchen mit (ohne ihre Arbeit zu unterbrechen).
// - Jede besiegte Boss-Art gibt einmal ein Boss-Abzeichen: dauerhaft etwas mehr Jäger-Schaden und Boss-Beute.
//   Nichts davon wirkt aufs Grab-Tempo oder auf das Erz je Block.

/** Eigenart einer Monster-Art. */
export type Quirk = 'hop' | 'tunnel' | 'dash' | 'shell' | 'trail';

export const QUIRK: Record<string, Quirk> = {
  schleim: 'hop', wurm: 'tunnel', fledermaus: 'dash', krabbe: 'shell', kaefer: 'dash', schnecke: 'trail',
  glutkobold: 'trail', sternwicht: 'dash', leerling: 'tunnel', salamander: 'trail', pochling: 'shell', irrlicht: 'dash',
};
export const quirkOf = (id: string): Quirk => QUIRK[id] || 'hop';

/** Spielerklärung je Eigenart (Meldung beim ersten Sehen einer Art). */
export const QUIRK_TEXT: Record<Quirk, string> = {
  hop: 'hüpft herum und hinterlässt eine Glibber-Spur',
  tunnel: 'gräbt sich ein und taucht ein Stück weiter wieder auf',
  dash: 'stürmt los, wenn es einen Krümel sieht',
  shell: 'hat einen Panzer: ab und zu prallt ein Treffer ab',
  trail: 'zieht eine glühende Spur hinter sich her',
};

/** Tunnel: so oft (s), so weit (Zellen, Manhattan) und so lange unter der Erde (s). */
export const TUNNEL_EVERY: [number, number] = [9, 14];
export const TUNNEL_DIST: [number, number] = [3, 6];
export const TUNNEL_TIME = 1.1;
/** Sturm-Lauf: Pause (s), Dauer (s), Tempo-Faktor. */
export const DASH_EVERY = 5;
export const DASH_TIME = 0.8;
export const DASH_MULT = 2.2;
/** Panzer: ein Treffer prallt ab, dann so lange (s) kein Panzer. */
export const SHELL_EVERY = 6;

/** Boss-Vorzeichen: so lange bebt der Boden, bevor ein Boss herausbricht (s). Wächter haben ihren eigenen Auftritt. */
export const BOSS_OMEN = 3;
/** Stampfer: Pause (s), Vorwarnung (s), Umkreis (Blöcke). Wütend kommt er öfter. */
export const STOMP_EVERY: [number, number] = [10, 14];
export const STOMP_WARN = 1.2;
export const STOMP_R = 3;
export const RAGE_STOMP = 0.7;
/** Lebens-Anteile: darunter wütend, darunter taumelt er. */
export const RAGE_AT = 0.5;
export const REEL_AT = 0.2;
/** Tempo: wütend schneller, taumelnd langsamer. */
export const RAGE_SPEED = 1.25;
export const REEL_SPEED = 0.6;

/** Boss-Phase aus dem Lebens-Anteil. */
export function bossPhase(hpShare: number): 'calm' | 'rage' | 'reel' {
  return hpShare <= REEL_AT ? 'reel' : hpShare <= RAGE_AT ? 'rage' : 'calm';
}
/** Tempo-Faktor eines Bosses je Phase. */
export const phaseSpeed = (p: ReturnType<typeof bossPhase>) => (p === 'rage' ? RAGE_SPEED : p === 'reel' ? REEL_SPEED : 1);

/** Steinchen-Hagel, wenn der Boss taumelt: so viele Krümel im Umkreis (Blöcke), je Wurf so viel × ihre Kraft, so oft (s). */
export const RALLY_R = 5;
export const RALLY_MAX = 6;
export const RALLY_EVERY = 1.1;
export const RALLY_DMG = 0.35;

/** Boss-Abzeichen: je besiegter Boss-Art (Wächter zählen mit) einmal, höchstens so viele. */
export const BADGE_MAX = 12;
export const BADGE_HUNT = 0.06; // +6 % Jäger-Schaden je Abzeichen
export const BADGE_LOOT = 0.05; // +5 % Boss-/Nest-Beute je Abzeichen
export const badgeCount = (badges: Record<string, number> | undefined) =>
  Math.min(BADGE_MAX, Object.keys(badges || {}).filter(k => (badges![k] || 0) > 0).length);
export const badgeHunt = (n: number) => 1 + BADGE_HUNT * Math.min(BADGE_MAX, n);
export const badgeLoot = (n: number) => 1 + BADGE_LOOT * Math.min(BADGE_MAX, n);

/** Zufallswert in [a, b] aus r ∈ [0, 1). */
export const span = (r: number, [a, b]: [number, number]) => a + (b - a) * r;
