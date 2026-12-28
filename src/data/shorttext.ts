// Runde 44 (Kritiker-Paket „weniger Text in Fenstern“): langen Erklär-Absatz in ersten Satz + Rest teilen. Rein.

/** Satzende, aber nicht nach Abkürzungen wie „z. B.“ oder in Zahlen. */
const SENTENCE_END = /(?<!\b(?:z|B|bzw|ca|usw|vgl|d|h|u|Nr|St|Lv|max|min))[.!?](?=\s+[A-ZÄÖÜ„"(])/;

/**
 * Runde 44 (Kritiker-Paket „weniger Text in Fenstern“, von der Person freigegeben): ein Erklär-Absatz zeigt nur
 * seinen ersten Satz, der Rest kommt über „mehr“. Nur reine Text-Absätze (keine Kinder-Elemente, keine Id) mit
 * mindestens zwei Sätzen; Einstellungs-Zeilen und das Kern-Fenster bleiben, wie sie sind.
 */
export function splitFirst(text: string): [string, string] | null {
  const t = text.trim();
  if (t.length < 110) return null;
  const m = SENTENCE_END.exec(t);
  if (!m) return null;
  const cut = m.index + 1;
  const head = t.slice(0, cut).trim(), rest = t.slice(cut).trim();
  if (head.length < 25 || rest.length < 12) return null;
  return [head, rest];
}

