// Feldgröße (Runde 9, ausgelagert in Runde 13): ohne Importe, damit auch Freischaltungen und Portale sie nutzen können.
/** Feldgröße je geschaffter Ebene (ohne „Größeres Feld“). Start 10 × 6, volle Größe 48 × 28. */
export const fieldColsFor = (layers: number) => Math.min(48, 10 + 3 * layers);
export const fieldRowsFor = (layers: number) => Math.min(28, 6 + 2 * layers);
/** „Größeres Feld“ je Stufe */
export const FIELD_UP_COLS = 2, FIELD_UP_ROWS = 1;
