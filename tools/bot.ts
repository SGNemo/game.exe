// Balancing-Bot: spielt das echte Spiel ohne Bildschirm sehr schnell, mit wählbarer Spielweise
// (klug, billig, zufällig, faul, ahnungslos, einseitig, Dauerklicker ...). Findet Abstürze, kaputte Zahlen
// (NaN, negatives Erz), Stillstand (Hardstuck) und misst die Spielzeit bis zu Meilensteinen und 100 %.
//
// Aufruf:  npm run bot -- [--strat=klug] [--hours=30] [--seed=1] [--out=verlauf.txt] [--json] [--quiet] [--stopkern] [--full] [--detail]
//          [--start=mid:2 | --start=stand.json]   (ab Test-Szenario, src/data/scenarios.ts, oder ab Spielstand-Datei)
//          [--saveat=early,mid,… --savedir=ordner --stopsaved]   (unterwegs Szenarien speichern, tools/szenario-cache.ts)
//          (--stopkern: nach dem 1. Kernbruch aufhören, --full: nach 100 % weiterspielen, --detail: jeden Kauf und Tipp zeigen)
// Alle Spielweisen parallel mit Bericht: npm run bot:alle -- [Stunden] [Läufe je Spielweise]
// Umgebung: DT=Schrittweite (Standard 1/30 s), STUCK_MIN=Minuten ohne Fortschritt bis „Hardstuck“ (Standard 30)

// ---------- Argumente ----------
const arg = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const flag = (k: string) => process.argv.includes(`--${k}`);
const STRAT = arg('strat', 'klug');
const HOURS = Number(arg('hours', '30'));
const SEED = Number(arg('seed', '1'));
const JSON_OUT = flag('json');
const QUIET = flag('quiet') || JSON_OUT;
const DT = Number(arg('dt', '') || process.env.DT || 1 / 30); // Schrittweite in s (Turbo: 0.1–0.25)
const STUCK_MIN = Number(process.env.STUCK_MIN || 30);

// ---------- Zufall mit Startwert (vor dem Laden des Spiels, das Math.random beim Import merkt) ----------
let seed = (SEED * 2654435761) >>> 0 || 1;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rand = Math.random;

// ---------- Feste Uhr (Runde 47: gleiche Saat = genau gleicher Lauf) ----------
// Tagesaufgaben, Tagesstern und Uhrzeit-Erfolge hängen am Datum. Der Bot spielt immer an demselben Mittwochmittag
// (BOT_DATUM=2026-11-07T01:00 stellt eine andere Uhr, BOT_DATUM=echt nimmt die echte). Rechenzeit misst uhr().
const EchtesDatum = globalThis.Date;
const uhr = performance.now.bind(performance);
if (process.env.BOT_DATUM !== 'echt') {
  const fest = EchtesDatum.parse(process.env.BOT_DATUM || '2026-11-04T12:00:00');
  globalThis.Date = class extends EchtesDatum {
    constructor(...a: any[]) { if (a.length) super(...(a as [number])); else super(fest); }
    static now() { return fest; }
  } as DateConstructor;
}

// ---------- Browser-Ersatz ----------
const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? '1', setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; }, key: () => null, length: 0 };
(globalThis as any).window = globalThis;
for (const k of ['STEP', 'OVERCAP', 'REACH', 'HPG', 'HPZ', 'OREEXP', 'PW', 'PR', 'PD', 'KSTEP', 'SCHLANK', 'RH', 'BALLRATE']) if (process.env[k]) (globalThis as any)['SIM_' + k] = k === 'HPZ' ? process.env[k] : Number(process.env[k]);

const { newState, serialize } = await import('../src/state');
const { writeFileSync, readFileSync, existsSync, mkdirSync } = await import('node:fs');
const { gunzipSync } = await import('node:zlib');
const { createHash } = await import('node:crypto');
{ // Töne aus: sie bremsen sich nach der echten Uhr und würfeln mit, dieselbe Saat gab deshalb jedes Mal einen anderen Lauf
  const X = await import('../src/sfx');
  if (X.disableSfx) X.disableSfx(); else performance.now = () => 0; // alter Code (Vergleich): Uhr anhalten hilft genauso
}
const { checkChallenge } = await import('../src/data/challenges');
const { Game } = await import('../src/world/game');
const U = await import('../src/data/upgrades');
const { payMats } = await import('../src/data/buildmats');
const { openOnePack } = await import('../src/ui/packs');
const { fuseAll } = await import('../src/data/fusion');
const { isUnlocked, AUTOMATIONS, autoUpCost, buyAutoLevel } = await import('../src/data/unlocks');
const { fmt, fmtTime } = await import('../src/format');
const P = await import('../src/data/progress');
const W = await import('../src/data/welt');
const { ULTRAS } = await import('../src/data/treasure');
const { rankUpgrades, nextCost, totalScore } = await import('../src/data/advisor');
const { stuckHint } = await import('../src/data/hints');
const { completion, completionParts } = await import('../src/data/completion');
const { computeOffline } = await import('../src/state');
const { checkAchievements } = await import('../src/data/achievements');
const { ORTE } = await import('../src/data/stollenkarte');

type Game = InstanceType<typeof Game>;
type S = ReturnType<typeof newState>;

