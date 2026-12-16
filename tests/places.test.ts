import { describe, expect, it } from 'vitest';
import { UPGRADES } from '../src/data/upgrades';
import { BUILDINGS } from '../src/data/village';
import { FUNCTION_BUILDINGS, GROUP_TAB, placeOf } from '../src/data/places';

describe('Orte der Upgrades (Runde 12)', () => {
  it('jede Upgrade-Gruppe hat einen Reiter', () => {
    for (const u of UPGRADES) expect(GROUP_TAB[u.group] ?? (u.group === 'Dorf' ? 'village' : undefined), u.group).toBeTruthy();
  });
  it('jedes Gebäude mit Platz im Dorf steht im Reiter Gebäude', () => {
    for (const b of BUILDINGS) if (b !== 'lanterns') expect(FUNCTION_BUILDINGS, b).toContain(b);
  });
  it('ohne Gebäude: alles am alten Platz, nichts geht verloren', () => {
    const none = () => false;
    for (const u of UPGRADES) {
      const p = placeOf(u, none);
      if (u.group !== 'Dorf') expect(p.tab).not.toBe('bldg');
    }
    expect(placeOf({ id: 'packcost', group: 'Packs' }, none)).toEqual({ tab: 'village', cat: 'Packs' });
    expect(placeOf({ id: 'campfire', group: 'Dorf' }, none)).toEqual({ tab: 'bldg', cat: 'b:campfire' });
  });
  it('gebautes Gebäude nimmt seine Upgrades auf', () => {
    const all = () => true;
    expect(placeOf({ id: 'campfire', group: 'Dorf' }, all)).toEqual({ tab: 'bldg', cat: 'b:campfire' });
    expect(placeOf({ id: 'packcost', group: 'Packs' }, all)).toEqual({ tab: 'bldg', cat: 'b:cardshop' });
    expect(placeOf({ id: 'tool_eisen', group: 'Werkzeug' }, all)).toEqual({ tab: 'bldg', cat: 'b:smithy' });
    expect(placeOf({ id: 'house', group: 'Dorf' }, all)).toEqual({ tab: 'homes', cat: 'Häuser' });
    expect(placeOf({ id: 'more', group: 'Krümel' }, all).tab).toBe('krumel');
    expect(placeOf({ id: 'store', group: 'Nagelbrett' }, all).tab).toBe('board');
  });
});

describe('Reiter Welt (Runde 17)', () => {
  it('Käufe, die die Karte verändern, stehen im Reiter Welt', () => {
    const none = () => false;
    for (const id of ['field', 'seile', 'foerderkorb', 'portal', 'seitenstollen', 'seilbahn', 'basislager', 'lager_feuer']) {
      const u = UPGRADES.find(q => q.id === id);
      expect(u, id).toBeTruthy();
      expect(placeOf(u!, none).tab, id).toBe('welt');
    }
    expect(placeOf({ id: 'axt', group: 'Bauen' }, none).tab).toBe('bau');
  });
});
