// HUD-Knöpfe verständlich (Erster Eindruck, Wunsch der Person): die Knopf-Reihe zeigt nur Bilder.
// Beim Drüberfahren erscheint sofort ein gut lesbares Schild mit Namen und kurzer Erklärung,
// und solange nur wenige Knöpfe da sind (Early), steht der Name klein unter dem Bild.

/** Name + kurze Erklärung je Knopf. Unbekannte Knöpfe nehmen ihren Text bzw. title. */
export const HUD_TIPS: Record<string, [string, string]> = {
  'btn-packs': ['Packs', 'Booster öffnen: neue Karten für Krümel, Nägel und Upgrades'],
  'btn-rubbel': ['Lose', 'Rubbellose freirubbeln und Preise abholen'],
  'btn-daily': ['Aufgaben', 'Drei kleine Ziele pro Tag mit Truhe'],
  'btn-treasure': ['Schätze', 'Deine Fundstücke aus dem Feld und ihre Boni'],
  'btn-album': ['Album', 'Erz-Album: Sticker für jede Zone'],
  'btn-ach': ['Erfolge', 'Erfolge ansehen und Gems im Laden ausgeben'],
  'btn-ultra': ['Ultra', 'Ultra-Punkte für dauerhafte Verbesserungen ausgeben'],
  'btn-kern': ['Kern', 'Kernbruch und Kern-Baum'],
};

/** Höchstens so viele sichtbare Knöpfe: dann passt der Name unter das Bild. */
export const LABEL_MAX = 4;

function info(el: HTMLElement): [string, string] {
  const known = HUD_TIPS[el.id];
  if (known) return known;
  const name = (el.textContent ?? '').replace(/[\d.,]+[KMBT]?/g, '').trim();
  const desc = el.dataset.desc ?? '';
  return [name || desc, name ? desc : ''];
}

export function initHudTips() {
  const row = document.getElementById('hudbtns');
  if (!row) return;
  const tip = document.createElement('div');
  tip.id = 'hudtip';
  tip.hidden = true;
  document.getElementById('hud')?.appendChild(tip);
  const hide = () => { tip.hidden = true; };
  row.addEventListener('mouseover', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('#hudbtns > button');
    if (!b) return;
    // eigenes Schild statt kleinem Browser-Tooltip
    if (b.title) { b.dataset.desc = b.title; b.removeAttribute('title'); }
    const [name, desc] = info(b);
    tip.innerHTML = `<b></b>${desc ? '<span></span>' : ''}`;
    tip.querySelector('b')!.textContent = name;
    if (desc) tip.querySelector('span')!.textContent = desc;
    tip.hidden = false;
    // unter den Knopf, innerhalb des HUD (zoom-Koordinaten)
    const hud = tip.parentElement!, hr = hud.getBoundingClientRect(), br = b.getBoundingClientRect();
    const z = hr.width / (hud.offsetWidth || 1) || 1;
    const left = (br.left - hr.left + br.width / 2) / z - tip.offsetWidth / 2;
    tip.style.left = Math.max(0, Math.min(hud.offsetWidth - tip.offsetWidth, left)) + 'px';
    tip.style.top = ((br.bottom - hr.top) / z + 6) + 'px';
  });
  row.addEventListener('mouseleave', hide);
  row.addEventListener('click', hide);
  const label = () => {
    const shown = [...row.children].filter(c => !(c as HTMLElement).hidden).length;
    row.classList.toggle('named', shown <= LABEL_MAX);
  };
  label(); setInterval(label, 1000);
}
