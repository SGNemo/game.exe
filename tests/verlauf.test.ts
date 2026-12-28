import { describe, expect, it } from 'vitest';
import { EventLog, LOG_MAX, LOG_MERGE_MS, catOf, groupEntries, groupLabel } from '../src/data/eventlog';

describe('Verlauf', () => {
  it('fasst gleiche Meldungen kurz nacheinander zusammen', () => {
    const l = new EventLog();
    l.add('+3 Erz aus dem Glücksrad', 'a', '#fff', 1000);
    l.add('+5 Erz aus dem Glücksrad', 'b', '#fff', 2000);
    expect(l.list).toHaveLength(1);
    expect(l.list[0].n).toBe(2);
    expect(l.list[0].sub).toBe('b');
    l.add('+5 Erz aus dem Glücksrad', 'c', '#fff', 2000 + LOG_MERGE_MS + 10);
    expect(l.list).toHaveLength(2);
  });
  it('hält höchstens LOG_MAX Einträge', () => {
    const l = new EventLog();
    for (let i = 0; i < LOG_MAX + 30; i++) l.add('Meldung ' + 'x'.repeat(i % 50) + i, '', '#fff', i * LOG_MERGE_MS * 2);
    expect(l.list.length).toBe(LOG_MAX);
  });
  it('zählt Neues seit dem letzten Öffnen und übersteht Speichern', () => {
    const l = new EventLog();
    l.add('Ebene 2 geschafft!', '', '#fff', 100);
    l.seen = 150;
    l.add('Neuer Tiefenrekord: 10 m!', '', '#fff', 200);
    expect(l.unseen()).toBe(1);
    const back = EventLog.from(JSON.parse(JSON.stringify(l)));
    expect(back.list).toHaveLength(2);
    expect(back.unseen()).toBe(1);
    expect(EventLog.from('kaputt').list).toHaveLength(0);
    expect(EventLog.from({ list: [{ t: 'x' }, null, { t: 1, text: 'ok' }] }).list).toHaveLength(1);
  });
  it('erkennt Arten', () => {
    expect(catOf('Ebene 3 geschafft!')).toBe('fort');
    expect(catOf('Monster besiegt!')).toBe('kampf');
    expect(catOf('Booster-Pack bekommen')).toBe('glueck');
    expect(catOf('Es regnet')).toBe('welt');
    expect(catOf('Neu: Glücksrad!')).toBe('fort');
  });
  it('gruppiert nach Zeit, neueste zuerst', () => {
    const now = new Date(2026, 11, 19, 20, 0).getTime();
    expect(groupLabel(now - 30_000, now)).toBe('Gerade eben');
    expect(groupLabel(now - 3 * 3600_000, now)).toBe('Heute, 17 Uhr');
    expect(groupLabel(now - 24 * 3600_000, now)).toBe('Gestern');
    const l = new EventLog();
    l.add('alt', '', '#fff', now - 3 * 3600_000);
    l.add('neu', '', '#fff', now - 10_000);
    const g = groupEntries(l.list, now);
    expect(g[0].items[0].text).toBe('neu');
    expect(g).toHaveLength(2);
  });
});
