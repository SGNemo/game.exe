// Expedition 3: Forscher-Ruf und Ränge.
// Ruf gibt es für alles, was die Expedition schafft (Ziele, Taschen, Fundstellen, Brücken, Forscher-Reisen).
// Er bleibt für immer (auch über den Kernbruch) und hebt den Forscher-Rang. Jeder Rang schaltet einen
// kleinen, gedeckelten Vorteil frei – keine Erz-Multiplikatoren, nur Material, Tempo und Chancen.
// Ränge öffnen auch neue Reiseziele und ab Rang 4 einen zweiten Trupp (data/reisen.ts).

/** done = Aufträge aus der Zeit vor Runde 49 plus heimgekehrte Forscher-Reisen */
export interface ExpRank { ruf: number; done: number }
export const newExpRank = (): ExpRank => ({ ruf: 0, done: 0 });

// ---------------- Ränge ----------------
export interface RankDef { name: string; ruf: number; perk: string }
export const RANKS: RankDef[] = [
  { name: 'Neuling', ruf: 0, perk: '' },
  { name: 'Pfadfinder', ruf: 40, perk: 'Hängebrücken 15 % schneller gebaut' },
  { name: 'Kundschafter', ruf: 150, perk: 'Jede Fundstelle gibt +1 Zahnrad' },
  { name: 'Kartograf', ruf: 350, perk: '+10 % Chance auf ein Expeditions-Ziel je Ebene' },
  { name: 'Höhlenforscher', ruf: 650, perk: 'Ein zweiter Reise-Trupp' },
  { name: 'Tiefenläufer', ruf: 1100, perk: 'Material aus Expeditions-Zielen ×1,5' },
  { name: 'Kristallkundler', ruf: 1800, perk: 'Jeder Lauf startet mit 2 Leuchtkristallen und 3 Zahnrädern' },
  { name: 'Meister-Forscher', ruf: 2700, perk: 'Taschen 25 % schneller gesichert, Belohnung ×1,2' },
  { name: 'Legende der Tiefe', ruf: 4000, perk: 'Noch einmal +10 % Ziel-Chance und eine goldene Flagge auf der Karte' },
];
export const MAX_RANK = RANKS.length - 1;

export function rankOf(ruf: number): number {
  let r = 0;
  for (let i = 1; i < RANKS.length; i++) if (ruf >= RANKS[i].ruf) r = i;
  return r;
}

/** Alle Rang-Vorteile als Zahlen (alles gedeckelt). */
export function rankPerks(ruf: number) {
  const r = rankOf(ruf);
  return {
    rank: r,
    bridgeTime: r >= 1 ? 0.85 : 1,
    cacheCogs: r >= 2 ? 1 : 0,
    goalChance: (r >= 3 ? 0.1 : 0) + (r >= 8 ? 0.1 : 0),
    goalMats: r >= 5 ? 1.5 : 1,
    startMats: r >= 6 ? { kristall: 2, zahnrad: 3 } : null,
    secureTime: r >= 7 ? 0.75 : 1,
    pocketReward: r >= 7 ? 1.2 : 1,
    flag: r >= 8,
  };
}

// ---------------- Ruf je Ereignis ----------------
export const RUF = {
  goal: { pilz: 8, ruine: 10, kristall: 8, lager: 14, grotte: 16, bohrturm: 20 } as Record<string, number>,
  pocket: 3,
  find: 1,
  found: 2,   // geortete Fundstelle
  bridge: 2,
};
export const goalRuf = (kind: string) => RUF.goal[kind] ?? 10;

/**
 * Spielstand laden: kaputte Werte abfangen. Runde 49: die alten Aufträge gibt es nicht mehr (jetzt Forscher-Reisen,
 * data/reisen.ts); was in offenen Aufträgen schon geschafft war, wird anteilig als Ruf gutgeschrieben.
 */
export function loadExpRank(d: unknown): ExpRank {
  const o = (d && typeof d === 'object' ? d : {}) as { ruf?: unknown; done?: unknown; quests?: unknown };
  let ruf = Math.max(0, Number(o.ruf) || 0);
  if (Array.isArray(o.quests)) for (const q of o.quests) {
    const need = Number(q?.need), part = need > 0 ? Math.min(1, Math.max(0, Number(q.have) || 0) / need) : 0;
    ruf += Math.round((Number(q?.ruf) || 0) * part);
  }
  return { ruf, done: Math.max(0, Math.floor(Number(o.done) || 0)) };
}
