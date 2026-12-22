/**
 * Runde 50 (Wunsch der Person: in Wohnhäuser hineinschauen, gemütlich, kleine Entdeckungen, kein Upgrade-Fenster):
 * Wer ist daheim, wer tut was, welche Zimmer und Möbel hat ein Haus. Rein (ohne DOM), nur Optik:
 * nichts hier wirkt aufs Spiel. Alles fest aus Hausnummer, Tageszeit und einer langsamen Uhr (kein Zufall).
 * Test `tests/hausblick50.test.ts`, Bild in `src/ui/hausblick.ts`.
 */

export type Tageszeit = 'Morgen' | 'Tag' | 'Abend' | 'Nacht';
export type Zimmer = 'stube' | 'kammer' | 'boden';
/** Innen-Stil je Haus-Stil (Index in HOUSE_STYLES a..h). */
export type InnenStil = 'holz' | 'stein' | 'stadt' | 'pilz';
export const INNEN_STIL: InnenStil[] = ['holz', 'stadt', 'stein', 'holz', 'pilz', 'stein', 'holz', 'stadt'];

/** Zimmer von unten nach oben: Erdgeschoss = Stube, 1. Stock = Schlafkammer, ab 2 Stockwerken Dachboden. */
export function zimmerFuer(floors: number): Zimmer[] {
  const z: Zimmer[] = ['stube'];
  if (floors >= 1) z.push('kammer');
  if (floors >= 2) z.push('boden');
  return z;
}

/** Möbel, die mit der Ausbaustufe des Hauses dazukommen (Stufe 0 = schlicht). */
export const AUSBAU: { tier: number; teil: string }[] = [
  { tier: 0, teil: 'herd' }, { tier: 0, teil: 'tisch' }, { tier: 0, teil: 'bett' },
  { tier: 1, teil: 'regal' }, { tier: 1, teil: 'pflanze' },
  { tier: 2, teil: 'teppich' }, { tier: 2, teil: 'bild' },
  { tier: 3, teil: 'sessel' }, { tier: 3, teil: 'uhr' },
  { tier: 4, teil: 'truhe' }, { tier: 4, teil: 'lampe' },
];
export function moebel(tier: number): Set<string> {
  return new Set(AUSBAU.filter(a => a.tier <= tier).map(a => a.teil));
}

/** Eine Tätigkeit: wo (Platz im Zimmer), welches Bild und was dazu in der Hand bzw. im Bild passiert. */
export interface Taetigkeit {
  id: string; text: string; zimmer: Zimmer; platz: string;
  /** Ruhe-Animation des Bewohners (Sheet villager, ohne Stil-Endung) */
  anim: string;
  /** Kleinkram: Dampf, Buch, Noten, Karten, Wolle, Besen, Pinsel, Ball, zzz */
  ding?: string;
  /** liegt im Bett (nur Kopf sichtbar) */
  liegt?: boolean;
  /** sitzt (Beine hinter Tisch/Sessel) */
  sitzt?: boolean;
  /** braucht dieses Möbel */
  braucht?: string;
}

