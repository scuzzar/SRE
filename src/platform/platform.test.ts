import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { appendLog, createCampaign, createDemoCampaign, designTurrets, startFlight, type Campaign, type Character, type LogEntry } from '../model';
import { fixedClock } from '../model/testing';
import { systemClock } from './clock';
import { cryptoRandom } from './random';
import { DexieCampaignRepository, MemoryCampaignRepository, requestDurable, upgraded } from './repository';

describe('cryptoRandom', () => {
  it('bleibt im Bereich und trifft jeden Wert', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const value = cryptoRandom.int(1, 6);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
      seen.add(value);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('weist leere Bereiche zurück', () => {
    expect(() => cryptoRandom.int(3, 2)).toThrow(RangeError);
  });
});

describe('requestDurable', () => {
  const storage = (persisted: boolean, persist: boolean) => {
    const calls = { persist: 0 };
    return {
      calls,
      persisted: async () => persisted,
      persist: async () => {
        calls.persist++;
        return persist;
      },
    };
  };

  it('fragt nicht noch einmal, wenn der Speicher schon dauerhaft ist', async () => {
    const granted = storage(true, false);
    expect(await requestDurable(granted)).toBe(true);
    expect(granted.calls.persist).toBe(0);
  });

  it('bittet sonst darum und meldet die Antwort', async () => {
    expect(await requestDurable(storage(false, true))).toBe(true);
    expect(await requestDurable(storage(false, false))).toBe(false);
  });

  it('weiß nichts, wo der Browser das nicht kennt oder ablehnt', async () => {
    expect(await requestDurable(undefined)).toBeUndefined();
    expect(await requestDurable({ persisted: async () => false, persist: async () => Promise.reject(new Error('nein')) })).toBeUndefined();
  });
});

describe('systemClock', () => {
  it('liefert einen ISO-Zeitstempel', () => {
    expect(systemClock.now()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});

describe.each([
  ['Dexie', () => new DexieCampaignRepository(`test-${Math.random()}`).open()],
  ['Arbeitsspeicher', async () => new MemoryCampaignRepository()],
])('Speicher (%s)', (_, open) => {
  it('ist anfangs leer und gibt die gespeicherten Kampagnen zurück', async () => {
    const repository = await open();
    expect(await repository.list()).toEqual([]);
    expect(await repository.loadOpen()).toBeUndefined();
    const campaign = appendLog(createCampaign(), { kind: 'dice', at: '2026-10-23T14:00:00.000Z', dice: [3, 4] });
    const other = createCampaign([], 'Zweite', 'k2');
    await repository.save(campaign);
    await repository.save(other);
    await repository.saveOpen('k2');
    expect([...(await repository.list())].sort((a, b) => a.id.localeCompare(b.id))).toEqual([campaign, other]);
    expect(await repository.loadOpen()).toBe('k2');
    await repository.remove('k1');
    expect(await repository.list()).toEqual([other]);
  });
});

describe('Ältere Spielstände', () => {
  it('bekommen einen Sektor ohne Namen, alle Subsektoren normal, wenn sie von davor sind (2026-12-12)', () => {
    const { sector: _, ...old } = createDemoCampaign(fixedClock());
    void _;
    const sector = upgraded(old as unknown as Campaign).sector;
    expect(sector.name).toBeUndefined();
    expect(sector.subsectors).toHaveLength(16);
    expect(sector.subsectors.every((s) => s.density === 'standard' && s.name === undefined)).toBe(true);
  });

  it('bekommen eine leere Liste der Missionen, wenn sie von davor sind (2026-11-18)', async () => {
    const { missions: _, ...old } = createDemoCampaign(fixedClock());
    void _;
    expect(upgraded(old as unknown as Campaign).missions).toEqual([]);
    const repository = await new DexieCampaignRepository(`test-${Math.random()}`).open();
    await repository.save(old as unknown as Campaign);
    expect((await repository.list())[0]?.missions).toEqual([]);
  });

  it('ein Systemflug ohne gespeicherte Dauer bekommt sie wie früher aus der Raumrunde (2026-12-07e)', async () => {
    const clock = fixedClock();
    const demo = createDemoCampaign(clock);
    const flying = startFlight(demo, demo.location!.world, clock);
    const { elapsed: _, ...flight } = { ...flying.flight!, round: 3 };
    void _;
    const old = { ...flying, flight } as unknown as Campaign;
    expect(upgraded(old).flight?.elapsed).toBe(2000);
    const repository = await new DexieCampaignRepository(`test-${Math.random()}`).open();
    await repository.save(old);
    expect((await repository.list())[0]?.flight?.elapsed).toBe(2000);
  });

  it('Missionen von vor den Beteiligten bekommen eine leere Liste (2026-11-18b)', () => {
    const demo = createDemoCampaign(fixedClock());
    const old = { ...demo, missions: [{ id: 'm1', title: 'Alt', text: '', state: 'open', retired: false, places: [] }] } as unknown as Campaign;
    expect(upgraded(old).missions[0]?.people).toEqual([]);
  });

  it('machen aus dem Aufenthaltsort und dem Ort eines NSC als Text einen Ort (2026-11-14j)', async () => {
    const demo = createDemoCampaign(fixedClock());
    const old = {
      ...demo,
      location: '0405',
      characters: demo.characters.map((c, i) => (i === 0 ? { ...c, npc: true, role: 'other', place: '0405' } : c)),
    } as unknown as Campaign;
    const back = upgraded(old);
    expect(back.location).toEqual({ world: '0405' });
    expect(back.characters[0]?.place).toEqual({ world: '0405' });
    // Auch über den Speicher, wie beim Start der App.
    const repository = await new DexieCampaignRepository(`test-${Math.random()}`).open();
    await repository.save(old);
    expect((await repository.list())[0]?.location).toEqual({ world: '0405' });
  });

  it('machen aus einem abgestellten Fahrzeug (parked) Zurückgelassenes (leftAt, 2026-12-10)', async () => {
    const demo = createDemoCampaign(fixedClock());
    const old = {
      ...demo,
      stash: [
        { of: 'vehicle-ground-car', count: 1, parked: { world: '0405', cell: 3 } },
        { of: 'vehicle-ground-car', count: 1, leftAt: { world: '0405', cell: 3 } },
        { of: 'vehicle-air-raft', count: 1 },
      ],
    } as unknown as Campaign;
    const expected = [
      { of: 'vehicle-ground-car', count: 2, leftAt: { world: '0405', cell: 3 } },
      { of: 'vehicle-air-raft', count: 1 },
    ];
    expect(upgraded(old).stash).toEqual(expected);
    // Auch über den Speicher, wie beim Start der App.
    const repository = await new DexieCampaignRepository(`test-${Math.random()}`).open();
    await repository.save(old);
    expect((await repository.list())[0]?.stash).toEqual(expected);
  });

  it('lesen eine Kartenauswahl mit einem Eintrag als Text noch ein', async () => {
    const old = { kind: 'card', at: '2026-10-23T14:00:00.000Z', items: [{ picked: 'event.verb.3' }] } as unknown as LogEntry;
    const campaign = appendLog(createCampaign(), old);
    expect(upgraded(campaign).log).toEqual([{ kind: 'card', at: '2026-10-23T14:00:00.000Z', items: [{ picked: ['event.verb.3'] }] }]);
    const repository = await new DexieCampaignRepository(`test-${Math.random()}`).open();
    await repository.save(campaign);
    expect((await repository.list())[0]?.log).toEqual(upgraded(campaign).log);
  });

  it('machen aus dem einen Text einer alten Notiz Kopf und Körper (vor dem Stift 2026-12-03)', async () => {
    const old = [
      { kind: 'note', at: '2026-12-01T09:00:00.000Z', text: 'Wir landen auf Regina.\nDie Werft will drei Tage.' },
      { kind: 'note', at: '2026-12-01T09:05:00.000Z', text: 'Nur eine Zeile.' },
      { kind: 'card', at: '2026-12-01T09:10:00.000Z', question: 'Ist Halvek ehrlich?', oracle: 61, odds: 'low', chance: 25, items: [] },
      { kind: 'note', at: '2026-12-01T09:15:00.000Z', head: { text: 'Jünger, schon mit Kopf' }, body: { text: 'und Körper' } },
    ] as unknown as LogEntry[];
    const campaign = old.reduce((c, e) => appendLog(c, e), createCampaign());
    const log = upgraded(campaign).log;
    // Die erste Zeile wird der Kurztext, der Rest der Körper; zusammen wieder der alte Text.
    expect(log[0]).toEqual({ kind: 'note', at: '2026-12-01T09:00:00.000Z', head: { text: 'Wir landen auf Regina.' }, body: { text: 'Die Werft will drei Tage.' } });
    expect(log[1]).toEqual({ kind: 'note', at: '2026-12-01T09:05:00.000Z', head: { text: 'Nur eine Zeile.' } });
    expect(log[2]).toMatchObject({ kind: 'card', question: { text: 'Ist Halvek ehrlich?' } });
    expect(log[3]).toEqual({ kind: 'note', at: '2026-12-01T09:15:00.000Z', head: { text: 'Jünger, schon mit Kopf' }, body: { text: 'und Körper' } });
    // Auch über den Speicher, wie beim Start der App; ohne diese Umstellung fehlt der Kopf und die App stürzt ab.
    const repository = await new DexieCampaignRepository(`test-${Math.random()}`).open();
    await repository.save(campaign);
    expect((await repository.list())[0]?.log).toEqual(log);
  });

  it('übernehmen Hexfelder mit gespeicherten Würfen als Werte und ergänzen fehlende Hexfelder', () => {
    const rolls = [
      { kind: 'occurrence', dice: [2], dm: 0, target: 4 },
    ];
    const old = { ...createCampaign(), hexes: [{ column: 1, row: 2, rolls }] } as unknown as Campaign;
    expect(upgraded(old).hexes).toEqual([{ column: 1, row: 2, empty: true, worlds: [] }]);
    const without = { ...createCampaign(), hexes: undefined } as unknown as Campaign;
    expect(upgraded(without).hexes).toEqual([]);
  });

  it('übernehmen Hexfelder mit den Werten der Welt am Feld (vor 2026-11-20b) als Feld mit Hauptwelt', () => {
    const flat = { column: 2, row: 7, empty: false, name: 'Regina', navalBase: false, scoutBase: true, gasGiant: true, uwp: { starport: 12, size: 7, atmosphere: 8, hydrographics: 8, population: 5, government: 4, law: 5, tech: 7 }, note: 'Werft' };
    const old = { ...createCampaign(), hexes: [flat, { column: 1, row: 1, empty: true, uwp: {} }] } as unknown as Campaign;
    expect(upgraded(old).hexes).toEqual([
      { column: 2, row: 7, empty: false, navalBase: false, scoutBase: true, gasGiant: true, main: '0207', worlds: [{ id: '0207', kind: 'world', name: 'Regina', uwp: flat.uwp, note: 'Werft' }] },
      { column: 1, row: 1, empty: true, worlds: [] },
    ]);
    expect(upgraded(upgraded(old)).hexes).toEqual(upgraded(old).hexes);
  });

  it('gibt Schiffen von vor den Turrets am Schiff (2026-11-21g) die des Entwurfs und ergänzt fehlende Felder (2026-11-22d)', () => {
    const demo = createDemoCampaign(fixedClock());
    const ship = demo.ships[0]!;
    // Ein Schiff von vor 2026-11-21g hält keine Turrets, von vor 2026-11-21f keinen unraffinierten Treibstoff; ein Small Craft von vor 2026-11-22 hat leere Turrets.
    const old = {
      ...demo,
      ships: [
        { ...ship, turrets: undefined, software: undefined, unrefined: undefined, retired: undefined },
        { id: 's9', design: 'boat', name: 'Boot', fuel: 1, cargo: 0, price: 0, turrets: [] },
      ],
    } as unknown as Campaign;
    const back = upgraded(old);
    expect(back.ships[0]?.turrets).toEqual(designTurrets(ship.design));
    expect(back.ships[0]?.software).toEqual([]);
    expect(back.ships[0]?.unrefined).toBe(0);
    expect(back.ships[0]?.retired).toBe(false);
    // Ein Small Craft mit leeren Turrets (von vor 2026-11-22) bekommt die des Entwurfs.
    expect(back.ships[1]?.turrets).toEqual(designTurrets('boat'));
    const armed = { ...demo, ships: [{ ...ship, turrets: [{ type: 'double', weapons: [] }] }] };
    expect(upgraded(armed).ships[0]?.turrets).toEqual([{ type: 'double', weapons: [] }]);
  });

  it('übernehmen die eine Kampagne aus der Zeit vor mehreren Kampagnen', async () => {
    const name = `test-${Math.random()}`;
    const old = new Dexie(name);
    old.version(1).stores({ campaigns: 'key' });
    const campaign: { -readonly [K in keyof Campaign]?: Campaign[K] } = createCampaign();
    delete campaign.id;
    await old.table('campaigns').put({ key: 'current', campaign });
    old.close();
    const repository = await new DexieCampaignRepository(name).open();
    const [loaded] = await repository.list();
    expect(loaded).toEqual({ ...campaign, id: 'current' });

    // Ein Charakter von vor „tot“ lebt.
    const older = { ...campaign.characters![0]!, dead: undefined } as unknown as Character;
    expect(upgraded({ ...createCampaign(), characters: [older] }).characters[0]?.dead).toBe(false);
    await repository.save({ ...loaded!, name: 'Spinward' });
    expect((await repository.list()).map((c) => [c.id, c.name])).toEqual([['current', 'Spinward']]);
  });

  it('machen aus NSC von vor 2026-11-08c Charaktere der Begegnung', () => {
    const upp = { str: 7, dex: 7, end: 7, int: 7, edu: 7, soc: 7 };
    const encounter = { id: 'e1', at: '2026-11-01T10:00:00.000Z', of: 14, reaction: 7, ended: false, band: 1, close: false, round: 1, acted: [], npcs: [{ id: 'n1', name: 'Ada Abara', leader: true, skill: 2, upp, wields: 'dagger' }] };
    const old = { ...createCampaign(), encounters: [encounter], log: [{ kind: 'attack', at: '2026-11-01T10:01:00.000Z', by: 'n1', victim: 'c1', with: 'dagger', armor: 'nothing', range: 'close', dice: [6, 6], dm: 0, target: 8 }] } as unknown as Campaign;
    const now = upgraded(old);
    expect(now.encounters[0]).toMatchObject({ leader: 'n1', npcs: [{ id: 'n1', name: 'Ada Abara', npc: true, wields: 'dagger', possessions: [{ of: 'dagger', count: 1 }] }] });
    expect(now.log[0]).toMatchObject({ for: 'n1', against: 'c1' });
    expect(now.log[0]).not.toHaveProperty('by');
  });

  it('geben Kampagnen von vor dem Charakter oben den ersten Lebenden', () => {
    const { focus, ...old } = createCampaign();
    expect(focus).toBe('c1');
    expect(upgraded(old).focus).toBe('c1');
    expect(upgraded({ ...old, characters: [] }).focus).toBeUndefined();
  });

  it('merken sich, ob die Charakterleiste eingeklappt ist', async () => {
    const repository = await new DexieCampaignRepository(`test-${Math.random()}`).open();
    expect(await repository.loadStripCollapsed()).toBe(false);
    await repository.saveStripCollapsed(true);
    expect(await repository.loadStripCollapsed()).toBe(true);
  });

  it('merken sich, welcher Hinweis weggeklickt ist', async () => {
    const repository = await new DexieCampaignRepository(`test-${Math.random()}`).open();
    expect(await repository.loadHiddenHints()).toEqual([]);
    await repository.saveHiddenHint('shop');
    expect(await repository.loadHiddenHints()).toEqual(['shop']);
  });
});

describe('Highport beim Laden aus dem Gerätespeicher (2026-11-28b)', () => {
  it('eine gespeicherte Welt mit Globus und Raumhafen B ohne Städte bekommt ihren Highport', () => {
    const demo = createDemoCampaign(fixedClock());
    const hex = demo.hexes[0]!;
    const main = hex.worlds.find((w) => w.id === hex.main)!;
    const echo = { ...main, name: 'Echo', uwp: { ...main.uwp, starport: 11, population: 1 }, populationMultiplier: 4, map: { landforms: 'o' } };
    const stored: Campaign = { ...demo, hexes: [{ ...hex, worlds: hex.worlds.map((w) => (w.id === main.id ? echo : w)) }, ...demo.hexes.slice(1)] };
    const map = upgraded(stored).hexes[0]!.worlds.find((w) => w.id === main.id)!.map!;
    expect(map.highport).toBe(0);
    expect(map.cities?.[0]).toMatchObject({ name: 'Echo Highport', population: 1, multiplier: 4, port: 'B' });
  });
});
