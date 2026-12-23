// Krümel-Status im HUD: wie viele arbeiten, ruhen (Pause/Schlaf), warten, kämpfen, fliehen oder liegen auf dem Friedhof.
import type { Game, Krumel } from '../world/game';

export type CrewState = 'work' | 'carry' | 'rest' | 'wait' | 'fight' | 'flee' | 'grave';
export const CREW_STATES: { id: CrewState; label: string; color: string; hint: string }[] = [
  { id: 'work', label: 'arbeiten', color: '#ffd166', hint: 'graben gerade oder sind auf dem Weg zum nächsten Block' },
  { id: 'carry', label: 'tragen', color: '#f0c060', hint: 'bringen ein Fundstück hoch ins Lager' },
  { id: 'rest', label: 'ruhen', color: '#b9a7e8', hint: 'schlafen im Haus, machen Pause im Dorf oder nicken kurz ein' },
  { id: 'wait', label: 'warten', color: '#8a7f9e', hint: 'finden gerade nichts zu tun (Feld wächst nach oder Blöcke zu hart)' },
  { id: 'fight', label: 'kämpfen', color: '#ff7a5a', hint: 'Jäger auf Monsterjagd' },
  { id: 'flee', label: 'fliehen', color: '#ff9be4', hint: 'rennen vor einem Monster weg' },
  { id: 'grave', label: 'Friedhof', color: '#7a6a90', hint: 'liegen eine Weile auf dem Friedhof und kommen dann zurück' },
];

/** Ordnet einen Krümel einem Zustand zu (reine Funktion, für Tests). */
export function crewState(k: Pick<Krumel, 'mode' | 'huntOn' | 'rest' | 'target'>): CrewState {
  if (k.mode === 'dead') return 'grave';
  if (k.mode === 'flee') return 'flee';
  if (k.mode === 'carry') return 'carry';
  if (k.mode === 'sleep' || k.mode === 'tobed' || k.mode === 'break') return 'rest';
  if (k.huntOn) return 'fight';
  if (k.rest > 0) return 'rest';
  if (k.target < 0) return 'wait';
  return 'work';
}

export function countCrew(list: readonly (Pick<Krumel, 'mode' | 'huntOn' | 'rest' | 'target'> & { weight?: number })[]): Record<CrewState, number> {
  const n: Record<CrewState, number> = { work: 0, carry: 0, rest: 0, wait: 0, fight: 0, flee: 0, grave: 0 };
  for (const k of list) n[crewState(k)] += k.weight ?? 1; // ein Bündel zählt alle seine Krümel
  return n;
}

/** Kleine Leiste im HUD. Zustände mit 0 werden ausgeblendet (außer „arbeiten“). */
export class CrewHud {
  private box: HTMLElement;
  private cells = new Map<CrewState, { el: HTMLElement; b: HTMLElement }>();
  private last = '';
  /** Runde 50 (Person: „das mit den Arbeitern lässt UI springen“): Höhe wächst nur, schrumpft nie zurück. */
  private tallest = 0;
  constructor(private game: Game) {
    this.box = document.createElement('div');
    this.box.className = 'res crew';
    this.box.setAttribute('aria-label', 'Was deine Krümel gerade tun');
    for (const s of CREW_STATES) {
      const el = document.createElement('span');
      el.className = 'cs cs-' + s.id;
      el.title = `${s.label}: ${s.hint}`;
      el.style.setProperty('--c', s.color);
      el.innerHTML = `<i></i><b>0</b> ${s.label}`;
      this.box.appendChild(el);
      this.cells.set(s.id, { el, b: el.querySelector('b')! });
    }
    const hud = document.getElementById('hud')!;
    // schmale Zeile unter der Ziel-Leiste (ohne eigenen Kasten)
    hud.appendChild(this.box);
    addEventListener('resize', () => { this.tallest = 0; this.box.style.minHeight = ''; });
  }
  update() {
    const n = countCrew(this.game.krumel);
    const key = CREW_STATES.map(s => n[s.id]).join(',');
    if (key === this.last) return;
    this.last = key;
    for (const s of CREW_STATES) {
      const c = this.cells.get(s.id)!;
      c.b.textContent = String(n[s.id]);
      c.el.hidden = s.id !== 'work' && n[s.id] === 0;
    }
    // kommt kurz eine zweite Zeile (z. B. „1 warten“), bleibt ihr Platz frei, statt dass alles darunter hüpft
    const h = this.box.offsetHeight;
    if (h > this.tallest) { this.tallest = h; this.box.style.minHeight = h + 'px'; }
  }
}
