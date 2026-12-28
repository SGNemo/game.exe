// Runde 49: Forscher-Reisen (vorher: Aufträge, die sich von selbst erledigten, ohne dass man etwas davon merkte).
// Ein Trupp zieht zu einem Reiseziel und kommt mit einer Kiste zurück. Man wählt nur, wohin es geht: kurz, wenn man
// da bleibt, lang, wenn man geht (läuft auch offline). Kisten warten im Forscherhaus; selbst öffnen bringt HAND_BONUS mehr.
// Wer nichts tut: der Trupp ruht kurz und zieht zum gleichen Ziel wieder los, zu viele Kisten packt er selbst aus.
// Zurückrufen geht jederzeit: die Funde der geschafften Etappen kommen mit. Man kann nie etwas verlieren.
// Rein (keine Welt, kein DOM, kein Math.random): getestet in tests/reisen49.test.ts. Ablauf: world/reisen.ts.

export interface ReiseLoot { holz?: number; zahnrad?: number; kristall?: number; packs?: number; oreSec?: number; balls?: number; ruf?: number }
export interface ReiseZiel {
  id: string; name: string;
  /** Dauer hin und zurück in Minuten */
  min: number;
  /** ab diesem Forscher-Rang */
  rank: number;
  /** ein kurzer Satz: was es dort gibt */
  text: string;
  color: string;
  loot: ReiseLoot;
}
/** Volle Beute je Ziel (4 Etappen, ohne Hand-Bonus). Grob gleich viel je Stunde, kurze Ziele etwas mehr. */
export const REISEZIELE: ReiseZiel[] = [
  { id: 'pilzhain', name: 'Pilzhain', min: 20, rank: 0, color: '#8ae05a', text: 'Gleich um die Ecke. Viel Holz.',
    loot: { holz: 9, zahnrad: 1, oreSec: 70, ruf: 6 } },
  { id: 'werkstatt', name: 'Vergessene Werkstatt', min: 50, rank: 0, color: '#e0a868', text: 'Überall liegen Zahnräder.',
    loot: { zahnrad: 7, holz: 5, oreSec: 140, ruf: 13 } },
  { id: 'nebelkueste', name: 'Nebelküste', min: 360, rank: 0, color: '#9ac8e8', text: 'Weit weg. Gut für die Nacht.',
    loot: { holz: 24, zahnrad: 10, kristall: 5, packs: 2, oreSec: 900, ruf: 60 } },
  { id: 'kristallsee', name: 'Kristallsee', min: 90, rank: 1, color: '#7ae8ff', text: 'Am Ufer wachsen Leuchtkristalle.',
    loot: { kristall: 5, zahnrad: 2, oreSec: 220, ruf: 20 } },
  { id: 'kugelbucht', name: 'Kugelbucht', min: 60, rank: 2, color: '#c8a0ff', text: 'Die Flut spült Kugeln an.',
    loot: { balls: 90, kristall: 1, oreSec: 160, ruf: 15 } },
  { id: 'markt', name: 'Wandermarkt', min: 120, rank: 3, color: '#ff9ad0', text: 'Tauscht Fundsachen gegen Packs.',
    loot: { packs: 2, holz: 10, oreSec: 280, ruf: 26 } },
  { id: 'glutberg', name: 'Glutberg', min: 180, rank: 5, color: '#ff9a4a', text: 'Heißer Boden, fette Erzadern.',
    loot: { oreSec: 1100, zahnrad: 6, ruf: 36 } },
  { id: 'sternenkrater', name: 'Sternenkrater', min: 240, rank: 6, color: '#b8a0ff', text: 'Vom Himmel gefallen und noch warm.',
    loot: { kristall: 7, packs: 3, oreSec: 700, ruf: 46 } },
  { id: 'kartenrand', name: 'Rand der Karte', min: 480, rank: 7, color: '#ffd166', text: 'Niemand war je so weit draußen.',
    loot: { holz: 30, zahnrad: 14, kristall: 10, packs: 4, oreSec: 1500, balls: 120, ruf: 90 } },
];
export const ZIEL_BY_ID: Record<string, ReiseZiel> = Object.fromEntries(REISEZIELE.map(z => [z.id, z]));