// ---------- Spielweisen ----------
type BuyMode = 'klug' | 'billig' | 'zufall' | 'geizig' | 'tipp' | { groups: string[] };
interface Strat {
  desc: string;
  /** Sekunden zwischen zwei Mal Reinschauen (t = Spielzeit) */
  every: (t: number) => number;
  /** Klicks pro Sekunde, während man zuschaut (t = Spielzeit) */
  clicks: (t: number) => number;
  drop: boolean;           // drückt „Einwerfen“
  packs: boolean | 'tipp'; // öffnet Packs (oder nur, wenn der Tipp es sagt)
  buy: BuyMode;
  kern: 'klug' | 'sofort' | 'tipp' | 'nie';
  kernTree: boolean;       // kauft Kern-Upgrades
  ultra: boolean;          // gibt Ultra-Punkte aus
  /** Spiel-Sitzungen: so viele Sekunden aktiv, dann so lange weg (Spiel läuft weiter oder ist zu = offline) */
  session?: { active: number; away: number; offline: boolean; /** erste Sitzung länger (s) */ first?: number };
  /** Runde 53: '1' löst von Hand aus, was man selbst auslösen kann, '0' klickt nie (wie HAND, das geht vor) */
  hand?: '0' | '1';
}
const KRUMEL_TAB = ['Krümel', 'Spezial-Krümel', 'Bauen', 'Monster', 'Klicken', 'Feld', 'Powerups'];
const PLINKO_TAB = ['Nagelbrett', 'Glücksspiel'];
const early = (a: number, b: number) => (t: number) => (t < 600 ? a : b);
const STRATS: Record<string, Strat> = {
  klug: { desc: 'schaut jede Minute rein, kauft das Upgrade mit dem meisten Zuwachs pro Erz', every: early(10, 60), clicks: early(2, 0), drop: true, packs: true, buy: 'klug', kern: 'klug', kernTree: true, ultra: true },
  billig: { desc: 'kauft immer das billigste Upgrade', every: early(15, 120), clicks: early(1, 0), drop: true, packs: true, buy: 'billig', kern: 'klug', kernTree: true, ultra: true },
  zufall: { desc: 'kauft zufällige Upgrades, die es sich leisten kann', every: early(20, 90), clicks: early(1, 0), drop: true, packs: true, buy: 'zufall', kern: 'sofort', kernTree: true, ultra: true },
  geizig: { desc: 'kauft nur, wenn es das Zehnfache hat (spart ewig)', every: early(30, 300), clicks: () => 0, drop: true, packs: true, buy: 'geizig', kern: 'klug', kernTree: true, ultra: false },
  faul: { desc: 'schaut nur alle 20 Minuten rein, klickt nie', every: early(120, 1200), clicks: () => 0, drop: true, packs: true, buy: 'billig', kern: 'sofort', kernTree: true, ultra: false },
  ahnungslos: { desc: 'alle 30 Min, wirft nie selbst ein, tut nur, was der Tipp sagt (+1 billiges Upgrade)', every: early(300, 1800), clicks: () => 0, drop: false, packs: 'tipp', buy: 'tipp', kern: 'tipp', kernTree: true, ultra: false },
  nurkruemel: { desc: 'kauft nur im Krümel-Reiter', every: early(15, 120), clicks: early(1, 0), drop: true, packs: true, buy: { groups: KRUMEL_TAB }, kern: 'klug', kernTree: true, ultra: true },
  nurplinko: { desc: 'kauft nur Plinko-Upgrades (und Krümel nur, wenn nichts anderes geht)', every: early(15, 120), clicks: early(1, 0), drop: true, packs: true, buy: { groups: PLINKO_TAB }, kern: 'klug', kernTree: true, ultra: true },
  klicker: { desc: 'klickt ständig (6/s), schaut alle 10 s rein', every: () => 10, clicks: () => 6, drop: true, packs: true, buy: 'klug', kern: 'klug', kernTree: true, ultra: true },
  pendler: { desc: '30 Min aktiv (jede Minute), dann 2,5 h weg, Spiel läuft weiter', every: () => 60, clicks: () => 0, drop: true, packs: true, buy: 'billig', kern: 'klug', kernTree: true, ultra: true, session: { active: 1800, away: 9000, offline: false } },
  oft: { desc: 'jede Stunde 10 Min reinschauen, Spiel läuft weiter', every: () => 60, clicks: () => 0, drop: true, packs: true, buy: 'billig', kern: 'klug', kernTree: true, ultra: true, session: { active: 600, away: 3000, offline: false } },
  feierabend: { desc: '45 Min aktiv, dann 8 h zu (offline)', every: () => 60, clicks: () => 0, drop: true, packs: true, buy: 'billig', kern: 'klug', kernTree: true, ultra: true, session: { active: 2700, away: 28800, offline: true } },
  nopacks: { desc: 'öffnet nie Packs', every: early(15, 120), clicks: early(1, 0), drop: true, packs: false, buy: 'billig', kern: 'klug', kernTree: true, ultra: true },
};
// Runde 53 (Wunsch der Person: aktiv etwas schneller als nebenbei, nur wer fast nie da ist, deutlich langsamer).
// Alle drei kaufen gleich gut, damit nur das Dabeisein zählt.
Object.assign(STRATS, {
  aktiv: { desc: 'sitzt davor: schaut jede Minute rein und löst alles von Hand aus', every: early(10, 60), clicks: early(2, 0), drop: true, packs: true, buy: 'klug', kern: 'klug', kernTree: true, ultra: true, hand: '1' },
  nebenbei: { desc: 'Spiel läuft nebenher, schaut alle 15 Minuten kurz rein, löst nichts von Hand aus', every: early(20, 900), clicks: early(1, 0), drop: true, packs: true, buy: 'klug', kern: 'klug', kernTree: true, ultra: true, hand: '0' },
  frust: { desc: 'wie aktiv, macht aber nach 1 h immer 45 Minuten Spiel und 4 h Pause (Spiel zu)', every: early(10, 60), clicks: early(2, 0), drop: true, packs: true, buy: 'klug', kern: 'klug', kernTree: true, ultra: true, hand: '1', session: { active: 2700, away: 14400, offline: true, first: 3900 } },
  selten: { desc: 'Spiel läuft, schaut nur alle 3 Stunden für 5 Minuten rein', every: early(20, 60), clicks: early(1, 0), drop: true, packs: true, buy: 'klug', kern: 'klug', kernTree: true, ultra: true, hand: '0', session: { active: 300, away: 10500, offline: false, first: 1800 } },
} satisfies Record<string, Strat>);
const strat = STRATS[STRAT];
if (!strat) { console.error(`Unbekannte Strategie ${STRAT}. Möglich: ${Object.keys(STRATS).join(', ')}`); process.exit(2); }

// ---------- Spiel ----------
// --start=mid:2 (Test-Szenario, wird bei Bedarf erst erspielt und zwischengespeichert) oder --start=datei.json
const START = arg('start', '');
const { deserialize } = await import('../src/state');
const SC = await import('../src/data/scenarios');
async function loadStart(): Promise<S> {
  let file = START;
  const ps = SC.parseScenario(START);
  if (ps) {
    const C = await import('./szenario-cache');
    // fertige Start-Spielstände aus dem Repo; mit --frisch (oder ohne passenden) vom aktuellen Code erspielt
    const fest = C.festDatei(ps.sc.id, ps.seed), nimmFest = !flag('frisch') && existsSync(fest);
    file = nimmFest ? fest : C.scenarioFile(ps.sc.id, ps.seed);
    if (!existsSync(file)) await C.buildScenarios([ps.sc.id], [ps.seed], { log: m => process.stderr.write(m + '\n') });
    if (!existsSync(file)) { console.error(`Szenario ${START} wurde im Bot-Lauf nicht erreicht (höchstens ${ps.sc.maxHours} h).`); process.exit(3); }
  }
  const st = deserialize(file.endsWith('.gz') ? gunzipSync(readFileSync(file)).toString('utf8') : readFileSync(file, 'utf8'));
  if (!st) { console.error(`Spielstand ${file} lässt sich nicht laden.`); process.exit(3); }
  st.lastSave = Date.now();
  return st;
}
const s: S = START ? await loadStart() : newState();
const start0 = { gems: s.gemsTotal || 0, depth: s.run.maxDepth, best: Math.max(s.kern.best, s.totals.maxDepth), kern: s.kern.count, lvl: s.xp.lvl, playSec: s.totals.playSec };
// PACKSRC=1: zählt, woher Packs kommen (Aufrufer-Stelle), Ausgabe am Ende
const packSrc: Record<string, number> = {};
if (process.env.PACKSRC) {
  let packs = s.packs;
  Object.defineProperty(s, 'packs', {
    get: () => packs, enumerable: true, configurable: true,
    set: (v: number) => {
      if (v > packs) {
        const line = (new Error().stack || '').split('\n')[2] || '?';
        const key = (line.match(/src\/[^)]+?:\d+/) || [line.trim()])[0];
        packSrc[key] = (packSrc[key] || 0) + (v - packs);
      }
      packs = v;
    },
  });
}
const g: Game = new Game(s);
if (process.env.NOPORTAL) g.portals.off = true; // Messen: Spiel ohne Krümel-Portale
const curioSeen = new Set<string>(Object.keys(s.curio.found));
const shardSrc: Record<string, number> = {};
if (process.env.PACKSRC) {
  const orig = g.addShards.bind(g);
  (g as any).addShards = (n: number, ...rest: any[]) => {
    const line = (new Error().stack || '').split('\n')[2] || '?';
    const key = (line.match(/src\/[^)]+?:\d+/) || [line.trim()])[0];
    shardSrc[key] = (shardSrc[key] || 0) + n / Math.max(1, (globalThis as any).__packCostNow || 1);
    return orig(n, ...rest);
  };
}
g.viewW = 1280; g.viewH = 800;
// Ohne Bildschirm: Optik (Partikel, Schwebe-Texte, Kamera, Stimmen) aus. --optik schaltet sie zum Vergleichen wieder an.
if (!flag('optik')) { g.headless = true; const { FX } = await import('../src/world/fx'); FX.cap = 0; FX.count = 0; }
// HAND=1 (Runde 51, Messen): spielt, was man selbst auslösen kann, mit der Stärke „von Hand“ (Geode, Klangsteine,
// Grabwurm, Weltenkraft, Reise-Kisten, Wunschbrunnen, Powerups, Sternenstaub, Festgeschenk, Monster, Bitten).
// CPS=0: ohne das Markieren von Blöcken (sonst 1 Klick je Sekunde auf einen zufälligen Block).
// HAND=0: niemand klickt, nur die Bitten zahlen sich von selbst aus (im Bot laufen sie sonst gar nicht). Ohne HAND bleibt der Bot, wie er ist.
const HAND = process.env.HAND ?? strat.hand ?? '';
let handTick: (dt: number) => void = () => {};
if (HAND) {
  const { GAP_MIN, GAP_MAX, ERRAND_HAND_SECS, ERRAND_ORE_SECS } = await import('../src/data/errands');
  const { idleWish } = await import('../src/data/wishwell');
  const { FEST_SPOT } = await import('../src/world/festdeco');
  const { GROUND_Y } = await import('../src/world/layout');
  const own = HAND === '1', G = g as any;
  if (own) {
    const force = (o: any, name: string, pos: number) => { const f = o[name].bind(o); o[name] = (...a: any[]) => { while (a.length <= pos) a.push(undefined); a[pos] = true; return f(...a); }; };
    force(G.geode, 'take', 2);
    force(G.wurm, 'dig', 1);
    force(G.regel, 'kraft', 0);
    force(G.expedition.reisen, 'zahle', 1);
    G.regel.inSight = () => true;
    G.gaeste.vonHand = true; // Runde 54: Schatzkiste, Knackkugel, Echo
    const place = G.klang.selfPlace.bind(G.klang);
    G.klang.selfPlace = () => { place(); G.klang.self = false; };
  }
  let bitte = 0, sek = 0, klick = 0;
  handTick = dt => {
    if (isUnlocked(s, 'dorf') && (bitte += dt) >= (GAP_MIN + GAP_MAX) / 2) {
      bitte -= (GAP_MIN + GAP_MAX) / 2;
      g.addOre(s.oreRate * (own ? ERRAND_HAND_SECS : ERRAND_ORE_SECS), 0, 0, true);
    }
    if (!own || (sek += dt) < 1) return;
    sek -= 1;
    // Runde 53: alle 5 s ein sinnvoller Klick ins Feld: der härteste freie Block, den ein Krümel schafft
    if (strat.hand && ++klick % 5 === 0 && g.field.marks.length < g.st.build.marks) {
      let best = -1, hp = 0;
      for (const i of g.exposed()) {
        const h = g.field.effHp(i);
        if (h > hp && !g.field.marks.includes(g.field.anchor(i)) && g.krumel.some(k => !g.tooHard(i, k))) { best = i; hp = h; }
      }
      if (best >= 0) { G.build.toggleMark(best); s.totals.clicks++; }
    }
    if (strat.hand) G.klopf?.triff(); // schlanke Fassung: weiche Stelle
    for (const p of G.rewards.powers) if (p.life > 0) G.rewards.click(p.x, p.y);
    for (const q of [...G.weather.stars]) if (q.land >= 0 && q.life > 0) G.weather.click(q.x, q.y);
    for (const m of G.monsters.awake().slice(0, 2)) G.monsters.click(m.x, m.y - (m.welt ? 8 : 0));
    const life = G.village.life, f = life.fest;
    if (f) life.click(f.x + FEST_SPOT.gift, GROUND_Y + life.giftY() - 5);
    const T = s.village as any;
    if (G.village.well.built() && T.wishN > 0) G.village.well.make(idleWish(undefined, T.wishes || 0), true);
  };
}
// NOSPRING=1: ohne Kugel-Quelle (zum Vergleichen)
if (process.env.ORT) { const o = ORTE.find(q => q.id === process.env.ORT) ?? null; (g as any).nextOrt = () => o; } // Messen: immer dieselbe Gegend der Stollenkarte
if (process.env.NOSPRING) (g as any).updateSpring = function (this: any, dt: number) { this.updateStall(dt); };
let t = 0;
const OUT = arg('out', '');
const outLines: string[] = [];
const log = (m: string) => { const l = `${fmtTime(t).padEnd(16)} ${m}`; if (OUT) outLines.push(l); if (!QUIET) console.log(l); };