export const TAETIGKEITEN: Taetigkeit[] = [
  { id: 'kochen', text: 'kocht Suppe', zimmer: 'stube', platz: 'herd', anim: 'hum', ding: 'kelle', braucht: 'herd' },
  { id: 'tee', text: 'kocht Tee', zimmer: 'stube', platz: 'herd', anim: 'idle', ding: 'kessel', braucht: 'herd' },
  { id: 'essen', text: 'isst', zimmer: 'stube', platz: 'tisch', anim: 'idle', ding: 'schale', sitzt: true, braucht: 'tisch' },
  { id: 'fruehstueck', text: 'frühstückt', zimmer: 'stube', platz: 'tisch', anim: 'idle', ding: 'tasse', sitzt: true, braucht: 'tisch' },
  { id: 'karten', text: 'spielt Karten', zimmer: 'stube', platz: 'tisch', anim: 'idle', ding: 'karten', sitzt: true, braucht: 'tisch' },
  { id: 'lesen', text: 'liest ein Buch', zimmer: 'stube', platz: 'sessel', anim: 'idle', ding: 'buch', sitzt: true, braucht: 'sessel' },
  { id: 'stricken', text: 'strickt einen Schal', zimmer: 'stube', platz: 'sessel', anim: 'idle', ding: 'wolle', sitzt: true, braucht: 'sessel' },
  { id: 'feuer', text: 'wärmt sich am Feuer', zimmer: 'stube', platz: 'feuer', anim: 'idle', ding: 'tasse', braucht: 'herd' },
  { id: 'fegen', text: 'fegt die Stube', zimmer: 'stube', platz: 'mitte', anim: 'sweep' },
  { id: 'fenster', text: 'schaut aus dem Fenster', zimmer: 'stube', platz: 'fenster', anim: 'look' },
  { id: 'singen', text: 'summt ein Lied', zimmer: 'stube', platz: 'mitte', anim: 'hum', ding: 'noten' },
  { id: 'schlafen', text: 'schläft', zimmer: 'kammer', platz: 'bett', anim: 'idle', ding: 'zzz', liegt: true, braucht: 'bett' },
  { id: 'aufstehen', text: 'reckt sich', zimmer: 'kammer', platz: 'vorbett', anim: 'stretch' },
  { id: 'gaehnen', text: 'gähnt', zimmer: 'kammer', platz: 'vorbett', anim: 'yawn' },
  { id: 'nachtlesen', text: 'liest heimlich bei Kerzenlicht', zimmer: 'kammer', platz: 'bett', anim: 'idle', ding: 'buch', liegt: true, braucht: 'bett' },
  { id: 'winken', text: 'winkt aus dem Fenster', zimmer: 'kammer', platz: 'fenster', anim: 'wave' },
  { id: 'malen', text: 'malt ein Bild', zimmer: 'boden', platz: 'staffelei', anim: 'idle', ding: 'pinsel' },
  { id: 'sterne', text: 'guckt Sterne', zimmer: 'boden', platz: 'teleskop', anim: 'look' },
  { id: 'kramen', text: 'kramt in alten Kisten', zimmer: 'boden', platz: 'kisten', anim: 'look' },
  { id: 'spielen', text: 'spielt mit dem Ball', zimmer: 'boden', platz: 'spiel', anim: 'wave', ding: 'ball' },
];
export const TAT_BY_ID: Record<string, Taetigkeit> = Object.fromEntries(TAETIGKEITEN.map(t => [t.id, t]));

/** Was zu welcher Tageszeit passt (erste = häufigste). */
const PLAN: Record<Tageszeit, string[]> = {
  Morgen: ['fruehstueck', 'tee', 'aufstehen', 'gaehnen', 'fenster', 'kochen'],
  Tag: ['fegen', 'lesen', 'stricken', 'karten', 'malen', 'kramen', 'spielen', 'fenster', 'singen', 'winken'],
  Abend: ['kochen', 'essen', 'feuer', 'lesen', 'singen', 'karten', 'sterne', 'stricken'],
  Nacht: ['schlafen'],
};
/** Lieblings-Tätigkeiten je Wesen (Ids aus data/villagers.ts TRAITS). */
const WESEN_MAG: Record<string, string[]> = {
  fleissig: ['fegen', 'stricken', 'kochen'], vertraeumt: ['malen', 'sterne', 'fenster'], gesellig: ['karten', 'singen', 'essen'],
  nasch: ['essen', 'kochen', 'fruehstueck'], frueh: ['fruehstueck', 'tee', 'fegen'], eule: ['sterne', 'lesen', 'nachtlesen'],
  neugierig: ['fenster', 'kramen', 'sterne'], gemuetlich: ['lesen', 'feuer', 'tee'], mutig: ['kramen', 'spielen', 'feuer'],
  ordentlich: ['fegen', 'kramen', 'kochen'],
};

