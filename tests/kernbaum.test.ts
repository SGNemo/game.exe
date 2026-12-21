import { describe, expect, it } from 'vitest';
import { KERN_UPS } from '../src/data/progress';
import { NODE_BY_ID, TREE_H, TREE_NODES, TREE_W } from '../src/ui/kerntree';

describe('Kern-Baum (Runde 43)', () => {
  it('jedes Kern-Upgrade hat genau einen Platz im Baum', () => {
    expect(TREE_NODES.map(n => n.id).sort()).toEqual(KERN_UPS.map(u => u.id).sort());
  });
  it('Vorgänger stehen im Baum, und needUp hängt am selben Ast', () => {
    for (const n of TREE_NODES) if (n.parent) expect(NODE_BY_ID[n.parent]).toBeTruthy();
    for (const u of KERN_UPS) if (u.needUp) expect(NODE_BY_ID[u.id].parent).toBe(u.needUp);
  });
  it('Knoten liegen im Bild und überlappen sich nicht', () => {
    for (const n of TREE_NODES) {
      expect(n.x).toBeGreaterThan(20); expect(n.x).toBeLessThan(TREE_W - 20);
      expect(n.y).toBeGreaterThan(20); expect(n.y).toBeLessThan(TREE_H - 20);
      for (const m of TREE_NODES) if (m !== n) expect(Math.hypot(m.x - n.x, m.y - n.y)).toBeGreaterThan(24);
    }
  });
});