// ---------- Kaufen ----------
const DETAIL = flag('detail');
const bought: Record<string, number> = {};
function note(id: string | null) { if (id) bought[id] = (bought[id] || 0) + 1; return id; }
function buyLevel(id: string): boolean {
  const u = U.UPGRADE_BY_ID[id];
  const c = nextCost(s, u);
  if (!isFinite(c) || c > s.ore) return false;
  payMats(s, id); // Runde 12: Baumaterial (nextCost prüft schon, ob es reicht)
  s.ore -= c;
  s.upgrades[id] = (s.upgrades[id] || 0) + 1;
  note(id);
  return true;
}
function buyIn(groups: string[]): boolean {
  let best: string | null = null, bc = Infinity;
  for (const u of U.UPGRADES) {
    if (!groups.includes(u.group)) continue;
    const c = nextCost(s, u);
    if (c < bc) { bc = c; best = u.id; }
  }
  return !!best && buyLevel(best);
}
function shop(): number {
  let n = 0;
  const m = strat.buy;
  if (m === 'billig') { while (n < 400 && note(U.buyCheapest(s))) n++; }
  else if (m === 'geizig') {
    for (; n < 400; n++) {
      const all = U.UPGRADES.map(u => ({ u, c: nextCost(s, u) })).filter(x => isFinite(x.c)).sort((a, b) => a.c - b.c);
      if (!all.length || all[0].c * 10 > s.ore) break;
      buyLevel(all[0].u.id);
    }
  } else if (m === 'zufall') {
    for (let tries = 0; tries < 60 && s.ore > 0; tries++) {
      const ok = U.UPGRADES.filter(u => nextCost(s, u) <= s.ore);
      if (!ok.length) break;
      if (buyLevel(ok[Math.floor(rand() * ok.length)].id)) n++;
      if (rand() < 0.15) break;
    }
  } else if (m === 'klug') {
    // bestes Verhältnis Zuwachs/Kosten; Kleinkram (unter 2 % des Erzes) nebenbei
    for (; n < 200; n++) {
      const r = rankUpgrades(s, totalScore);
      const pick = r.find(a => a.gain > 0 && a.cost <= s.ore);
      const best = r.find(a => a.gain > 0);
      if (pick && best && pick !== best && best.cost <= s.ore * 4) { /* auf das Beste sparen, wenn es bald geht */
        const small = r.find(a => a.cost <= s.ore * 0.02);
        if (!small || !buyLevel(small.u.id)) break;
        continue;
      }
      if (pick && buyLevel(pick.u.id)) { g.refreshStats(); continue; }
      const small = r.filter(a => a.cost <= s.ore * 0.02).sort((a, b) => a.cost - b.cost)[0];
      if (small && buyLevel(small.u.id)) continue;
      break;
    }
  } else if (m === 'tipp') {
    if (note(U.buyCheapest(s))) n++;
  } else {
    while (n < 400 && buyIn(m.groups)) n++;
    if (!n) while (n < 400 && note(U.buyCheapest(s))) n++; // nichts mehr im Lieblings-Reiter: dann eben billig
  }
  if (n) g.refreshStats();
  return n;
}
// ---------- Schlanke Fassung (SCHLANK=1): Werkbank ----------
// BANK=denker: ein Werkzeug je Aufgabe, Stufen bündeln, vor jeder Decke auf ihre Schwäche umrüsten.
// BANK=planlos: nimmt, was als Erstes da ist, verteilt Stufen reihum und fasst die Plätze nie wieder an. BANK=nie: öffnet sie nie.
const S = (process.env.SCHLANK ? await import('../src/data/schlank') : null)!; // nur dann, damit der alte Code beim Vergleich ohne die Datei läuft
const BANK = process.env.BANK || (strat.buy === 'klug' ? 'denker' : 'planlos');
let bankI = 0, bankLog = '';
function await_bank() {
  if (!S.bankOffen(s) || BANK === 'nie') return;
  const b = S.bankOf(s), da = S.WERKZEUGE.filter(w => S.werkzeugDa(s, w)), n = S.plaetze(S.deckenDurch(s.run.maxDepth), b);
  if (BANK === 'planlos') {
    for (const w of da) if (b.eq.length < n) S.einspannen(s, w.id);
    for (let leer = 0; leer < da.length;) leer = S.stufeKaufen(s, da[bankI++ % da.length].id) ? 0 : leer + 1;
  } else {
    const k = S.deckenDurch(s.run.maxDepth), t = S.schwaechen(b, k)[0], f = g.field;
    let band = 0, rest = 0;
    for (let i = 0; i < f.hp.length; i++) if (f.isAlive(i) && !f.solid[i]) { if (f.decke(i) >= 0) band++; else rest++; }
    const vorDecke = band > 0 && rest < band * 2;
    const grab = da.filter(w => w.art === 'Graben'), erz = da.filter(w => w.art === 'Erz');
    // Haupt-Sorte: die Schwäche der nächsten Decke; nach jeder Decke neu ordnen (einschmelzen)
    const passt = [...da.filter(w => w.tag === t)].sort((x, y) => Number(y.art === 'Graben') - Number(x.art === 'Graben'));
    if (S.kannSchmelzen(s) && bankLog !== t) S.einschmelzen(s);
    bankLog = t;
    const want = vorDecke ? [...passt, ...grab, ...da] : [passt[0], ...(n > 1 ? erz.filter(w => w.tag === t).concat(erz) : []).slice(0, Math.max(1, n - 2)), ...passt, ...grab, ...da];
    b.eq = [...new Set(want.filter(Boolean).map(w => w.id))].slice(0, n);
    const lead = b.eq.filter(id => S.WERKZEUG_BY_ID[id].tag === t);
    while (b.frei > 0 || S.stufenPreis(b) <= s.ore * 0.6) { const id = (lead.length ? lead : b.eq).sort((x, y) => (b.lv[x] || 0) - (b.lv[y] || 0))[0]; if (!S.gratisDarf(b, id) && S.stufenPreis(b) > s.ore * 0.6) break; if (!S.stufeKaufen(s, id)) break; }
    for (const id of b.eq) while (S.gratisDarf(b, id) && S.stufeKaufen(s, id)); // was übrig ist, zieht die anderen nach
  }
  g.refreshStats();
}
// TAKT=1: alles, was der Spieler merkt (Meldungen, Schriftzüge, Freischaltungen, neue Karten, Schaden ×1,5), mit Uhrzeit nach stderr
if (process.env.TAKT) {
  const tk = (art: string, m: string) => console.error(`TAKT\t${(t / 60).toFixed(1)}\t${s.kern.count + 1}\t${art}\t${m}`);
  const toast = g.rewards.toast.bind(g.rewards);
  g.rewards.toast = (o: any) => { if (!o.quiet) tk('meldung', `${o.text} | ${o.sub ?? ''}`); toast(o); };
  for (const f of ['banner', 'splash']) { let v: any = (g as any)[f]; Object.defineProperty(g, f, { get: () => v, set: (n: any) => { v = n; if (n) tk(f, `${n.text} | ${n.sub ?? ''}`); } }); }
  let un = new Set(Object.keys(s.unlocked)), ka = new Set(Object.keys(s.cards)), d = 0, up = new Set(Object.keys(s.upgrades)), next = 0, et = '', kv = '';
  const upd = g.update.bind(g);
  g.update = (dt: number) => {
    upd(dt);
    if (process.env.KURVE && g.field.peak > 0) { const v = Math.floor((1 - g.field.leftShare) * 50) * 2, q = `${g.field.layer}:${v}`; if (q !== kv) { kv = q; tk('kurve', `${g.field.layer + 1}.${v} riss ${(s.run.bank?.riss ?? 0).toFixed(1)}`); } }
    const e = s.run.etappe, k = e && e.n ? `${e.l}:${e.n}` : ''; if (k !== et) { et = k; if (k && S?.fundEbene?.(s, g.field.depth0, P.kernDepth(s))) tk('fund', `Ebene ${e!.l + 1} Marke ${e!.n}`); }
    if (t < next) return;
    next = t + 15;
    for (const k of Object.keys(s.unlocked)) if (!un.has(k)) { un.add(k); tk('frei', k); }
    for (const k of Object.keys(s.cards)) if (!ka.has(k)) { ka.add(k); tk('karte', k); }
    for (const k of Object.keys(s.upgrades)) if (!up.has(k)) { up.add(k); tk('kauf1', k); }
    if (g.st.dps > d * 1.5 || g.st.dps < d / 3) { if (g.st.dps > d) tk('schaden', `x${(g.st.dps / (d || 1)).toFixed(1)}`); d = g.st.dps; }
  };
}
let deckN = 0;
function deckeLog() {
  const d = S.deckenDurch(s.run.maxDepth);
  while (deckN < d) { const b = S.bankOf(s); console.log(`DECKE ${++deckN} nach ${(t / 60).toFixed(1)} min | gespielt ${(s.totals.playSec / 60).toFixed(0)} | Erz ges. ${fmt(s.totals.ore)} | Stufen ${b.n} | ${b.eq.map(i => i + (b.lv[i] || 0)).join(' ')} | Käufe ${Object.values(bought).reduce((a, v) => a + v, 0)} | Dmg ${fmt(g.st.dmg)} Krümel ${g.crewSize()}`); }
}
function kernShop() {
  for (;;) {
    let best: any = null, bc = Infinity;
    for (const u of P.KERN_UPS) {
      const l = s.kern.ups[u.id] || 0;
      if (u.max !== undefined && l >= u.max) continue;
      if (!P.kernUpOpen(s, u)) continue; // Runde 9: Tiefer Kern erst ab bestimmten Kernbrüchen
      if (u.cost(l) < bc) { bc = u.cost(l); best = u; }
    }
    // Runde 8: Automatik-Stufen mitbedenken (billigstes zuerst)
    let ac = Infinity, aid = '';
    for (const a of AUTOMATIONS) { const c = autoUpCost(s, a.id); if (c < ac) { ac = c; aid = a.id; } }
    if (ac < bc && ac <= s.kern.shards) { buyAutoLevel(s, aid); continue; }
    if (!best || bc > s.kern.shards) break;
    s.kern.shards -= bc; s.kern.ups[best.id] = (s.kern.ups[best.id] || 0) + 1;
  }
  g.refreshStats();
}
function ultraShop() {
  for (;;) {
    let best: any = null, bc = Infinity;
    for (const u of ULTRAS) {
      const l = s.ultraUps[u.id] || 0;
      if (u.max !== undefined && l >= u.max) continue;
      if (u.cost(l) < bc) { bc = u.cost(l); best = u; }
    }
    if (!best || bc > s.ultra) break;
    s.ultra -= bc; s.ultraUps[best.id] = (s.ultraUps[best.id] || 0) + 1;
  }
  g.refreshStats();
}
/** Runde 8: CHAL=stein (o. ä.) spielt jeden Lauf nach dem 1. Kernbruch mit diesem schweren Thema (Regel-Id). */
function chalLog() {
  if (!s.chal?.cur) return;
  const r = checkChallenge(s);
  if (r.length) log(`Schweres Thema ${s.chal.cur}: Stufe ${s.chal.tier} (${s.run.maxDepth} m)${r.some(x => x.first) ? ' – neue Belohnung' : ''}`);
}
function kernbruch(why: string) {
  chalLog();
  if (process.env.CHAL) s.chal.next = process.env.CHAL;
  const got = P.doKernbruch(s);
  if (S && got > 0 && S.urOffen(s)) { const w = S.urWahl(s), gut = ['platz', 'zwilling', 'erbe', 'gehoer', 'muerb', 'esse']; const id = BANK === 'denker' ? gut.find(i => w.some(x => x.id === i))! : w[0].id; S.urNehmen(s, id); bankLog = ''; console.log('GESCHENK ' + id); }
  if (S && got > 0) deckN = 0;
  if (S && got > 0 && S.traumOffen(s)) { // TRAUM=riese|…|keiner erzwingt einen Traum in jedem Lauf (Messen)
    const w = S.traumWahl(s), gut = HAND === '1' ? ['klopf', 'riese', 'stur', 'gewusel', 'teig', 'geschenk', 'lied', 'winter'] : ['winter', 'riese', 'gewusel', 'teig', 'geschenk', 'lied', 'stur', 'klopf'];
    const id = process.env.TRAUM || (BANK === 'denker' ? [...w].sort((a, b) => gut.indexOf(a[0].id) - gut.indexOf(b[0].id))[0] : w[0]).map(t => t.id).join('+');
    if (process.env.TRAUM) S.bankOf(s).traum = id; else S.traumNehmen(s, id);
    console.log('TRAUM ' + id);
  }
  if (got <= 0) return;
  g.restartRun();
  rateHist.length = 0; catchHist.length = 0; rateNext = t + 600; // neue Erz-Rate nach dem Kernbruch (ab 0) ist keine Explosion: 10 min Anlauf
  dugRun = 0;
  res.kernAt.push(Math.round(t));
  if (res.kernAt.length === 1) res.activeAt.k1 = Math.round(activeT);
  log(`*** KERNBRUCH #${s.kern.count} (${why}): +${got} Kernsplitter · Lauf ${fmtTime(lastKernT ? t - lastKernT : t)} · Rekord ${s.kern.best} m`);
  lastKernT = t;
}
/** --welt (Runde 47): bricht die Welt, sobald es geht (sonst spielt der Bot wie immer ohne Weltenbruch weiter). */
const WELT = flag('welt');
function weltShop() {
  for (;;) { // immer das billigste Welt-Upgrade
    const u = W.WELT_UPS.filter(x => W.weltUpOpen(s, x)).sort((a, b) => W.weltCost(W.weltLevel(s, a.id)) - W.weltCost(W.weltLevel(s, b.id)))[0];
    if (!u || !W.buyWeltUp(s, u.id)) break;
  }
  g.refreshStats();
}
function weltenbruch() {
  chalLog();
  const got = W.doWeltenbruch(s);
  if (got <= 0) return;
  g.restartRun();
  weltShop();
  rateHist.length = 0; catchHist.length = 0; rateNext = t + 600;
  dugRun = 0;
  res.kernAt.push(Math.round(t)); res.weltAt.push(Math.round(t));
  log(`*** WELTENBRUCH #${s.welt?.n} (Kernbruch ${s.kern.count}): +${got} Urkristalle · Lauf ${fmtTime(lastKernT ? t - lastKernT : t)}`);
  lastKernT = t;
}

