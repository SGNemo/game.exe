// HUD-Knöpfe verständlich (Erster Eindruck, Wunsch der Person): die Knopf-Reihe zeigt nur Bilder.
// Beim Drüberfahren erscheint sofort ein gut lesbares Schild mit Namen und kurzer Erklärung,
// und solange nur wenige Knöpfe da sind (Early), steht der Name klein unter dem Bild.
// Runde 33 (Wunsch der Person: „woher kommt was“): auch Erz, Splitter, XP, Ebene und Materialien zeigen
// beim Drüberfahren, woher sie kommen und wofür man sie braucht (Texte in data/sources.ts).
import { SLIM } from '../data/schlank';
import { sourceLines } from '../data/sources';

/** Name + kurze Erklärung je Knopf. Unbekannte Knöpfe nehmen ihren Text bzw. title. */
export const HUD_TIPS: Record<string, [string, string]> = {
  'btn-packs': ['Packs', 'Booster öffnen: neue Karten für Krümel, Nägel und Upgrades'],
  'btn-rubbel': ['Lose', 'Rubbellose freirubbeln und Preise abholen'],
  'btn-stube': ['Stube', 'Zur Spielstube: holt das Gerät groß ins Bild, an dem etwas auf dich wartet. Mit ◀ ▶ zum nächsten Gerät. Die Zahl zeigt, was wartet'],
  'btn-daily': ['Dorfbrett', 'Bitten der Bewohner und die Dorfkiste'],
  'btn-treasure': ['Schätze', 'Deine Fundstücke aus dem Feld und ihre Boni'],
  'btn-album': ['Album', 'Erz-Album: Sticker für jede Zone'],
  'btn-ach': SLIM ? ['Erfolge', 'Was ihr schon geschafft habt und was noch fehlt'] : ['Erfolge', 'Erfolge bringen Gems (auch Dorfkisten und Bewohner-Herzen). Ausgeben im Gem-Laden'],
  'btn-ultra': ['Ultra', 'Ultra-Punkte für dauerhafte Verbesserungen ausgeben'],
  'btn-kern': ['Kern', 'Kernbruch und Kern-Baum'],
  'btn-more': ['Mehr', 'Aufgaben, Schätze, Album und Erfolge'],
  'btn-karte': ['Karte', 'Stollenkarte: Such dir aus, durch welche Gegend es nach unten geht'],
  'btn-boon': SLIM ? ['Werkbank', 'Werkzeuge einspannen und verbessern. Jede Steindecke hat eine Schwäche'] : ['Bonus', 'Thema und Boni für diesen Lauf. Gilt bis zum nächsten Kernbruch'],
};

/** Bis zu so vielen Knöpfen eine Reihe; mehr = Raster mit Namen (Runde 41). */
export const LABEL_MAX = 5;
/** Spalten im Knopf-Raster: höchstens 4 je Reihe, Reihen möglichst gleich voll. */
export function hudCols(n: number): number {
  if (n <= LABEL_MAX) return Math.max(1, n);
  const rows = Math.ceil(n / LABEL_MAX);
  return Math.ceil(n / rows);
}

function info(el: HTMLElement): [string, string] {
  const known = HUD_TIPS[el.id];
  if (known) return known;
  const name = (el.textContent ?? '').replace(/[\d.,]+[KMBT]?/g, '').trim();
  const desc = el.dataset.desc ?? '';
  return [name || desc, name ? desc : ''];
}

/** Rohstoff-Anzeigen im HUD -> Eintrag in data/sources.ts. */
const SOURCE_EL: [string, string][] = [
  ['.res.ore', 'erz'], ['.res.shard', 'splitter'], ['.res.xp', 'xp'], ['#mat-stein', 'stein'], ['#mat-holz', 'holz'],
  ['#mat-glibber', 'glibber'], ['#mat-zahnrad', 'zahnrad'], ['#mat-kristall', 'kristall'], ['#fieldinfo', 'feld'],
];
const SOURCE_SEL = SOURCE_EL.map(([sel]) => sel).join(', ');
const FIELD_INFO: [string, string[]] = ['Ebene', ['Sind alle Blöcke einer Ebene abgebaut, geht es tiefer.', 'Tiefer = neue Gesteine, mehr Erz und Neues.']];

function sourceInfo(el: HTMLElement): [string, string[]] | null {
  const hit = SOURCE_EL.find(([sel]) => el.matches(sel));
  if (!hit) return null;
  return hit[1] === 'feld' ? FIELD_INFO : sourceLines(hit[1]);
}

export function initHudTips() {
  const row = document.getElementById('hudbtns');
  if (!row) return;
  const tip = document.createElement('div');
  tip.id = 'hudtip';
  tip.hidden = true;
  document.getElementById('hud')?.appendChild(tip);
  const hide = () => { tip.hidden = true; };
  const show = (b: HTMLElement, name: string, lines: string[]) => {
    tip.innerHTML = '<b></b>' + lines.map(() => '<span></span>').join('');
    tip.querySelector('b')!.textContent = name;
    tip.querySelectorAll('span').forEach((sp, k) => { sp.textContent = lines[k]; });
    tip.hidden = false;
    // unter den Knopf, innerhalb des HUD (zoom-Koordinaten)
    const hud = tip.parentElement!, hr = hud.getBoundingClientRect(), br = b.getBoundingClientRect();
    const z = hr.width / (hud.offsetWidth || 1) || 1;
    const left = (br.left - hr.left + br.width / 2) / z - tip.offsetWidth / 2;
    tip.style.left = Math.max(0, Math.min(hud.offsetWidth - tip.offsetWidth, left)) + 'px';
    tip.style.top = ((br.bottom - hr.top) / z + 6) + 'px';
  };
  row.addEventListener('mouseover', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('#hudbtns > button');
    if (!b) return;
    // eigenes Schild statt kleinem Browser-Tooltip
    if (b.title) { b.dataset.desc = b.title; b.removeAttribute('title'); }
    const [name, desc] = info(b);
    show(b, name, desc ? [desc] : []);
  });
  row.addEventListener('mouseleave', hide);
  // Rohstoffe: woher / wofür
  const main = document.getElementById('hudmain');
  main?.addEventListener('mouseover', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>(SOURCE_SEL);
    const got = el && sourceInfo(el);
    if (!el || !got) { hide(); return; }
    if (el.title) el.removeAttribute('title');
    show(el, got[0], got[1]);
  });
  main?.addEventListener('mouseleave', hide);
  row.addEventListener('click', hide);
  // Runde 41 (erster Eindruck): Namen immer unter dem Bild; bei vielen Knöpfen in 2–3 Reihen statt winziger Bilder
  const label = () => {
    const shown = [...row.children].filter(c => !(c as HTMLElement).hidden).length;
    const cols = hudCols(shown);
    row.classList.add('named');
    row.classList.toggle('grid', shown > LABEL_MAX);
    if (row.style.getPropertyValue('--cols') !== String(cols)) row.style.setProperty('--cols', String(cols));
  };
  label(); setInterval(() => { if (!document.hidden) label(); }, 1000);
}
