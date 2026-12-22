// „Klug spielen“ in einem Schritt (wie tools/bot.ts --strat=klug, vereinfacht): Ziele abholen, Packs öffnen,
// bestes Upgrade pro Erz kaufen, Ultra- und Kern-Upgrades, Kernbruch. Genutzt vom Test-Menü (ui/debug.ts)
// und vom Schnellvorlauf (world/warp.ts).
import { payMats } from '../data/buildmats';
import { rankUpgrades, nextCost, totalScore } from '../data/advisor';
import { UPGRADE_BY_ID } from '../data/upgrades';
import { isUnlocked, AUTOMATIONS, autoUpCost, buyAutoLevel } from '../data/unlocks';
import { fuseAll } from '../data/fusion';
import { ULTRAS } from '../data/treasure';
import * as P from '../data/progress';
import * as W from '../data/welt';
import { openOnePack } from '../ui/packs';
import type { Game } from './game';

export interface AutoPlayOpts {
  /** Kernbruch selbst auslösen (Standard ja) */
  kern?: boolean;
  /** Weltenbruch selbst auslösen, sobald es geht (Standard nein; für Dauerläufe) */
  welt?: boolean;
  /** 0..1: so oft wird statt des besten ein zufälliges bezahlbares Upgrade gekauft (Spielweise „nicht ganz klug“) */
  noise?: number;
  /** Zufallsquelle für noise (Standard Math.random) */
  rng?: () => number;
}

/** Ein Schritt „klug spielen“. */
export function autoPlay(g: Game, opts: AutoPlayOpts = {}) {
  const s = g.s, rng = opts.rng ?? Math.random, noise = opts.noise ?? 0;
  g.markActive(); // wie der Bot: Reinschauen zählt als Eingabe (sonst trödeln die Krümel)
  // Einstiegs-Ziel „Klick ins Feld“ einmal erfüllen (sonst bleibt die Ziel-Kette dort stehen)
  if (s.totals.clicks === 0) { const ex = g.exposed(); if (ex.length) { g.build.toggleMark(ex[0]); s.totals.clicks++; } }
  P.claimGoals(s);
  g.dropAll();
  while (g.luck.quickTicket() !== null) { /* Lose aufrubbeln */ }
  if (g.luck.offer && !g.luck.offer.end && !g.luck.offer.flip) g.luck.take();
  for (let n = 0; s.packs > 0 && n < 50; n++) openOnePack(g);
  if (isUnlocked(s, 'fusion')) fuseAll(s);
  for (let n = 0; n < 200; n++) {
    const r = rankUpgrades(s, totalScore);
    let pick = r.find(a => a.gain > 0 && a.cost <= s.ore) ?? r.filter(a => a.cost <= s.ore * 0.02).sort((a, b) => a.cost - b.cost)[0];
    if (noise > 0 && rng() < noise) {
      const ok = r.filter(a => a.cost <= s.ore);
      if (ok.length) pick = ok[Math.floor(rng() * ok.length)];
    }
    if (!pick) break;
    const u = UPGRADE_BY_ID[pick.u.id], c = nextCost(s, u);
    if (!isFinite(c) || c > s.ore) break;
    payMats(s, u.id);
    s.ore -= c;
    s.upgrades[u.id] = (s.upgrades[u.id] || 0) + 1;
    g.refreshStats();
  }
  for (let n = 0; n < 100; n++) {
    const u = ULTRAS.filter(x => x.max === undefined || (s.ultraUps[x.id] || 0) < x.max).sort((a, b) => a.cost(s.ultraUps[a.id] || 0) - b.cost(s.ultraUps[b.id] || 0))[0];
    if (!u || u.cost(s.ultraUps[u.id] || 0) > s.ultra) break;
    s.ultra -= u.cost(s.ultraUps[u.id] || 0); s.ultraUps[u.id] = (s.ultraUps[u.id] || 0) + 1;
  }
  kernShop(s);
  g.refreshStats();
  if (opts.welt && W.canWeltenbruch(s)) {
    if (W.doWeltenbruch(s) > 0) {
      g.restartRun();
      for (;;) { // immer das billigste Welt-Upgrade
        const u = W.WELT_UPS.filter(x => W.weltUpOpen(s, x)).sort((a, b) => W.weltCost(W.weltLevel(s, a.id)) - W.weltCost(W.weltLevel(s, b.id)))[0];
        if (!u || !W.buyWeltUp(s, u.id)) break;
      }
      g.refreshStats();
    }
    return;
  }
  if (opts.kern !== false && P.canKernbruch(s) && (s.run.sec > 1800 || P.kernGain(s) > 2 * Math.max(5, s.kern.total))) {
    if (P.doKernbruch(s) > 0) { g.restartRun(); kernShop(s); g.refreshStats(); }
  }
}

/** Kernsplitter ausgeben: günstigstes Kern-Upgrade oder Automatik-Stufe. */
export function kernShop(s: Game['s']) {
  for (let n = 0; n < 100; n++) {
    const k = P.KERN_UPS.filter(x => (x.max === undefined || (s.kern.ups[x.id] || 0) < x.max) && P.kernUpOpen(s, x)).sort((a, b) => a.cost(s.kern.ups[a.id] || 0) - b.cost(s.kern.ups[b.id] || 0))[0];
    let ac = Infinity, aid = '';
    for (const a of AUTOMATIONS) { const c = autoUpCost(s, a.id); if (c < ac) { ac = c; aid = a.id; } }
    const kc = k ? k.cost(s.kern.ups[k.id] || 0) : Infinity;
    if (ac < kc && ac <= s.kern.shards) { buyAutoLevel(s, aid); continue; }
    if (!k || kc > s.kern.shards) break;
    s.kern.shards -= kc; s.kern.ups[k.id] = (s.kern.ups[k.id] || 0) + 1;
  }
}