// ---------- Messen ----------
interface Stuck { at: number; min: number; depth: number; layer: number; hardShare: number; ore: number; rate: number; hint: string; best: string }
const res = {
  activeAt: {} as Record<string, number>, // aktive Spielzeit (Sitzungen) bei Meilensteinen: 'k1' = 1. Kernbruch, 'p50' = 50 %
  active: 0,
  strat: STRAT, seed: SEED, hours: HOURS,
  depthAt: {} as Record<number, number>,
  pctAt: {} as Record<number, number>,
  kernAt: [] as number[],
  layerLog: [] as [number, number, number, number][], // Runde 51: jede Ebene: Zeit, Kernbrüche, Ebene, Tiefe oben
  weltAt: [] as number[], // Weltenbrüche (nur mit --welt)
  lvlAt: {} as Record<number, number>,     // Spieler-Level -> Spielzeit (s)
  unlockAt: {} as Record<string, number>,  // Freischaltung -> Spielzeit (s)
  stucks: [] as Stuck[],
  maxStallMin: 0,
  bugs: [] as string[],
  final: {} as Record<string, unknown>,
  speed: 0,
  start: START,
  /** Fingerabdruck des Spielstands am Ende: gleich = der ganze Lauf war gleich */
  fp: '',
  /** größter Anstieg der Erz-Rate in 10 min (×), wann und in welcher Tiefe */
  boom: 1, boomAt: 0, boomDepth: 0,
  /** am Ende: Offline-Erz pro Stunde im Verhältnis zur aktiven Erz-Rate (1 = gleich viel) */
  offline: 0,
  gemsPerH: 0,
  /** gegrabene Meter (alle Läufe zusammen) */
  dug: 0,
};
// Runde 17: feiner bis 140 m, damit man sieht, wann welche Tiefe kommt (Freischalt-Takt)
const DEPTHS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 130, 140, 200, 300, 400, 600, 800, 1000];
let lastKernT = 0, stuckOpen = false, lastLayer = -1, lastPh = -1, lastLog = 0;
const bug = (m: string) => { if (res.bugs.length < 30 && !res.bugs.includes(m)) { res.bugs.push(m); log('!!! BUG: ' + m); } };