export const ETAPPEN = 4;
/** Anteil der Beute nach so vielen Etappen: das letzte Stück lohnt am meisten. */
export const ETAPPEN_ANTEIL = [0, 0.18, 0.4, 0.65, 1];
/** Pause zwischen zwei Reisen (s); wer selbst losschickt, muss nicht warten. */
export const RAST_SEC = 180;
/** So viele Kisten warten, während man spielt; die älteste packt der Trupp dann selbst aus. */
export const KISTEN_MAX = 3;
/** Nach dem Wegsein dürfen mehr Kisten warten (dann ruht der Trupp, bis jemand auspackt). */
export const KISTEN_WEG = 10;
/** Selbst geöffnet: so viel mehr. */
export const HAND_BONUS = 1.5;
/** Goldener Fund: jede so vielte Kiste (im Schnitt), doppelte Beute. */
export const GOLD_CHANCE = 0.16, GOLD_KISTE = 2;

export interface Trupp {
  /** '' = ruht zu Hause */
  ziel: string;
  /** Sekunden unterwegs bzw. geruht */
  t: number;
  /** wohin es danach geht */
  next: string;
  /** wer mitgeht (Name, Krümel-Art): nur Anzeige */
  wer: [string, string][];
}
export interface Kiste { ziel: string; et: number; nr: number }
export interface ReiseState { trupps: Trupp[]; kisten: Kiste[]; n: number; opened: number }
export const newReise = (): ReiseState => ({ trupps: [], kisten: [], n: 0, opened: 0 });

const DEFAULT = REISEZIELE[0].id;
/** Zweiter Trupp ab Rang 4. */
export const truppCount = (rank: number) => rank >= 4 ? 2 : 1;
export const zielOpen = (id: string, rank: number) => !!ZIEL_BY_ID[id] && ZIEL_BY_ID[id].rank <= rank;
export function etappe(t: Trupp): number {
  const z = ZIEL_BY_ID[t.ziel];
  return z ? Math.min(ETAPPEN, Math.floor((t.t / (z.min * 60)) * ETAPPEN + 1e-9)) : 0;
}

