// Rechnet aus Upgrades und Karten die aktuellen Spielwerte aus.
import type { GameState } from './state';
import { packCost } from './data/cards';

export interface Stats {
  krumel: number;        // normale Krümel
  bohr: number;
  saeger: number;
  spreng: number;
  magier: number;
  hammer: number;
  dmg: number;           // Schaden pro Biss (normaler Krümel)
  biteInterval: number;  // Sekunden
  speed: number;         // Pixel/s
  critChance: number;
  critMult: number;
  clickDmg: number;
  clickSplash: number;
  autoClicks: number;    // pro Sekunde
  clickFromDps: number;  // Anteil Schwarm-DPS pro Klick
  valueMult: number;
  goldChance: number;
  bombChance: number;
  shardChance: number;
  coreMult: number;
  chainChance: number;
  binMult: number;
  edgeMult: number;
  goldPegs: number;
  splitPegs: number;
  extraBall: number;
  shardBin: number;
  magnet: number;
  goldBall: number;
  bombBall: number;
  bounceBall: number;
  packDiscount: number;
  cardsPerPack: number;
  luck: number;
  offlineEff: number;
  offlineCapH: number;
  oreMult: number;
  dps: number;           // geschätzter Schwarm-Schaden pro Sekunde
}

export function computeStats(s: GameState): Stats {
  const L = (id: string) => s.upgrades[id] || 0;
  const C = (id: string) => s.cards[id] || 0;

  const krumel = 3 + L('more') + 2 * C('flink');
  const bohr = C('bohr');
  const saeger = C('saeger');
  const spreng = C('spreng');
  const magier = C('magier');
  const hammer = C('hammer');
  const total = krumel + bohr + saeger + spreng + magier + hammer;

  const dmg = Math.pow(1.25, L('teeth')) * (1 + 0.15 * C('diamant')) * (1 + 0.01 * L('swarm') * total);
  const biteInterval = Math.max(0.2, Math.pow(0.92, L('bite')));
  const critChance = Math.min(0.6, 0.02 * L('critc') + 0.02 * C('gluecksbiss'));
  const critMult = 2 + 0.5 * L('critm');
  const critAvg = 1 + critChance * (critMult - 1);
  const weighted = krumel + 3 * bohr + 3 * saeger + 5 * spreng + 6 * magier + 10 * hammer;
  const dps = (weighted * dmg * critAvg) / biteInterval;

  return {
    krumel, bohr, saeger, spreng, magier, hammer,
    dmg,
    biteInterval,
    speed: 55 * Math.pow(1.12, L('wings')),
    critChance,
    critMult,
    clickDmg: 3 * Math.pow(1.4, L('hammer')) * (1 + 0.5 * C('goldhammer')),
    clickSplash: L('shock'),
    autoClicks: 0.5 * L('auto'),
    clickFromDps: 0.02 * L('clickdps'),
    valueMult: Math.pow(1.25, L('veins')),
    goldChance: 0.01 * (L('goldblk') + C('goldblock')),
    bombChance: 0.01 * (L('bombblk') + C('bombenblock')),
    shardChance: 0.01 * (L('shardblk') + C('splitterblock')),
    coreMult: Math.pow(1.5, L('core')),
    chainChance: Math.min(0.8, 0.08 * C('kette')),
    binMult: Math.pow(1.2, L('bins')),
    edgeMult: 1 + 0.5 * L('edge'),
    goldPegs: L('goldpeg') + C('doppel'),
    splitPegs: L('splitpeg') + C('teiler'),
    extraBall: Math.min(0.9, 0.05 * L('extraball')),
    shardBin: 1 + L('shardbin'),
    magnet: C('magnet'),
    goldBall: Math.min(0.5, 0.03 * C('goldkugel')),
    bombBall: Math.min(0.5, 0.03 * C('bombenkugel')),
    bounceBall: Math.min(0.5, 0.05 * C('springkugel')),
    packDiscount: Math.pow(0.93, L('packcost')),
    cardsPerPack: 3 + L('bigpack'),
    luck: 0.15 * L('luck') + 0.2 * C('klee'),
    offlineEff: 0.5 + 0.1 * L('night') + 0.1 * C('eule'),
    offlineCapH: 4 + 2 * L('dreams'),
    oreMult: 1 + 0.5 * C('schatz'),
    dps,
  };
}

export function currentPackCost(s: GameState, st: Stats): number {
  return packCost(s.packsOpened + s.packs, st.packDiscount);
}