function checkNumbers() {
  const nums: [string, number][] = [
    ['ore', s.ore], ['shards', s.shards], ['oreRate', s.oreRate], ['packs', s.packs], ['ultra', s.ultra],
    ['st.dps', g.st.dps], ['st.dmg', g.st.dmg], ['st.valueMult', g.st.valueMult], ['st.oreMult', g.st.oreMult],
    ['kern.shards', s.kern.shards], ['xp', s.xp.xp], ['maxDepth', s.run.maxDepth],
  ];
  for (const [k, v] of nums) {
    if (typeof v !== 'number' || Number.isNaN(v)) bug(`${k} ist NaN`);
    else if (!isFinite(v)) bug(`${k} ist unendlich`);
    else if (v < -1e-6 * Math.max(1, Math.abs(s.totals.ore))) bug(`${k} ist negativ (${v})`);
  }
  for (const [k, v] of Object.entries(s.upgrades)) if (!(v >= 0) || v !== Math.floor(v)) bug(`Upgrade ${k} hat Stufe ${v}`);
  // Runde 14: am Spielstart gibt es absichtlich noch keinen Krümel (erst „Mehr Krümel“ kaufen), das ist kein Fehler
  if (g.krumel.length === 0 && t > 5 && (s.upgrades.more || 0) > 0) bug('keine Krümel mehr da');
  if (g.balls.length > 3000) bug(`zu viele Kugeln (${g.balls.length})`);
  const hp = g.field.hp;
  for (let i = 0; i < hp.length; i += 7) if (Number.isNaN(hp[i])) { bug('Block-HP ist NaN'); break; }
}

let seenCollapses = 0;
function trackStall() {
  if (g.collapses > seenCollapses) { // Sicherheitsnetz griff: Hinweis auf einen Feld-Hänger
    seenCollapses = g.collapses;
    const msg = `Sicherheitsnetz: letzte Blöcke eingestürzt bei ${s.run.maxDepth} m (Ebene ${g.field.layer + 1})`;
    res.bugs.push(msg); log(`!!! ${msg}`);
  }
  const min = g.stallT / 60;
  res.maxStallMin = Math.max(res.maxStallMin, min);
  if (min >= STUCK_MIN && !stuckOpen) {
    stuckOpen = true;
    const h = stuckHint(s, g.st, g.stallInfo(), true);
    const r = rankUpgrades(s, totalScore).find(a => a.gain > 0);
    const st: Stuck = { at: Math.round(t), min: Math.round(min), depth: s.run.maxDepth, layer: g.field.layer, hardShare: +g.hardShare().toFixed(2), ore: s.ore, rate: s.oreRate, hint: h?.text ?? '-', best: r ? `${r.u.id} (${fmt(r.cost)})` : '-' };
    res.stucks.push(st);
    if (process.env.SAVESTALL && (st.hardShare < 0.5 || process.env.SAVEHARD)) { g.saveField(); writeFileSync(process.env.SAVESTALL.replace("%", `${STRAT}${arg("seed", "1")}`), serialize(s)); }
    log(`!!! STILLSTAND seit ${st.min} min bei ${st.depth} m (Ebene ${st.layer + 1}), zu hart ${Math.round(st.hardShare * 100)} %, Erz ${fmt(st.ore)}, Rate ${fmt(st.rate)}/s, bestes ${st.best}`);
    log(`    Tipp im Spiel: ${st.hint}`);
  }
  // Runde 41: echte Länge der Wand nachtragen (vorher stand dort immer der Schwellwert, z. B. 30 min)
  if (stuckOpen && res.stucks.length) { const last = res.stucks[res.stucks.length - 1]; last.min = Math.max(last.min, Math.round(min)); }
  if (min < 1) stuckOpen = false;
}

