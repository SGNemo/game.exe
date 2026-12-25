// Schlanke Fassung: jeder Traum hat eine eigene Lichtstimmung in der Mine (nur Optik, rein). Fackeln bleiben immer warm,
// der Traum färbt die Schatten, das Leuchten seiner Dinge und den Staub in der Luft.
export interface TraumLicht {
  /** Farbe der Dunkelheit (RGB 0 bis 60, immer dunkel) */
  dunkel: [number, number, number];
  /** Färbung der Schatten auf dem Gestein (um 1, nur Farbton, keine Helligkeit) */
  schatten: [number, number, number];
  /** Grundfarbe über Rückwand und Gestein (Farbton bleibt, Helligkeit nicht verändert): so erkennt man den Traum auch von weitem und mit Licht „Einfach“ */
  farbe: string;
  /** Schein der Traumdinge und Blasen */
  schein: string;
  /** Staub in der Luft: Farben, Pixel je Sekunde nach unten (negativ = steigt), Schwanken, Form */
  staub: { farben: string[]; fall: number; wehen: number; form: 'punkt' | 'flocke' | 'schnipsel' };
}
export const TRAUM_LICHT: Record<string, TraumLicht> = {
  riese: { dunkel: [20, 8, 44], schatten: [0.98, 0.86, 1.3], farbe: '112,74,200', schein: '176,130,255', staub: { farben: ['#8a6cc8', '#5c4690'], fall: 3, wehen: 3, form: 'punkt' } },
  gewusel: { dunkel: [8, 34, 12], schatten: [0.84, 1.2, 0.82], farbe: '98,160,48', schein: '150,226,96', staub: { farben: ['#a8dc68', '#6aa04c'], fall: -5, wehen: 14, form: 'punkt' } },
  geschenk: { dunkel: [36, 8, 30], schatten: [1.2, 0.86, 1.06], farbe: '190,76,134', schein: '255,130,186', staub: { farben: ['#e07aa8', '#e0b458', '#6ab8c8', '#9470c2'], fall: 9, wehen: 7, form: 'schnipsel' } },
  klopf: { dunkel: [44, 28, 4], schatten: [1.34, 1.1, 0.5], farbe: '214,164,24', schein: '255,196,84', staub: { farben: ['#e8b450', '#a87028'], fall: -4, wehen: 3, form: 'punkt' } },
  winter: { dunkel: [6, 18, 44], schatten: [0.76, 1.02, 1.26], farbe: '64,132,224', schein: '140,204,255', staub: { farben: ['#c8dcf0', '#8aa8cc'], fall: 11, wehen: 6, form: 'flocke' } },
  lied: { dunkel: [4, 28, 32], schatten: [0.76, 1.16, 1.06], farbe: '18,184,156', schein: '96,226,210', staub: { farben: ['#6ad0c4', '#3c8c92'], fall: -7, wehen: 9, form: 'punkt' } },
  stur: { dunkel: [48, 10, 6], schatten: [1.45, 0.8, 0.66], farbe: '158,62,46', schein: '255,116,84', staub: { farben: ['#b0604c', '#784038'], fall: 14, wehen: 1, form: 'punkt' } },
  teig: { dunkel: [44, 30, 26], schatten: [1.26, 1.08, 0.86], farbe: '196,176,158', schein: '255,220,164', staub: { farben: ['#ecd8b4', '#b89a78'], fall: 4, wehen: 4, form: 'punkt' } },
};
const gemischt = new Map<string, TraumLicht>();
const mischFarbe = (a: string, b: string) => { const y = b.split(','); return a.split(',').map((v, i) => Math.round((+v + +y[i]) / 2)).join(','); };
/** Zwei Träume auf einmal (nach dem Ende): Farben in der Mitte, Schein vom ersten, Staub vom zweiten. */
export function mischLicht(ids: string[]): TraumLicht | undefined {
  const a = TRAUM_LICHT[ids[0] ?? ''], b = TRAUM_LICHT[ids[1] ?? ''];
  if (!a || !b) return a;
  const k = ids.join('+');
  let l = gemischt.get(k);
  if (!l) {
    const m = (x: number[], y: number[]) => x.map((v, i) => (v + y[i]) / 2) as [number, number, number];
    gemischt.set(k, l = { dunkel: m(a.dunkel, b.dunkel), schatten: m(a.schatten, b.schatten), farbe: mischFarbe(a.farbe, b.farbe), schein: a.schein, staub: b.staub });
  }
  return l;
}
