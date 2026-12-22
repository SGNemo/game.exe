// Dauerlauf (Runde 14, Leistung): spielt einen Spielstand viele Stunden ohne Eingabe weiter (wie jemand, der das Spiel
// über Nacht laufen lässt) – mit Optik-Logik (Partikel, Schwebe-Texte), aber ohne Bild – und schreibt alle 30 Spielminuten,
// wie viel Speicher belegt ist, wie lang die Listen sind und wie viel Rechenzeit eine Spielsekunde kostet.
// Wächst etwas immer weiter, ist das ein Speicherleck.
//
//   node --expose-gc --import tsx tools/dauerlauf.ts --stand=<spielstand.json> [--stunden=6] [--dt=0.0333] [--auto] [--tief] [--snap]
//   --tief: welche von game erreichbaren Listen wachsen · --snap: Heap-Abzug je Bericht nach /tmp (Vergleich z. B. in Chrome-DevTools)
import { readFileSync } from 'node:fs';

// Browser-Ersatz wie in tools/bot.ts
const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? '1', setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; }, key: () => null, length: 0 };
(globalThis as any).window = globalThis;
const arg = (k: string, d = '') => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const { deserialize } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { autoPlay } = await import('../src/world/autoplay');
const st = deserialize(readFileSync(arg('stand'), 'utf8'));
if (!st) throw new Error('Spielstand lässt sich nicht laden');
st.lastSave = Date.now();
const g = new Game(st);
g.viewW = 2560; g.viewH = 1440;
g.headless = false;
const H = Number(arg('stunden', '6')), DT = Number(arg('dt', String(1 / 30))), AUTO = process.argv.includes('--auto');
const gc = (globalThis as { gc?: () => void }).gc;
const sizes = () => {
  const o: Record<string, number> = {};
  for (const [k, v] of Object.entries(g as unknown as Record<string, unknown>)) {
    if (Array.isArray(v)) o[k] = v.length;
    else if (v instanceof Map || v instanceof Set) o[k] = v.size;
  }
  // eine Ebene tiefer (Unter-Systeme wie monsters, village, zoo …)
  for (const [k, v] of Object.entries(g as unknown as Record<string, unknown>)) {
    if (!v || typeof v !== 'object' || Array.isArray(v) || v === g.s) continue;
    for (const [k2, v2] of Object.entries(v as Record<string, unknown>)) {
      if (Array.isArray(v2)) o[`${k}.${k2}`] = v2.length;
      else if (v2 instanceof Map || v2 instanceof Set) o[`${k}.${k2}`] = v2.size;
    }
  }
  return o;
};
// --tief: alle von game erreichbaren Listen/Maps (Pfad der ersten Fundstelle), um ein Leck einzugrenzen
const deep = () => {
  const o = new Map<string, number>(), seen = new Set<object>();
  const q: [unknown, string][] = [[g, 'game']];
  while (q.length) {
    const [v, p] = q.pop()!;
    if (!v || typeof v !== 'object' || seen.has(v as object)) continue;
    seen.add(v as object);
    if (ArrayBuffer.isView(v)) { o.set(p, (v as Uint8Array).length); continue; }
    if (Array.isArray(v)) { o.set(p, v.length); v.forEach((x, i) => q.push([x, i < 3 ? `${p}[${i}]` : `${p}[]`])); continue; }
    if (v instanceof Map) { o.set(p, v.size); for (const [k, x] of v) { q.push([x, `${p}{}`]); q.push([k, `${p}{k}`]); } continue; }
    if (v instanceof Set) { o.set(p, v.size); for (const x of v) q.push([x, `${p}()`]); continue; }
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) q.push([x, `${p}.${k}`]);
  }
  o.set('#objekte', seen.size);
  return o;
};
const TIEF = process.argv.includes('--tief');
let deep0 = TIEF ? deep() : new Map<string, number>();
const first = sizes();
let t = 0, cpu = 0, autoT = 0, nextReport = 0;
console.log(`Dauerlauf ${H} h, Schritt ${DT.toFixed(4)} s${AUTO ? ', kauft wie Bot klug' : ', ohne Eingabe (idle)'}`);
while (t <= H * 3600) {
  if (t >= nextReport) {
    gc?.();
    const m = process.memoryUsage();
    const now = sizes();
    const grown = Object.entries(now).filter(([k, v]) => v > Math.max(50, (first[k] ?? 0) * 3)).map(([k, v]) => `${k}=${v}`);
    console.log(`${(t / 3600).toFixed(1).padStart(5)} h | Heap ${(m.heapUsed / 1048576).toFixed(1)} MB | Spielstand ${(JSON.stringify(g.s).length / 1024).toFixed(0)} KB | ${(cpu / Math.max(1, Math.min(t, 1800))).toFixed(2)} ms Rechenzeit je Spielsekunde | Tiefe ${g.s.run.maxDepth} m, Kernbrüche ${g.s.kern.count} | parts ${g.parts.length}, floaters ${g.floaters.length}, balls ${g.balls.length}${grown.length ? ' | gewachsen: ' + grown.join(', ') : ''}`);
    if (TIEF && t > 0) {
      const d = deep(), sum = new Map<string, number>();
      for (const [k, v] of d) { const kk = k.replace(/\[\d+\]/g, '[]'); sum.set(kk, (sum.get(kk) ?? 0) + v); }
      const s0 = new Map<string, number>();
      for (const [k, v] of deep0) { const kk = k.replace(/\[\d+\]/g, '[]'); s0.set(kk, (s0.get(kk) ?? 0) + v); }
      const top = [...sum].map(([k, v]) => [k, v - (s0.get(k) ?? 0)] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 8);
      console.log('    am meisten gewachsen: ' + top.map(([k, v]) => `${k} +${v}`).join(', '));
    }
    if (process.argv.includes('--snap') && t > 0) console.log('    Heap-Abzug: ' + (await import('node:v8')).writeHeapSnapshot(`/tmp/dauerlauf-${(t / 3600).toFixed(1)}h.heapsnapshot`));
    cpu = 0; nextReport += 1800;
  }
  const a = performance.now();
  g.update(DT);
  g.unseen(); // es wird nichts gemalt (wie bei offenem Tiergarten-Gebiet)
  cpu += performance.now() - a;
  t += DT; autoT += DT;
  if (AUTO && autoT >= 10) { autoT = 0; autoPlay(g, { kern: true }); }
}