function track() {
  for (let l = 2; l <= s.xp.lvl; l++) if (res.lvlAt[l] === undefined) res.lvlAt[l] = Math.round(t);
  for (const id in s.unlocked) if (res.unlockAt[id] === undefined) res.unlockAt[id] = Math.round(t);
  for (const d of DEPTHS) if (res.depthAt[d] === undefined && Math.max(s.run.maxDepth, s.kern.best) >= d) res.depthAt[d] = Math.round(t);
  const pc = completion(s) * 100;
  for (const p of [10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100]) if (res.pctAt[p] === undefined && pc >= p - 1e-9) { res.pctAt[p] = Math.round(t); res.activeAt['p' + p] = Math.round(activeT); log(`=== ${p} % Spielfortschritt`); }
  const ph = P.phaseOf(s);
  if (ph !== lastPh) { lastPh = ph; log(`=== Phase: ${P.PHASES[ph].name}`); }
  if (g.field.layer !== lastLayer) {
    lastLayer = g.field.layer; res.layerLog.push([Math.round(t), s.kern.count, g.field.layer + 1, g.field.depth0]); log(`Ebene ${g.field.layer + 1} (${g.field.depth0} m) · ${line()}`);
    if (process.env.DIAG) {
      const st: any = g.st;
      log(`    dmg ${fmt(st.dmg)} biss ${fmt(st.biteInterval)} krit ${fmt(st.critMult)} reach ${fmt(st.hardReach)} val ${fmt(st.valueMult)} oreM ${fmt(st.oreMult)} bin ${fmt(st.binMult)} kern ${JSON.stringify(s.kern.ups)} zoo ${JSON.stringify(s.zoo.animals)}`);
        log(`DIAG teile ${Object.entries(st.dmgParts).filter(([, v]) => Math.abs((v as number) - 1) > 0.01).map(([k, v]) => k + ' ' + fmt(v as number)).join(' · ')}`);
      log(`    ups ${Object.entries(s.upgrades).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + v).join(' ')}`);
      log(`    cards ${Object.entries(s.cards).map(([k, v]) => k + ':' + v).join(' ')}`);
    }
  }
}
const line = () => `Tiefe ${s.run.maxDepth} m · Erz ${fmt(s.ore)} · Rate ${fmt(s.oreRate)}/s · DPS ${fmt(g.st.dps)} · Krümel ${g.krumel.length} · Holz ${fmt(s.mats.holz || 0)} · Stein ${fmt(s.mats.stein || 0)} · Packs ${s.packsOpened}+${s.packs} · Lv ${s.xp.lvl} · Gems ${s.gems}/${s.gemsTotal} (${Object.keys(s.ach).length} Erf.) · ${(completion(s) * 100).toFixed(1)} %`;

// ---------- Klumpen-Messung (CLUMP=1): wie dicht arbeiten die Krümel beieinander? ----------
const CLUMP = !!process.env.CLUMP;
let kugelE = 0, kugelNext = 0, kugelN = 0, kugelSp = 0, kugelSum = 0, kugelCnt = 0, kugelMax = 0;
let kcountNext = 0;
let clumpNext = 600;
const stackKinds: Record<string, number> = {};
const clump = { stack: 0, n: 0, near: 0, crowded: 0, same: 0, spread: 0, samples: 0, workers: 0, faces: 0 };
function sampleClump() {
  const f = g.field;
  const ws = g.krumel.filter(k => k.mode === 'work' && k.mining && k.target >= 0);
  if (ws.length < 6) return;
  const xs = ws.map(k => f.x(k.target)), ys = ws.map(k => f.y(k.target));
  for (let a = 0; a < ws.length; a++) {
    let near = 0, same = 0, stack = 0;
    for (let b = 0; b < ws.length; b++) {
      if (a === b) continue;
      if (ws[a].target === ws[b].target && ws[a].sx === ws[b].sx && ws[a].sy === ws[b].sy) { stack++; if (process.env.CLUMP === '2' && a < b) stackKinds[ws[a].kind + '+' + ws[b].kind + (ws[a].stubborn || ws[b].stubborn ? ' stur' : '')] = (stackKinds[ws[a].kind + '+' + ws[b].kind + (ws[a].stubborn || ws[b].stubborn ? ' stur' : '')] || 0) + 1; }
      const d = Math.max(Math.abs(xs[a] - xs[b]), Math.abs(ys[a] - ys[b]));
      if (d <= 1) near++;
      if (d === 0) same++;
    }
    clump.n++; clump.near += near; if (near >= 3) clump.crowded++; if (same) clump.same++; if (stack) clump.stack++;
  }
  // belegte Zellen-Spalten im Verhältnis zur Feldbreite
  clump.spread += new Set(xs).size / Math.min(f.cols, ws.length);
  clump.workers += ws.length;
  let faces = 0;
  for (let i = 0; i < f.hp.length; i++) if (f.isAlive(i) && f.exposed[i]) faces++;
  clump.faces += faces;
  clump.samples++;
}

