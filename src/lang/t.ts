// Sprache (Vorbereitung Steam): Deutsch steht im Code, Englisch in src/lang/en/*.json (deutscher Text → englischer Text).
// Beim Bauen ersetzt tools/i18n-core.mjs (Vite-Plugin) jeden Text, der in den Wörterbüchern steht, durch __T(...).
// Ohne Übersetzung bleibt der Text deutsch. Rein und ohne Importe: Bot und Tests laufen immer auf Deutsch.

export type Lang = 'de' | 'en';
const KEY = 'kb-lang';

function readLang(): Lang {
  try {
    const q = new URLSearchParams(location.search).get('lang'); // ?lang=en zum Testen, wird nicht gespeichert
    if (q === 'en' || q === 'de') return q;
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'de';
  } catch { return 'de'; }
}

/** Sprache dieser Sitzung (Wechsel = neu laden). */
export const LANG: Lang = readLang();

export function saveLang(l: Lang) {
  try { localStorage.setItem(KEY, l); } catch { /* egal */ }
}

let dict: Record<string, string> = {};
export function setDict(d: Record<string, string>) { dict = d; }

/**
 * Platzhalter füllen: {0}, {1} … und Einzahl/Mehrzahl {0?crumb:crumbs} (Einzahl, wenn der Wert genau 1 ist).
 * Unbekannte Nummern bleiben stehen.
 */
export function fill(text: string, args: readonly unknown[] = []): string {
  if (!args.length) return text;
  return text.replace(/\{(\d+)(?:\?([^:{}]*):([^{}]*))?\}/g, (m, i: string, one?: string, many?: string) => {
    const n = Number(i);
    if (n >= args.length) return m;
    if (one === undefined) return String(args[n]);
    return /^[+×−-]?1$/.test(String(args[n])) ? one : many!;
  });
}

/** Text übersetzen. Vom Plugin eingesetzt; von Hand nur für Texte, die erst zur Laufzeit feststehen. */
export function __T(key: string, args?: readonly unknown[], file?: string): string {
  return fill((file && dict[file + '|' + key]) || dict[key] || key, args);
}

/** Feste Texte aus index.html übersetzen (Text-Knoten, title, aria-label). */
export function translateDom(root: ParentNode) {
  if (LANG === 'de') return;
  const doc = document.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT);
  for (let n = doc.nextNode(); n; n = doc.nextNode()) {
    const raw = n.nodeValue ?? '', k = raw.trim();
    if (k && dict[k]) n.nodeValue = raw.replace(k, () => dict[k]);
  }
  for (const el of root.querySelectorAll('[title],[aria-label]')) for (const a of ['title', 'aria-label']) {
    const v = el.getAttribute(a);
    if (v && dict[v]) el.setAttribute(a, dict[v]);
  }
  // englische Wortstellung auf dem Kugel-Knopf: „Drop 12 marbles“
  const drop = root.querySelector('#drop .lbl');
  if (drop) { drop.lastChild!.nodeValue = ''; drop.prepend('Drop '); }
}
