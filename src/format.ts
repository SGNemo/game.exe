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
  // Runde 48: über der letzten Stufe die Stufen stapeln („4,31K Rubin-Kosmos“) statt „4,31e105“
  if (v >= 1e6) return fmt(v) + '-' + TIER_NAMES[t];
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

/** Ein Stück Effekt-Text: gleich geblieben (same) oder geändert (alt -> neu). */
export type DiffPart = { same: string } | { from: string; to: string };

const DIFF_TOKEN = /[+\-−×]?\d[\d.,]*(?:[KMBT]|Mio|Mrd)?|\s+|[^\s\d+\-−×]+|[+\-−×]/g;

/**
 * Vorher/Nachher eines Upgrade-Effekts zusammenfassen: statt „+34 Krümel im Schwarm → +35 Krümel im Schwarm“
 * nur „+34 → +35 Krümel im Schwarm“. Gibt null zurück, wenn sich zu viel ändert (dann ganz „a → b“ zeigen).
 */
export function diffEffect(a: string, b: string): DiffPart[] | null {
  if (a === b) return [{ same: a }];
  const x = a.match(DIFF_TOKEN) ?? [], y = b.match(DIFF_TOKEN) ?? [];
  const n = x.length, m = y.length;
  if (!n || !m || n * m > 40000) return null;
  // längste gemeinsame Teilfolge (Tokens)
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const parts: DiffPart[] = [];
  let same = '', from = '', to = '', i = 0, j = 0, kept = 0;
  const flush = () => {
    if (from || to) {
      parts.push({ from, to });
      from = to = '';
    }
  };
  while (i < n || j < m) {
    if (i < n && j < m && x[i] === y[j]) {
      flush();
      same += x[i]; kept += x[i].trim() ? 1 : 0; i++; j++;
      continue;
    }
    if (same) { parts.push({ same }); same = ''; }
    if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) to += y[j++];
    else from += x[i++];
  }
  flush();
  if (same) parts.push({ same });
  // Änderung, die nur aus Leerzeichen besteht, ist keine
  const out = parts.filter(p => 'same' in p || p.from || p.to);
  const changed = out.filter(p => !('same' in p));
  const words = y.filter(t => t.trim()).length;
  if (!changed.length) return [{ same: b }];
  if (kept < words * 0.5 || changed.length > 3) return null;
  return out;
}