/** Eine Tätigkeit wechselt nach so vielen Spiel-Sekunden (langsam, damit man zuschauen kann). */
export const WECHSEL_SEC = 40;

export function hashN(n: number): number {
  let x = (n | 0) * 0x45d9f3b;
  x = ((x >>> 16) ^ x) * 0x45d9f3b;
  return ((x >>> 16) ^ x) >>> 0;
}

export interface Mitglied {
  /** feste Nummer (Bewohner-Id), für Hash und Platz */
  id: number;
  /** Wesen-Id */
  wesen?: string;
  /** hat einen Job (tagsüber auf Arbeit) */
  job?: string;
  /** schläft gerade wirklich (Dorfleben) */
  schlaeft?: boolean;
  /** ist gerade wirklich im Haus (Dorfleben) */
  drin?: boolean;
  /** ist nur zu Besuch: bleibt in der Stube, schläft nicht hier */
  gast?: boolean;
}
export interface Szene { id: number; tat: Taetigkeit | null; weg?: string; zimmer?: Zimmer }

/** Wer ist daheim und was tut er? Jeder Platz höchstens einmal (außer Bett: so viele wie Betten). */
export function planeHaus(haus: number, leute: Mitglied[], zeit: Tageszeit, t: number, zimmer: Zimmer[], hat: Set<string>, betten: number): Szene[] {
  const slot = Math.floor(t / WECHSEL_SEC);
  // ohne Schlafkammer steht das Bett in einer Nische der Stube
  const wo = (tat: Taetigkeit): Zimmer => (tat.zimmer === 'kammer' && !zimmer.includes('kammer') ? 'stube' : tat.zimmer);
  const frei = (tat: Taetigkeit) => zimmer.includes(wo(tat)) && (!tat.braucht || hat.has(tat.braucht));
  const belegt = new Map<string, number>();
  const cap = (tat: Taetigkeit) => (tat.platz === 'bett' ? betten : tat.platz === 'tisch' ? 2 : 1);
  const out: Szene[] = [];
  for (const m of leute) {
    const h = hashN(haus * 131 + m.id * 17 + slot * 7);
    // tagsüber sind Bewohner mit Job bei der Arbeit, andere manchmal im Dorf unterwegs
    if (!m.schlaeft && !m.drin && !m.gast) {
      if (zeit === 'Tag' && m.job) { out.push({ id: m.id, tat: null, weg: `ist bei der Arbeit (${m.job})` }); continue; }
      if (zeit !== 'Nacht' && h % 3 === 0) { out.push({ id: m.id, tat: null, weg: 'ist im Dorf unterwegs' }); continue; }
    }
    let liste = m.gast ? PLAN[zeit === 'Nacht' ? 'Abend' : zeit].filter(id => TAT_BY_ID[id]?.zimmer === 'stube')
      : m.schlaeft || zeit === 'Nacht' ? ['schlafen'] : PLAN[zeit];
    if (zeit === 'Nacht' && m.wesen === 'eule' && !m.schlaeft && !m.gast) liste = ['nachtlesen', 'sterne', 'schlafen'];
    const mag = (WESEN_MAG[m.wesen ?? ''] ?? []).filter(id => liste.includes(id));
    const reihe = [...mag, ...liste.filter(id => !mag.includes(id))];
    // Start in der Reihe dreht sich mit der Uhr, damit es abwechselt; Lieblinge kommen öfter dran
    const start = mag.length && h % 2 === 0 ? 0 : (h >>> 3) % reihe.length;
    let tat: Taetigkeit | null = null;
    for (let k = 0; k < reihe.length; k++) {
      const c = TAT_BY_ID[(reihe[(start + k) % reihe.length])];
      if (!c || !frei(c)) continue;
      if ((belegt.get(c.platz) ?? 0) >= cap(c)) continue;
      tat = c; break;
    }
    // Schlafen ohne freies Bett: auf der Ofenbank in der Stube
    if (!tat && !m.gast && (m.schlaeft || zeit === 'Nacht')) tat = { ...TAT_BY_ID.feuer, id: 'ofenbank', text: 'schläft auf der Ofenbank', anim: 'idle', ding: 'zzz' };
    if (!tat) tat = TAT_BY_ID.fenster;
    belegt.set(tat.platz, (belegt.get(tat.platz) ?? 0) + 1);
    out.push({ id: m.id, tat, zimmer: wo(tat) });
  }
  return out;
}

