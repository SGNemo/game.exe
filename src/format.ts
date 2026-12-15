// Zahlen hübsch kurz: 1.234 -> "1,23K", riesige Zahlen mit Exponent.
const SUFFIXES = ['', 'K', 'Mio', 'Mrd', 'Bio', 'Brd', 'Tri', 'Trd', 'Qua', 'Qud', 'Qui', 'Qid'];

/** Namen der Münzstufen (je ×1 Mio), gleiche Reihenfolge wie COIN_TIERS in coins.ts */
export const TIER_NAMES = ['Erz', 'Bronze', 'Silber', 'Gold', 'Platin', 'Smaragd', 'Rubin', 'Saphir', 'Amethyst', 'Kristall', 'Sternen', 'Kosmos'];

export function fmt(n: number): string {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 10) return trimDec(n, n < 1 && n > 0 ? 2 : 1);
  if (n < 1000) return Math.floor(n).toString();
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier < SUFFIXES.length) {
    const v = n / Math.pow(1000, tier);
    return trimDec(v, v < 10 ? 2 : v < 100 ? 1 : 0) + SUFFIXES[tier];
  }
  // jenseits der Kürzel: Münzstufen-Namen (je ×1 Mio) statt „3,29e63“
  const t = Math.min(TIER_NAMES.length - 1, Math.floor(Math.log10(n) / 6 + 1e-9));
  const v = n / Math.pow(1e6, t);
  if (v >= 1e6) { const exp = Math.floor(Math.log10(n)); return trimDec(n / Math.pow(10, exp), 2) + 'e' + exp; }
  return fmt(v) + ' ' + TIER_NAMES[t];
}

function trimDec(v: number, d: number): string {
  // abrunden, damit "1000" nie als "1000K" angezeigt wird
  const f = Math.pow(10, d);
  const s = (Math.floor(v * f + 1e-9) / f).toFixed(d);
  // nur Nachkomma-Nullen streichen (vorher wurde aus "100K" fälschlich "1K")
  return (s.includes('.') ? s.replace(/\.?0+$/, '') : s).replace('.', ',');
}

export function fmtTime(sec: number): string {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h} Std ${m} Min`;
  if (m > 0) return `${m} Min ${s} Sek`;
  return `${s} Sek`;
}

export function pct(x: number): string {
  return trimDec(x * 100, 1) + ' %';
}