// ---------- Hauptschleife ----------
// Szenarien unterwegs speichern (--saveat=alle oder Liste, --savedir=Ordner)
const SAVEAT = (() => { const v = arg('saveat', ''); if (!v) return []; return v === 'alle' ? SC.SCENARIOS.filter(x => !!x.welt === flag('welt')) : v.split(',').map(id => SC.SCENARIO_BY_ID[id]).filter(Boolean); })();
const SAVEDIR = arg('savedir', 'tools/szenarien/hand');
const savedAt = new Set<string>();
// Explosions-Messung: größter Anstieg der Erz-Rate in 10 Minuten (Stichprobe jede Minute)
const rateHist: number[] = [];
const catchHist: boolean[] = []; // Stichprobe lag noch unter der Rekordtiefe (Aufholen nach dem Kernbruch)
let rateNext = 0;
let dugRun = s.run.maxDepth;
function sampleRate() {
  // gegrabene Meter über alle Läufe (nach dem Kernbruch zählt der neue Lauf wieder ab 0)
  if (s.run.maxDepth > dugRun) { res.dug += s.run.maxDepth - dugRun; dugRun = s.run.maxDepth; }
  if (t < rateNext) return;
  rateNext = t + 60;
  rateHist.push(Math.max(1e-9, s.oreRate));
  if (process.env.BOOMLOG) log(`Rate ${fmt(s.oreRate)}/s bei ${s.run.maxDepth} m`);
  // Runde 15: bis 10 m über die alte Rekordtiefe zählt noch als Aufholen (dort holt der neue Lauf seine Stärke erst ein)
  catchHist.push(s.kern.count > 0 && s.run.maxDepth < (s.kern.best || 0) + 10);
  if (rateHist.length > 12) {
    // Runde 19: die Rate schwankt kurz stark (neue Ebene, Krümel unterwegs). Damit ein einzelner Einbruch keinen
    // Riesensprung vortäuscht: jetzt = Median der letzten 3 Minuten, vorher = Höchstwert um die Minute -10 (±2)
    const n = rateHist.length, h = rateHist;
    const now = [h[n - 1], h[n - 2], h[n - 3]].sort((a, b) => a - b)[1];
    const before = Math.max(...h.slice(Math.max(0, n - 13), n - 8));
    const r = now / Math.max(1e-9, before);
    // Runde 13: Aufholen nach dem Kernbruch (Rückenwind, Erinnerung) bis zur Rekordtiefe ist keine Explosion
    if (!catchHist.slice(Math.max(0, n - 13), n - 8).some(Boolean) && r > res.boom) { res.boom = r; res.boomAt = Math.round(t); res.boomDepth = s.run.maxDepth; }
  }
}
// ERFOLGE=1 (mit SCHLANK=1): wann welcher Erfolg kommt (data/erfolge.ts), am Ende die offenen mit Stand
const Erf = process.env.ERFOLGE && process.env.SCHLANK ? await import('../src/data/erfolge') : null;
let erfNext = 0;
const t0 = uhr();
let hing = 0; // Runde 53: längster Stillstand seit dem letzten Reinschauen (wer selten schaut, trifft sonst fast nie den Moment)
let next = 0, clickAcc = 0, activeT = 0, sessStart = 0, awayUntil = -1;
/** Schlanke Fassung: Pause wie in main.ts applyOffline (PAUSE=0 = ohne, zum Vergleich) */
function pauseSlim(sec: number) {
  if (process.env.PAUSE === '0') return;
  const weich = S.schlafBroeckeln(s, sec), risse = S.schlafRisse(s, sec);
  if (weich > 1) { s.totals.pausen = (s.totals.pausen || 0) + 1; g.forgetHard(); (g as any).klopf.warten(risse); console.log(`PAUSE bei ${s.run.maxDepth} m: ${weich.toFixed(1)}-mal weicher, ${risse} Risse`); }
}
let away = false, lastDiag = 0;
log(`Bot „${STRAT}“ (${strat.desc}), ${HOURS} h, Seed ${SEED}${START ? `, Start ${START} (${s.run.maxDepth} m, Kernbrüche ${s.kern.count}, Lv ${s.xp.lvl})` : ''}`);
try {
  while (t < HOURS * 3600) {
    const S = strat.session;
    if (S && !away && t >= sessStart + (sessStart === 0 ? S.first ?? S.active : S.active)) {
      if (S.offline) {
        // Spiel zu: Offline-Fortschritt wie beim Wiederkommen (main.ts applyOffline), Feld steht still
        s.lastSave = 0;
        const r = computeOffline(s, S.away * 1000, g.st.offlineCapH, g.st.offlineEff);
        s.ore += r.ore; s.totals.ore += r.ore; s.run.ore += r.ore; s.shards += r.shards; s.packs += r.giftPacks;
        s.mats.stein = (s.mats.stein || 0) + r.stein; s.mats.holz = (s.mats.holz || 0) + r.holz; // Runde 34: Werke
        if (process.env.SCHLANK) pauseSlim(r.seconds);
        log(`(offline ${fmtTime(S.away)}: +${fmt(r.ore)} Erz, +${r.giftPacks} Packs)`);
        t += S.away; sessStart = t; next = t;
        continue;
      }
      away = true; awayUntil = t + S.away;
    }
    if (away && t >= awayUntil) { away = false; sessStart = t; next = t; }
    g.update(DT);
    t += DT;
    if (CLUMP && t >= clumpNext) { clumpNext = t + 30; sampleClump(); }
    if (process.env.KUGELN) { kugelSum += g.balls.length; kugelCnt++; kugelMax = Math.max(kugelMax, g.balls.length); }
    if (process.env.KUGELN && t >= kugelNext) { // Runde 52: wie voll ist das Nagelbrett (Kugeln je s, auf dem Brett, Gewicht)
      const n = s.totals.balls, sp = g.spawnCount;
      if (kugelNext > 0) console.log(`KUGELN ${fmtTime(t)} t ${s.run.maxDepth}m kern ${s.kern.count} rollen/s ${((n - kugelN) / 300).toFixed(1)} erz ${fmt(s.totals.ore - kugelE)} neu/s ${((sp - kugelSp) / 300).toFixed(1)} brett ⌀${(kugelSum / Math.max(1, kugelCnt)).toFixed(0)} max ${kugelMax} rate ${fmt(s.oreRate)} splitter ${fmt(s.shards)}`);
      kugelNext = t + 300; kugelN = n; kugelSp = sp; kugelE = s.totals.ore; kugelSum = 0; kugelCnt = 0; kugelMax = 0;
    }
    if (process.env.KCOUNT && t >= kcountNext) { kcountNext = t + 1800; console.log(`KCOUNT ${fmtTime(t)} sichtbar ${g.krumel.length} zählt ${Math.round(g.krumel.reduce((a, k) => a + k.weight, 0))} tiefe ${s.run.maxDepth} kern ${s.kern.count}`); }
    if (process.env.SCHLANK) deckeLog();
    if (Erf && t >= erfNext) { erfNext = t + 5; for (const a of Erf.erfolgePruefen(s, g.crewSize())) console.log(`ERFOLG ${(t / 3600).toFixed(2)} h Kern ${s.kern.count} ${a.id} ${a.name}`); }
    hing = Math.max(hing, g.stallT);
    if (!away) activeT += DT;
    if (!away) handTick(DT);
    const cps = away || HAND === '0' ? 0 : HAND === '1' ? Number(process.env.CPS ?? (strat.hand ? 0 : 1)) : strat.clicks(t);
    if (cps > 0) {
      clickAcc += cps * DT;
      while (clickAcc >= 1) {
        clickAcc--;
        const ex = g.exposed();
        // Runde 5: Klicken schlägt nicht mehr zu, sondern markiert einen Block (Krümel graben dorthin)
        if (ex.length) { const i = ex[Math.floor(rand() * ex.length)]; if (!g.field.marks.includes(g.field.anchor(i))) { (g as any).build.toggleMark(i); s.totals.clicks++; } }
      }
    }
    if (t >= next) {
      next = t + strat.every(t);
      P.claimGoals(s); // passiert im Spiel von selbst (Ziel-Leiste)
      // Auch wer nie klickt, folgt dem Einstiegs-Ziel „Klick ins Feld“ einmal (sonst bleibt die ganze Ziel-Kette dort hängen)
      if (!away && s.totals.clicks === 0) { const ex = g.exposed(); if (ex.length) { (g as any).build.toggleMark(ex[0]); s.totals.clicks++; } }
      if (isUnlocked(s, 'erfolge')) checkAchievements({ s, krumel: g.krumel.length }); // im Spiel jede Sekunde (ui/achievements.ts), erst nach der Freischaltung
      if (away) { next = t + 60; checkNumbers(); trackStall(); track(); continue; }
      g.markActive(); // Runde 9: Reinschauen = Eingabe (dazwischen trödeln die Krümel, wenn es länger als AFK_AFTER dauert)
      let hint = stuckHint(s, g.st, g.stallInfo());
      if (strat.drop) g.dropAll();
      // Runde 7: Rubbellose aufrubbeln (wer Packs öffnet, rubbelt auch); Zocker verdoppeln immer
      if (strat.packs === true) while (g.luck.quickTicket() !== null) { /* weiter */ }
      if (g.luck.offer && !g.luck.offer.end && !g.luck.offer.flip) { if (strat.buy === 'zufall' || strat.clicks(t) > 3) g.luck.double(); else g.luck.take(); }
      if (strat.packs === true) while (s.packs > 0) openOnePack(g);
      // Runde 7: wer Packs öffnet, fusioniert auch (Knopf "Alle fusionieren" im Album)
      if (strat.packs === true && isUnlocked(s, 'fusion') && fuseAll(s).length) g.refreshStats();
      // Wer nur dem Tipp folgt: tut, was er sagt, bis er nichts mehr sagt (höchstens 30 Schritte)
      if (strat.buy === 'tipp') {
        for (let n = 0; n < 30 && hint; n++) {
          if (hint.kind === 'packs') while (s.packs > 0) openOnePack(g);
          else if (hint.kind === 'store') g.dropAll();
          else if (hint.kind === 'kern') break;
          else if (!hint.upgrade || !buyLevel(hint.upgrade)) break;
          g.refreshStats();
          hint = stuckHint(s, g.st, g.stallInfo());
        }
      }
      if (process.env.SCHLANK) await_bank();
      shop();
      if (strat.ultra) ultraShop();
      if (strat.kernTree) kernShop();
      if (P.canKernbruch(s)) {
        trackStall(); // Einsturz vor dem Kernbruch mit der alten Tiefe melden (sonst „bei 0 m“)
        const gain = P.kernGain(s);
        if (WELT && strat.kern !== 'nie' && W.canWeltenbruch(s)) weltenbruch();
        else if (strat.kern === 'sofort' && s.run.sec > 600) kernbruch('sofort');
        else if (strat.kern === 'klug' && (s.run.sec > 1800 || gain > 2 * Math.max(5, s.kern.total)) && (strat.hand ? hing : g.stallT) > 120) kernbruch('klug');
        else if (strat.kern === 'tipp' && hint?.kind === 'kern') kernbruch('Tipp');
      }
      if (DETAIL) {
        const b = Object.entries(bought).map(([id, n]) => `${U.UPGRADE_BY_ID[id]?.name ?? id}${n > 1 ? ' ×' + n : ''}`);
        if (b.length) log(`    kauft: ${b.join(', ')}`);
        for (const k in bought) delete bought[k];
        if (hint) log(`    Tipp im Spiel: ${hint.text}`);
      }
      hing = 0;
      chalLog();
      checkNumbers();
      trackStall();
      track();
      if (SAVEAT.length) {
        for (const sc of SAVEAT) if (!savedAt.has(sc.id) && SC.scenarioReached(s, sc)) {
          savedAt.add(sc.id); g.saveField(); mkdirSync(SAVEDIR, { recursive: true });
          s.lastSave = EchtesDatum.now(); // sonst gäbe es beim Laden im Browser Abwesenheits-Erz seit der festen Uhr
          writeFileSync(`${SAVEDIR}/${sc.id}-${SEED}.json`, serialize(s));
          log(`=== Szenario ${sc.id} gespeichert (${s.run.maxDepth} m, Kernbrüche ${s.kern.count}, Lv ${s.xp.lvl})`);
        }
        // schon vorbei (z. B. zu früh Kernbruch): nicht mehr erreichbar
        for (const sc of SAVEAT) if (!savedAt.has(sc.id) && SC.scenarioPassed(s, sc)) savedAt.add(sc.id);
        if (flag('stopsaved') && savedAt.size >= SAVEAT.length) break;
      }
      sampleRate();
      for (const id of Object.keys(s.curio.found)) if (!curioSeen.has(id)) { curioSeen.add(id); log(`    Kuriosität: ${id} (${fmtTime(t)}, ${s.run.maxDepth} m, Level ${s.xp.lvl})`); }
      if (t - lastLog >= 3600) { lastLog = t; log(`-- ${line()}`); }
      if (process.env.DIAG === '2' && t - lastDiag >= 60) {
        lastDiag = t;
        const st: any = g.st, f = g.field;
        let over = 0, lv = 0;
        for (const u of U.UPGRADES) { const l = s.upgrades[u.id] || 0; lv += l; over += Math.max(0, l - U.capOf(s, u)); }
        const ex = g.exposed(); let bv = 0, hp = 0; for (const i of ex.slice(0, 50)) { bv += f.value(i); hp += f.maxHp[f.anchor(i)]; } bv /= Math.max(1, Math.min(50, ex.length)); hp /= Math.max(1, Math.min(50, ex.length));
        log(`DIAG d${s.run.maxDepth} rate ${fmt(s.oreRate)} blockWert ${fmt(bv)} blockHP ${fmt(hp)} dmg ${fmt(st.dmg)} dps ${fmt(st.dps)} n ${g.krumel.length} val ${fmt(st.valueMult)} oreM ${fmt(st.oreMult)} bin ${fmt(st.binMult)} lvls ${lv} über ${over} cards ${Object.values(s.cards).reduce((a: number, b: any) => a + b, 0)} lvl ${s.xp.lvl} balls ${g.balls.length} ultra ${JSON.stringify(s.ultraUps)} relics ${Object.values(s.relics).reduce((a: number, b: any) => a + b, 0)} zoo ${JSON.stringify(s.zoo.animals)}`);
      }
      if (res.pctAt[100] !== undefined && !flag('full')) break;
      if (flag('stopkern') && s.kern.count > 0) break;
    }
  }
} catch (e) {
  bug(`Absturz nach ${fmtTime(t)}: ${(e as Error).stack?.split('\n').slice(0, 4).join(' | ')}`);
}
res.active = Math.round(activeT);
{ // Offline-Tempo am Ende: 1 h weg, so viel Erz wie aktiv in 1 h?
  const r = computeOffline({ ...s, lastSave: 0 } as S, 3600 * 1000, g.st.offlineCapH, g.st.offlineEff);
  res.offline = s.oreRate > 0 ? +((r.ore + r.rainValue) / (s.oreRate * 3600)).toFixed(3) : 0; // Regen-Kugeln ohne Brett-Bonus gerechnet
  res.gemsPerH = +(((s.gemsTotal || 0) - start0.gems) / Math.max(1 / 60, t / 3600)).toFixed(1);
}
res.speed = Math.round(t / ((uhr() - t0) / 1000));
res.final = {
  t: Math.round(t), depth: s.run.maxDepth, best: Math.max(s.kern.best, s.totals.maxDepth), kern: s.kern.count, lvl: s.xp.lvl, packs: s.packsOpened,
  pct: +(completion(s) * 100).toFixed(1), parts: Object.fromEntries(completionParts(s).map(p => [p.id, +(p.prog * 100).toFixed(0)])),
  krumel: g.krumel.length, ore: s.ore,
  from: start0,
};
log(`Ende: ${line()} · Kernbrüche ${s.kern.count} · Teile ${JSON.stringify(res.final.parts)}`);
if (process.env.PORTALS) console.log(`Portale: Stufe ${s.upgrades.portal || 0} · Ringe ${g.portals.cells.length} · Sprünge ${g.portals.jumps} · frei ${!!s.unlocked?.portal}`);
if (process.env.EXPRANK) console.log(`Expedition: Ruf ${Math.floor(s.expRank.ruf)} · Reisen ${s.expRank.done} · Ziele ${JSON.stringify(s.expLog)} · Brücken ${s.exp.bridges} · Fundstellen ${s.exp.finds} · Taschen ${s.exp.secured}`);
log(`${res.speed}× Echtzeit, ${((uhr() - t0) / 1000).toFixed(0)} s Rechenzeit`);
if (process.env.PACKSRC) console.log('PACKSRC', JSON.stringify(packSrc), 'SHARDS(n)', JSON.stringify(shardSrc));
console.log('GLUECK', JSON.stringify({ lose: s.gamble.scratched || 0, offen: s.gamble.tickets || 0, donWins: s.gamble.donWins || 0, donLost: s.gamble.donLost || 0, spins: s.gamble.spins, packsOpened: s.packsOpened }));
if (OUT) (await import('node:fs')).writeFileSync(OUT, outLines.join('\n') + '\n');
if (Erf) for (const a of Erf.ERFOLGE.filter(a => !s.ach[a.id])) console.log(`OFFEN ${a.id} ${Erf.erfolgWert(a, s, g.crewSize())}/${a.ziel}`);
// SAVEEND=datei.json: Spielstand am Ende speichern (zum Weiterspielen im Browser: Einstellungen → Spielstand übertragen)
// --menudemo (npm run menudemo): Schau-Spielstand für den Hauptmenü-Hintergrund ohne eigenen Spielstand
const saveEnd = process.env.SAVEEND || (flag('menudemo') ? 'src/data/menudemo.json' : '');
if (saveEnd) { g.saveField(); s.lastSave = EchtesDatum.now(); writeFileSync(saveEnd, serialize(s)); }
if (CLUMP) console.log('STACK', JSON.stringify(Object.entries(stackKinds).sort((a, b) => b[1] - a[1]).slice(0, 12)));
if (CLUMP) console.log('CLUMP', JSON.stringify({ nah: +(clump.near / Math.max(1, clump.n)).toFixed(2), gedraengt: +(clump.crowded / Math.max(1, clump.n)).toFixed(3), gleicherFleck: +(clump.stack / Math.max(1, clump.n)).toFixed(3), gleicherBlock: +(clump.same / Math.max(1, clump.n)).toFixed(3), spalten: +(clump.spread / Math.max(1, clump.samples)).toFixed(3), kruemel: Math.round(clump.workers / Math.max(1, clump.samples)), freieBloecke: Math.round(clump.faces / Math.max(1, clump.samples)), proben: clump.samples }));
g.saveField(); s.lastSave = 0;
res.fp = createHash('sha1').update(serialize(s)).digest('hex').slice(0, 12);
if (JSON_OUT) console.log('BOTJSON ' + JSON.stringify(res));