const hash = (n: number) => {
  let h = Math.imul(n + 1, 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
export const isGold = (k: Kiste) => k.et >= ETAPPEN && hash(k.nr * 7 + 3) < GOLD_CHANCE;

/** Material wächst mit der Rekordtiefe mit (Bauten werden teurer), höchstens ×3. */
export const matFaktor = (depth: number) => 1 + Math.min(2, Math.max(0, depth) / 100);

export function kistenLoot(k: Kiste, depth: number, hand: boolean): ReiseLoot {
  const z = ZIEL_BY_ID[k.ziel];
  if (!z) return {};
  const m = (ETAPPEN_ANTEIL[Math.max(0, Math.min(ETAPPEN, k.et))] ?? 0) * (isGold(k) ? GOLD_KISTE : 1);
  const f = m * (hand ? HAND_BONUS : 1), mat = matFaktor(depth), l = z.loot, out: ReiseLoot = {};
  // ganze Stücke: der Rest entscheidet fest nach der Nummer der Reise, damit im Schnitt nichts verloren geht
  const whole = (v: number, salt: number) => Math.floor(v + hash(k.nr * 13 + salt));
  const put = (key: keyof ReiseLoot, v: number) => { if (v > 0) out[key] = v; };
  put('holz', whole((l.holz || 0) * f * mat, 1));
  put('zahnrad', whole((l.zahnrad || 0) * f * mat, 2));
  put('kristall', whole((l.kristall || 0) * f, 3));
  put('packs', whole((l.packs || 0) * f, 4));
  put('balls', whole((l.balls || 0) * f, 5));
  put('oreSec', Math.round((l.oreSec || 0) * f));
  put('ruf', Math.round((l.ruf || 0) * m)); // Ruf ohne Hand-Bonus: Ränge hängen nicht am Klicken
  return out;
}

/** Was eine ganze Reise bringt, wenn man die Kiste selbst öffnet (ohne goldenen Fund). Für die Ziel-Karten. */
export function vorschau(ziel: string, depth: number): ReiseLoot {
  const l = ZIEL_BY_ID[ziel]?.loot ?? {}, mat = matFaktor(depth), out: ReiseLoot = {};
  for (const [k, v] of Object.entries(l) as [keyof ReiseLoot, number][]) out[k] = Math.round(v * (k === 'ruf' ? 1 : HAND_BONUS) * (k === 'holz' || k === 'zahnrad' ? mat : 1));
  return out;
}

export interface ReiseEvents { heim: { trupp: number; kiste: Kiste }[]; los: number[]; selbst: Kiste[] }

/** Trupps auffüllen (neuer Rang = neuer Trupp) und gesperrte Ziele ersetzen. */
export function syncTrupps(r: ReiseState, rank: number) {
  while (r.trupps.length < truppCount(rank)) r.trupps.push({ ziel: '', t: 0, next: DEFAULT, wer: [] });
  for (const t of r.trupps) if (!zielOpen(t.next, rank)) t.next = DEFAULT;
}

/**
 * Reisen laufen lassen. away = Offline-Zeit: Kisten sammeln sich bis KISTEN_WEG, danach ruht der Trupp.
 * Sonst packt der Trupp bei mehr als KISTEN_MAX die älteste selbst aus (`selbst`, je Ankunft eine).
 */
export function stepReise(r: ReiseState, dt: number, rank: number, tempo = 1, away = false): ReiseEvents {
  syncTrupps(r, rank);
  const ev: ReiseEvents = { heim: [], los: [], selbst: [] };
  r.trupps.forEach((t, i) => {
    let left = dt;
    for (let guard = 0; left > 0 && guard < 500; guard++) {
      if (!t.ziel) {
        if (away && r.kisten.length >= KISTEN_WEG) { t.t = RAST_SEC; return; }
        const need = RAST_SEC - t.t;
        if (left < need) { t.t += left; return; }
        left -= Math.max(0, need);
        t.ziel = t.next; t.t = 0; ev.los.push(i);
      }
      const need = (ZIEL_BY_ID[t.ziel].min * 60 - t.t) / tempo;
      if (left < need) { t.t += left * tempo; return; }
      left -= Math.max(0, need);
      const kiste: Kiste = { ziel: t.ziel, et: ETAPPEN, nr: r.n++ };
      r.kisten.push(kiste); ev.heim.push({ trupp: i, kiste });
      t.ziel = ''; t.t = 0;
      if (!away && r.kisten.length > KISTEN_MAX) ev.selbst.push(r.kisten.shift()!);
    }
  });
  return ev;
}

/** Ziel wählen: ein ruhender Trupp zieht sofort los, ein reisender merkt es sich für danach. */
export function schicke(r: ReiseState, i: number, ziel: string, rank: number): 'los' | 'danach' | null {
  const t = r.trupps[i];
  if (!t || !zielOpen(ziel, rank)) return null;
  t.next = ziel;
  if (t.ziel) return 'danach';
  t.ziel = ziel; t.t = 0;
  return 'los';
}

/** Trupp zurückrufen: bringt mit, was er bis jetzt gefunden hat (null = noch keine Etappe geschafft). */
export function rufZurueck(r: ReiseState, i: number): Kiste | null {
  const t = r.trupps[i];
  if (!t?.ziel) return null;
  const et = etappe(t), k: Kiste | null = et > 0 ? { ziel: t.ziel, et, nr: r.n++ } : null;
  if (k) r.kisten.push(k);
  t.ziel = ''; t.t = 0;
  return k;
}

/** Spielstand laden: kaputte Werte abfangen. */
export function loadReise(d: unknown): ReiseState {
  const o = (d && typeof d === 'object' ? d : {}) as Partial<ReiseState>, r = newReise();
  const num = (v: unknown) => Math.max(0, Number(v) || 0);
  r.n = Math.floor(num(o.n)); r.opened = Math.floor(num(o.opened));
  if (Array.isArray(o.trupps)) for (const t of o.trupps.slice(0, 2)) if (t && typeof t === 'object') r.trupps.push({
    ziel: ZIEL_BY_ID[t.ziel] ? t.ziel : '', t: num(t.t), next: ZIEL_BY_ID[t.next] ? t.next : DEFAULT,
    wer: Array.isArray(t.wer) ? t.wer.filter(w => Array.isArray(w)).slice(0, 3).map(w => [String(w[0]).slice(0, 40), String(w[1]).slice(0, 20)] as [string, string]) : [],
  });
  if (Array.isArray(o.kisten)) for (const k of o.kisten.slice(-KISTEN_WEG)) if (k && ZIEL_BY_ID[k.ziel]) r.kisten.push({ ziel: k.ziel, et: Math.min(ETAPPEN, Math.floor(num(k.et))), nr: Math.floor(num(k.nr)) });
  return r;
}