/** Kleine Geheimnisse im Haus (Klick deckt sie auf). Welche ein Haus hat, steht fest je Hausnummer. */
export interface Geheimnis { id: string; name: string; text: string; zimmer: Zimmer; braucht?: string }
export const GEHEIMNISSE: Geheimnis[] = [
  { id: 'maus', name: 'Die Maus hinter der Leiste', text: 'Eine Maus schnappt sich einen Krümel und flitzt zurück.', zimmer: 'stube' },
  { id: 'kuckuck', name: 'Der Kuckuck', text: 'Kuckuck! Die Uhr geht zwei Minuten vor.', zimmer: 'stube', braucht: 'uhr' },
  { id: 'katze', name: 'Die Hauskatze', text: 'Schnurrt. Sie bleibt trotzdem liegen.', zimmer: 'stube' },
  { id: 'keksdose', name: 'Die Keksdose', text: 'Leer. Bis auf einen Krümel. Natürlich.', zimmer: 'stube', braucht: 'regal' },
  { id: 'funken', name: 'Funken im Ofen', text: 'Knistert gemütlich.', zimmer: 'stube', braucht: 'herd' },
  { id: 'socke', name: 'Die verlorene Socke', text: 'Unter dem Bett! Gesucht seit dem letzten Fest.', zimmer: 'kammer', braucht: 'bett' },
  { id: 'brief', name: 'Ein alter Brief', text: '„Lieber Krümel, grab nicht zu tief …“ Der Rest ist verwischt.', zimmer: 'kammer', braucht: 'truhe' },
  { id: 'spinne', name: 'Die Dachspinne', text: 'Seilt sich ab, guckt und klettert wieder hoch.', zimmer: 'boden' },
  { id: 'sternschnuppe', name: 'Eine Sternschnuppe', text: 'Durchs Dachfenster gesehen. Schnell was wünschen!', zimmer: 'boden' },
];
export const GEHEIMNIS_BY_ID: Record<string, Geheimnis> = Object.fromEntries(GEHEIMNISSE.map(g => [g.id, g]));

/** Welche Geheimnisse dieses Haus hat (immer Katze oder Maus, dazu 1–3 weitere, die zu Zimmern und Möbeln passen). */
export function geheimnisseVon(haus: number, zimmer: Zimmer[], hat: Set<string>): string[] {
  const ok = GEHEIMNISSE.filter(g => zimmer.includes(g.zimmer) && (!g.braucht || hat.has(g.braucht)));
  const h = hashN(haus * 977 + 3);
  const tier = ok.filter(g => g.id === 'maus' || g.id === 'katze');
  const first = tier[h % Math.max(1, tier.length)];
  const rest = ok.filter(g => g !== first).sort((a, b) => (hashN(haus * 31 + a.id.length * 7 + a.id.charCodeAt(0)) % 1000) - (hashN(haus * 31 + b.id.length * 7 + b.id.charCodeAt(0)) % 1000));
  const n = 1 + (h >>> 4) % 3;
  return [first, ...rest.slice(0, n)].filter(Boolean).map(g => g!.id);
}

/** Wie viele Betten ein Haus hat: ohne Kammer eins in der Stube, sonst 2, ab Stufe 3 drei. */
export function bettenVon(zimmer: Zimmer[], tier: number): number {
  if (!zimmer.includes('kammer')) return 1;
  return tier >= 3 ? 3 : 2;
}
