import { useEffect, useRef, useState } from 'react';
import type { LandView, SpaceLauncherView, SpaceUnitView, SpaceView } from '../../controller';
import { useGame, useSnapshot } from '../game-context';
import { HoldButton } from '../HoldButton';
import { CloseIcon } from '../icons';
import { ComputerTab, ProgramSheet } from '../ship/ComputerTab';

const num = (n: number, digits = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Was der Schub zeigt: Stärke und, wenn eingerastet, wohin. */
function thrustText(g: number, snap: string | undefined): string {
  if (g === 0) return 'kein Schub';
  return `${num(g, 1)} G${snap ? ` · ${snap}` : ''}`;
}

/** Die Teile des Systemflugs im Bereich Schiff (GUI-Handbuch *Systemflug*, 2026-11-30). */
export type FlightPart = 'flight' | 'battle';

/**
 * Das Blatt der Raumkarte (Ziehblatt bzw. Seitenspalte): im Teil *Flug* Raumrunde, Warnungen, Schiff,
 * Schub, Beiboote, Weiterreise; im Teil *Kampf* der Raumkampf (2026-11-30).
 */
export function SpaceCard({ space, part = 'flight' }: { space: SpaceView; part?: FlightPart }) {
  const game = useGame();
  const hidden = useSnapshot().hiddenHints;
  const flight = space.flight;
  const unit = flight?.units[flight.party];
  const fight = unit !== undefined && part === 'battle' && flight !== undefined && flight.units.some((u) => u.foe);
  return (
    <section className={`field-card scroll space-card${fight ? ' space-card-fight' : ''}`} aria-label="Systemflug">
      {/* Im Teil Kampf kein Kopf (Owner, 30. November 2026): Raumrunde und Phase stehen im Reiter, Ort und
          Dauer im Teil Flug; eingeklappt zeigt das Blatt die Schiffskarten. Ein ✕ gibt es nicht mehr: Der Flug
          steht in der Systemkarte (2026-12-07d) und endet mit „Landen“ (2026-12-07e). */}
      {!fight && flight && (
        <div className="globe-sheet-head" data-tray-peek>
          <h3>{`Systemflug · Raumrunde ${flight.round}${space.battle && flight.phase === 'fire' ? ' · Feuer' : ''}${flight.roundSeconds > 1000 ? ' · schnell' : ''}`}</h3>
        </div>
      )}
      {/* Ohne Begegnung ist die Raumrunde zehnmal so lang (2026-12-07e); der Kopf sagt es. */}
      {!fight && flight && <p className="globe-sheet-sub">{`${space.world.name} · seit ${flight.elapsed}${flight.roundSeconds > 1000 ? ` · Runde ${num(flight.roundSeconds)} s` : ''}`}</p>}
      {unit && part === 'battle' && flight && <SpaceBattlePanel space={space} />}
      {unit && part === 'flight' && (
        <>
          {unit.preview.impact !== undefined && !unit.crashed && (
            <p className="combat-hint space-warn" role="alert">
              {unit.preview.impact === 0 ? 'Aufschlag in dieser Runde!' : `Ohne Schub Aufschlag in ${unit.preview.impact} Raumrunde${unit.preview.impact === 1 ? '' : 'n'}!`}
            </p>
          )}
          {unit.preview.landing !== undefined && !unit.crashed && (
            <p className="combat-hint space-land" role="status">
              {unit.preview.landing.skims
                ? `${unit.preview.landing.round === 0 ? 'In dieser Runde' : `Ohne Schub in ${unit.preview.landing.round} Raumrunde${unit.preview.landing.round === 1 ? '' : 'n'}`} taucht ${unit.name} in ${unit.preview.landing.name} ein und schöpft Treibstoff (gut 6 Stunden); die Automatik bremst zuletzt selbst.`
                : `${unit.preview.landing.round === 0 ? `Landung auf ${unit.preview.landing.name} in dieser Runde` : `Ohne Schub Landung auf ${unit.preview.landing.name} in ${unit.preview.landing.round} Raumrunde${unit.preview.landing.round === 1 ? '' : 'n'}`}; die Landeautomatik bremst zuletzt selbst.`}
            </p>
          )}
          {space.world.giant && (
            <p className="combat-hint">
              {unit.streamlined ? `Langsam in die Wolken von ${space.world.name} eintauchen (höchstens ${num(space.landingKms)} km/s) füllt den Tank mit unraffiniertem Treibstoff.` : `${unit.designName} ist nicht stromlinienförmig und kann hier keinen Treibstoff schöpfen; in die Wolken fliegen ist ein Aufschlag.`}
            </p>
          )}
          {unit.crashed && <p className="combat-hint space-warn">{unit.name} ist aufgeschlagen; in Stufe 1 ohne Folgen. Landen geht sofort.</p>}
          <dl className="space-stats">
            <dt>{unit.craft ? 'Beiboot' : 'Schiff'}</dt>
            <dd>
              {unit.name} · {unit.designName} · {unit.maxG} G
            </dd>
            {unit.damage.length > 0 && (
              <>
                <dt>Schaden</dt>
                <dd className="negative">{unit.damage.join(', ')}</dd>
              </>
            )}
            <dt>Tank</dt>
            <dd>
              {unit.fuel} / {unit.fuelMax} t{unit.unrefined > 0 ? ` (${unit.unrefined} t unraffiniert)` : ''}
            </dd>
            <dt>Schub</dt>
            <dd>{thrustText(unit.thrustG, unit.snap)}</dd>
            <dt>Geschwindigkeit</dt>
            <dd>{num(unit.speed, 2)} km/s</dd>
            <dt>{space.world.radius === undefined ? 'Abstand' : 'Höhe'}</dt>
            <dd>{num(unit.altitude)} km</dd>
            <dt>Schwerkraft hier</dt>
            <dd>{num(unit.gravity, 3)} G</dd>
          </dl>
          {flight.units.filter((u) => !u.foe).length > 1 && (
            <p className="globe-sheet-sub">
              {`Die Gruppe ist an Bord von ${unit.name}; nur sie landet. ${flight.units
                .filter((u) => !u.party && !u.foe)
                .map((u) => `${u.name} fliegt ${u.crashed ? 'nicht mehr (Aufschlag)' : 'ohne die Gruppe'}`)
                .join(', ')}. Was ohne die Gruppe fliegt, bleibt beim Beenden in der Umlaufbahn.`}
            </p>
          )}
          {flight.phase === 'thrust' && unit.thrustG > 0 && (
            <p className="space-craft">
              <button type="button" className="ghost compact" onClick={() => game.setThrust(unit.index, undefined)}>
                Kein Schub
              </button>
            </p>
          )}
          {flight.dockHint && <p className="combat-hint">{flight.dockHint}</p>}
          {flight.highport && (
            // Andocken am Highport (2026-11-28b): wie ein Beiboot am Mutterschiff, ein Chip mit Grund.
            <div className="chips space-craft" role="group" aria-label="Highport">
              <button
                type="button"
                disabled={!flight.highport.armed && flight.highport.blocker !== undefined}
                title={flight.highport.armed ? 'Andockflug aufheben' : flight.highport.blocker ?? (flight.highport.now ? `Am ${flight.highport.name} andocken` : `Andockflug: mit der nächsten Bewegung am ${flight.highport.name} andocken`)}
                onClick={() => (flight.highport!.armed ? game.cancelHighportDock() : game.dockAtHighport())}
              >
                {flight.highport.armed ? `Andockflug zum ${flight.highport.name} ✓` : `Am ${flight.highport.name} andocken`}
              </button>
            </div>
          )}
          {flight.highport && !flight.highport.armed && flight.highport.blocker && <p className="combat-hint">{flight.highport.blocker}</p>}
          {(flight.launchable.length > 0 || flight.dockable.some((c) => c.id !== flight.dock?.id)) && (
            <div className="chips space-craft" role="group" aria-label="Beiboote">
              {flight.launchable.map((c) => (
                <button key={c.id} type="button" onClick={() => game.launchCraft(c.id)}>
                  {c.name} aussetzen
                </button>
              ))}
              {flight.dockable
                .filter((c) => c.id !== flight.dock?.id)
                .map((c) => (
                  <button key={c.id} type="button" onClick={() => (c.armed ? game.undockCraft(c.id) : game.dockCraft(c.id))} title={c.armed ? 'Andockflug aufheben' : undefined}>
                    {c.armed ? `${c.name} Andockflug ✓` : `${c.name} andocken`}
                  </button>
                ))}
            </div>
          )}
          {space.departure && (
            // Die Reise, die eine Begegnung beim Start unterbrach, geht weiter (2026-11-22b).
            <div className="space-departure">
              <button type="button" className="primary compact" title={space.departure.blocker} disabled={space.departure.blocker !== undefined} onClick={() => game.departFlight()}>
                {space.departure.label}
              </button>
              <p className="muted small">
                {space.departure.blocker ??
                  (space.departure.jump ? 'Ohne neuen Wurf beim Start; Fehlsprung bei 13+ auf 2W6, ohne DM der Sprunggrenzen.' : 'Ohne neuen Wurf beim Start; bei der Ankunft wird gewürfelt.')}
              </p>
            </div>
          )}
          {flight && <LandButton land={flight.land} named />}
          {/* Die Erklärung der Zieleingabe als Hinweis mit ✕ (GUI-Handbuch *Systemflug*, 2026-11-30). */}
          {!hidden.includes('spaceAim') && (
            <div className="shop-hint-box">
              <p className="muted shop-hint">Ist „Schub steuern“ an, vom weißen Punkt „ohne Schub“ aus ziehen oder in seinen Kreis tippen: Wohin der Finger zeigt, dort steht das Schiff nach der Runde; der Kreis ist der höchste Schub ({num(flight ? 0.005 * flight.roundSeconds * flight.roundSeconds : 5000)} km je G). Jede Raumrunde beginnt ohne Schub. Mit höchstens {num(space.landingKms)} km/s aufsetzen heißt landen; führt die Bahn auf die Oberfläche und reicht der Schub, bremst die Landeautomatik im letzten Stück selbst. Ist es aus, wählt ein Tipp im Kreis Welten, und ein Zug verschiebt die Karte.</p>
              <button type="button" className="icon-button" aria-label="Hinweis ausblenden" onClick={() => game.hideHint('spaceAim')}>
                <CloseIcon />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Das fremde Schiff, auf das die Hardpoints zielen: das gewählte, sonst das erste, das kämpft. */
function targetOf(space: SpaceView): SpaceUnitView | undefined {
  const flight = space.flight;
  if (!flight) return undefined;
  return flight.units[flight.target ?? -1] ?? flight.units.find((u) => u.foe && !u.wreck && !u.crashed);
}

/**
 * Der Raumkampf im Blatt (2026-11-23, Modell: docs/konzept-raumkampf.md, Entwurf: docs/mock/
 * raumkampf-ui.html): links die eigene Schiffskarte mit ▲/▼ durch die eigenen Schiffe, rechts das
 * Ziel mit ▲/▼ durch die fremden, darunter die Hardpoints über alle eigenen Schiffe – ein Tipp feuert
 * sofort. Die Knöpfe unten führt der `SpaceDock`.
 */
function SpaceBattlePanel({ space }: { space: SpaceView }) {
  const game = useGame();
  const ship = useSnapshot().ship;
  // Ein angetipptes Programm öffnet seine Detailseite an der Stelle des Blatts (2026-11-30).
  const [program, setProgram] = useState<{ readonly shipId: string; readonly id: string } | undefined>(undefined);
  const flight = space.flight!;
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const mine = flight.units.filter((u) => !u.foe);
  const foes = flight.units.filter((u) => u.foe);
  // Taucht ein fremdes Schiff auf, rückt das Blatt nach oben, damit man es sieht.
  useEffect(() => {
    const card = box.current?.closest('.space-card');
    if (card) card.scrollTop = 0;
  }, [foes.length]);
  if (foes.length === 0) return null;
  const compBoat = program === undefined ? undefined : ship?.ship?.computers.find((c) => c.shipId === program.shipId);
  const opened = program === undefined ? undefined : compBoat?.programs.find((p) => p.id === program.id);
  if (compBoat !== undefined && opened !== undefined) return <ProgramSheet boat={compBoat} program={opened} onClose={() => setProgram(undefined)} />;
  const own = mine[Math.min(shown, mine.length - 1)]!;
  // Eine fremde Rakete als Ziel der Laser (Owner, 30. November 2026): dann zeigt die Zielkarte sie.
  const aimMissile = flight.ordnance.find((o) => o.index === flight.target && o.kind === 'missile' && !o.own);
  const target = aimMissile === undefined ? targetOf(space) : undefined;
  const page = (list: number, at: number, set: (n: number) => void) => (list < 2 ? undefined : () => set((at + list - 1) % list));
  const next = (list: number, at: number, set: (n: number) => void) => (list < 2 ? undefined : () => set((at + 1) % list));
  const up = page(mine.length, Math.min(shown, mine.length - 1), setShown);
  const down = next(mine.length, Math.min(shown, mine.length - 1), setShown);
  // Alle Ziele in einer Reihe (Owner, 30. November 2026): erst die fremden Schiffe, dann die fremden
  // Raketen; gewählt wird nur hier an der Zielkarte mit ▲/▼.
  const foeMissiles = flight.ordnance.filter((o) => o.kind === 'missile' && !o.own);
  const aims = [...foes.map((f) => f.index), ...foeMissiles.map((o) => o.index)];
  const aimAt = Math.max(0, aims.indexOf(aimMissile?.index ?? target?.index ?? -1));
  const foeUp = aims.length < 2 ? undefined : () => game.spaceTarget(aims[(aimAt + aims.length - 1) % aims.length]!);
  const foeDown = aims.length < 2 ? undefined : () => game.spaceTarget(aims[(aimAt + 1) % aims.length]!);
  const aimCount = aims.length < 2 ? undefined : `${aimAt + 1}/${aims.length}`;
  const aimName = aimMissile?.name.split(' · ')[0] ?? target?.name;
  const fireOpen = flight.phase === 'fire';
  // Die Waffen als eine Reihe verbundener Gruppen (Owner, 30. November 2026): eine Gruppe je Hardpoint,
  // vorn die Ziffer des Schiffs, das feuert; keine Einteilung nach Schiffen.
  const groups = mine.flatMap((ship) =>
    [...new Set([...ship.hardpoints.map((h) => h.turret), ...ship.launchers.map((l) => l.turret)])]
      .sort((x, y) => x - y)
      .map((turret) => ({ ship, turret, gun: ship.hardpoints.find((h) => h.turret === turret), launcher: ship.launchers.find((l) => l.turret === turret) })),
  );
  // Was ein ganzes Schiff aufhält, steht als Zeile darunter (je Grund einmal); was nur einen Hardpoint
  // betrifft (gefeuert, leer, ausgefallen), sagt der Titel des Knopfs.
  const hints = [
    ...new Set(
      !fireOpen
        ? []
        : groups.flatMap(({ ship, gun, launcher }) =>
            [gun && !gun.fired ? gun.blocker : undefined, ...(launcher ? [pressOf(launcher, 'missile').blocker, pressOf(launcher, 'sand').blocker] : [])]
              .filter((b): b is string => b !== undefined && !b.includes('Hardpoint') && b !== 'Erst die Bewegung abwarten.')
              .map((b) => (mine.length > 1 && !b.includes(ship.name) ? `${ship.name}: ${b}` : b)),
          ),
    ),
  ];
  const unarmed = mine.filter((ship) => !groups.some((g) => g.ship === ship));
  const stocked = mine.filter((ship) => ship.launchers.length > 0);
  const incoming = [...foeMissiles.reduce((m, o) => m.set(o.target ?? '?', (m.get(o.target ?? '?') ?? 0) + 1), new Map<string, number>())];
  const ownMissiles = flight.ordnance.filter((o) => o.kind === 'missile' && o.own).length;
  const sandLeft = Math.max(0, ...flight.ordnance.filter((o) => o.kind === 'sand').map((o) => o.rounds ?? 0));
  return (
    <div className="space-battle" aria-label="Raumkampf" ref={box}>
      {/* Die Karten zeigen nur, was im Kampf zählt (Owner, 30. November 2026): Name, eine Zeile Kennzahlen,
          Treffer nur, wenn es welche gibt. Mein Schiff blau, das Ziel rot umrandet. */}
      <div className="rk-cards" data-tray-peek>
        <div className="space-foe rk-card rk-own" role="group" aria-label="Mein Schiff">
          <p className="space-foe-head">
            <b>
              {own.mark} {own.name}
            </b>
          </p>
          <p className="space-foe-stats">
            {num(own.speed, 2)} km/s · {own.maxG} G
          </p>
          {own.damage.length > 0 && <p className="space-foe-damage">Treffer: {own.damage.join(', ')}</p>}
          <Pager up={up} down={down} label="eigenes Schiff" />
        </div>
        {aimMissile ? (
          <div className="space-foe rk-card" role="group" aria-label="Ziel" title="Ein Lasertreffer zerstört sie.">
            <p className="space-foe-head">
              <b>{aimMissile.name}</b>
            </p>
            <p className="space-foe-stats">
              <span className="space-intent intent-greift">Rakete</span> → {aimMissile.target ?? '?'} · {aimMissile.bands} RB{aimMissile.sight ? '' : ' · verdeckt'}
            </p>
            <Pager up={foeUp} down={foeDown} label="Ziel" count={aimCount} />
          </div>
        ) : target ? (
          <div className={`space-foe rk-card${target.wreck ? ' wreck' : ''}`} role="group" aria-label="Ziel" title={target.designName}>
            <p className="space-foe-head">
              <b>
                {target.mark} {target.name}
              </b>
            </p>
            <p className="space-foe-stats">
              <span className={`space-intent intent-${target.wreck ? 'wreck' : (target.intent ?? '').split(' ')[0]}`}>{target.wreck ? 'Wrack' : target.intent}</span> {target.lasers} Laser · {target.bands} RB{target.rangeDm !== 0 ? ` (DM ${target.rangeDm})` : ''}
              {target.sight ? '' : ' · verdeckt'}
            </p>
            {target.damage.length > 0 && <p className="space-foe-damage">Treffer: {target.damage.join(', ')}</p>}
            <Pager up={foeUp} down={foeDown} label="Ziel" count={aimCount} />
          </div>
        ) : (
          <p className="combat-hint">Kein fremdes Schiff mehr im Ziel.</p>
        )}
      </div>

      <h4 className="section-title">Waffen</h4>
      <div className="rk-weapons" role="group" aria-label="Waffen">
        {groups.map(({ ship, turret, gun, launcher }) => (
          <div key={`${ship.index}-${turret}`} className="rk-hp" role="group" aria-label={`${ship.name} · Hardpoint ${turret + 1}`}>
            <span className="rk-hp-no mono" title={ship.name}>
              {ship.mark.slice(1)}
            </span>
            {gun && (
              <button
                type="button"
                disabled={gun.blocker !== undefined || !fireOpen}
                title={!fireOpen ? 'Erst die Bewegung abwarten' : (gun.blocker ?? `Feuert auf ${aimName ?? 'kein Ziel'}${dmText(ship, gun.label)}`)}
                onClick={() => game.fireHardpoint(ship.index, turret)}
              >
                <span>{gun.label}</span>
                <span className="rk-hp-need mono">{gun.need}</span>
                {gun.fired && <span className="rk-done">✓</span>}
              </button>
            )}
            {launcher?.hasRack && <LaunchButton launcher={launcher} kind="missile" aim={aimName} onLaunch={() => game.launchOrdnance(ship.index, turret, 'missile')} onReload={() => game.reloadHardpoint(ship.index, turret, 'missile')} />}
            {launcher?.hasCaster && <LaunchButton launcher={launcher} kind="sand" aim={aimName} onLaunch={() => game.launchOrdnance(ship.index, turret, 'sand')} onReload={() => game.reloadHardpoint(ship.index, turret, 'sand')} />}
          </div>
        ))}
      </div>
      {hints.map((h) => (
        <p key={h} className="combat-hint">
          {h}
        </p>
      ))}
      {stocked.length > 0 && (
        <p className="combat-hint">
          Vorrat: {stocked.map((s) => `${stocked.length > 1 ? `${s.mark.slice(1)} · ` : ''}${s.stock.missiles} Raketen, ${s.stock.sand} Sand`).join(' · ')}
        </p>
      )}
      {unarmed.length > 0 && <p className="combat-hint">{unarmed.map((s) => s.name).join(', ')}: keine Waffen.</p>}
      {(incoming.length > 0 || ownMissiles > 0 || sandLeft > 0) && (
        <p className="combat-hint rk-ordnance-list">
          {[
            ...incoming.map(([who, n]) => `⚠ ${n} ${n === 1 ? 'Rakete' : 'Raketen'} im Anflug auf ${who}`),
            ...(ownMissiles > 0 ? [`${ownMissiles} eigene ${ownMissiles === 1 ? 'Rakete' : 'Raketen'} unterwegs`] : []),
            ...(sandLeft > 0 ? [`Sand hält noch ${sandLeft} ${sandLeft === 1 ? 'Runde' : 'Runden'}`] : []),
          ].join(' · ')}
        </p>
      )}

      {mine.flatMap((ship) =>
        ship.repair === undefined
          ? []
          : [
              <div key={`repair-${ship.index}`} className="rk-repair">
                <h4 className="section-title">
                  Schadenskontrolle · {mine.length > 1 ? `${ship.name} · ` : ''}
                  {ship.repair.engineer === undefined ? 'kein Engineer' : `${ship.repair.engineer} (Engineering ${ship.repair.skill})`}
                </h4>
                <div className="chips rk-hardpoints" role="group" aria-label={`Schadenskontrolle ${ship.name}`}>
                  {ship.repair.hits.map((h) => (
                    <button key={h.at} type="button" disabled={ship.repair!.blocker !== undefined} title={ship.repair!.blocker ?? `${h.label} flicken`} onClick={() => game.controlDamage(ship.index, h.at)}>
                      <span>{h.label}</span>
                      <span className="rk-hp-need mono">{ship.repair!.need}+</span>
                    </button>
                  ))}
                </div>
                <p className="combat-hint">{ship.repair.blocker ?? `Einmal je Raumrunde: 2W6 + Engineering, 9+ flickt den Treffer; er wirkt dann nicht mehr, die Werft berechnet ihn trotzdem.`}</p>
              </div>,
            ],
      )}

      {/* Der Rechner im Raumkampf (Owner, 30. November 2026): Programme tauschen, etwa Maneuver gegen Launch. */}
      {ship?.ship !== undefined && (
        <div className="rk-computer">
          <h4 className="section-title">Computer</h4>
          <ComputerTab ship={ship} onOpenProgram={(shipId, id) => setProgram({ shipId, id })} />
        </div>
      )}
    </div>
  );
}

/** ▲/▼ an der rechten Kartenseite: blättert durch die Schiffe dieser Seite; dazwischen, wenn gegeben, „2/4“. */
function Pager({ up, down, label, count }: { up: (() => void) | undefined; down: (() => void) | undefined; label: string; count?: string | undefined }) {
  if (up === undefined || down === undefined) return null;
  return (
    <>
      <button type="button" className="rk-page" aria-label={`Vorheriges ${label}`} onClick={up}>
        ▲
      </button>
      {count !== undefined && <span className="rk-page-count mono">{count}</span>}
      <button type="button" className="rk-page down" aria-label={`Nächstes ${label}`} onClick={down}>
        ▼
      </button>
    </>
  );
}

/** Was ein Tipp auf Rakete bzw. Sand tut (2026-11-30b): mit Munition starten, leer nachladen; und warum es nicht geht. */
function pressOf(l: SpaceLauncherView, kind: 'missile' | 'sand'): { readonly empty: boolean; readonly blocker: string | undefined } {
  const empty = (kind === 'missile' ? l.missiles : l.sand) === 0;
  if (kind === 'missile' ? !l.hasRack : !l.hasCaster) return { empty, blocker: undefined };
  return { empty, blocker: empty ? (kind === 'missile' ? l.reloadMissileBlocker : l.reloadSandBlocker) : kind === 'missile' ? l.missileBlocker : l.sandBlocker };
}

/** Die DMs eines Lasers für den Titel des Knopfs, z. B. „ · 8 − 1 Entfernung → 9+ auf 2W6“. */
function dmText(ship: SpaceUnitView, label: string): string {
  const lines = ship.fire.filter((w) => label.endsWith(w.weapon));
  return lines.map((w) => ` · ${w.parts.length === 0 ? '' : `8 ${w.parts.map((p) => `${p.dm < 0 ? '−' : '+'} ${Math.abs(p.dm)} ${p.label}`).join(' ')} → `}${w.need}+ auf 2W6`).join('');
}

/**
 * Rakete oder Sand in der Gruppe eines Hardpoints (Owner, 30. November 2026): Tippen startet; ist das
 * Magazin leer, lädt Tippen nach; lange drücken lädt immer nach. Kein eigener Knopf zum Nachladen.
 */
function LaunchButton({ launcher, kind, aim, onLaunch, onReload }: { launcher: SpaceLauncherView; kind: 'missile' | 'sand'; aim: string | undefined; onLaunch: () => void; onReload: () => void }) {
  const { empty, blocker } = pressOf(launcher, kind);
  const reload = kind === 'missile' ? launcher.reloadMissileBlocker : launcher.reloadSandBlocker;
  const name = kind === 'missile' ? 'Rakete' : 'Sand';
  const loaded = kind === 'missile' ? launcher.missiles : launcher.sand;
  const what = empty ? 'Leer: tippen lädt aus dem Vorrat nach' : kind === 'missile' ? `Startet auf ${aim ?? 'kein Ziel'}, fliegt ab der nächsten Bewegung und lenkt sich selbst` : 'Stößt eine Sandwolke aus; sie schützt vor Lasern und Raketen';
  const title = blocker ?? `${what}${!empty && reload === undefined ? ' · lange drücken: nachladen (der Hardpoint ist dann für diese Runde fertig)' : ''}`;
  return (
    <HoldButton
      className={empty ? 'rk-empty' : ''}
      disabled={blocker !== undefined && (empty || reload !== undefined)}
      label={empty ? `${name} nachladen` : `${name} ${kind === 'missile' ? 'starten' : 'ausstoßen'} (${loaded} bereit)`}
      hint="Lange drücken: nachladen"
      title={title}
      onPress={empty ? onReload : onLaunch}
      onHold={onReload}
    >
      <span>{name}</span>
      <span className="rk-hp-need mono">{empty ? '⟳' : loaded}</span>
    </HoldButton>
  );
}

/** Ohne fremdes Schiff: eine Schiffsbegegnung würfeln oder eins von Hand auftauchen lassen. */
/** Fremde Schiffe würfeln oder von Hand wählen (seit 2026-11-30 im Bereich Begegnung, Abschnitt *Raumbegegnung*). */
export function EncounterChoice({ space }: { space: SpaceView }) {
  const game = useGame();
  const [choosing, setChoosing] = useState(false);
  const [design, setDesign] = useState('A');
  const [intent, setIntent] = useState<'attack' | 'flee' | 'ignore'>('attack');
  if (space.encounterBlocker !== undefined) return null;
  return (
    <div className="space-battle">
      <h4 className="section-title">Raumbegegnung</h4>
      <div className="space-encounter">
        <button type="button" className="ghost compact" onClick={() => game.rollShipEncounter()}>
          Schiffsbegegnung würfeln
        </button>
        <button type="button" className="ghost compact" aria-pressed={choosing} onClick={() => setChoosing(!choosing)}>
          Von Hand …
        </button>
      </div>
      <p className="muted small">Starship Encounter Table (SE 13), {space.encounterColumn}.</p>
      {choosing && (
        <div className="space-encounter">
          <select aria-label="Entwurf des fremden Schiffs" value={design} onChange={(e) => setDesign(e.target.value)}>
            {space.designs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select aria-label="Absicht" value={intent} onChange={(e) => setIntent(e.target.value as typeof intent)}>
            <option value="attack">greift an</option>
            <option value="flee">flieht</option>
            <option value="ignore">beachtet die Gruppe nicht</option>
          </select>
          <button
            type="button"
            className="ghost compact"
            onClick={() => {
              setChoosing(false);
              game.placeFoe(design, intent);
            }}
          >
            Auftauchen lassen
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Die Aktionsleiste unten auf der Raumkarte (2026-11-23, Entwurf: docs/mock/raumkampf-ui.html): Launch bzw.
 * Andocken und die Schalter „Schub steuern“ (2026-12-07h) und „Schnell“ (2026-12-07i) links, rechts der eine Knopf durch die Phasen – „Bewegen“ führt den Schub aus, im Raumkampf
 * folgt „End Turn“ mit dem Feuer der fremden Schiffe. Ohne Systemflug: der Start.
 */
/**
 * „Landen“ (2026-12-07e, ersetzt „Systemflug beenden“): Ein Tipp landet, wenn die Welt nah genug ist,
 * sonst sagt er, warum nicht und dass lange drücken trotzdem landet. Am Gasriesen landet niemand.
 * Gelandet wird auf der Welt von `land` (2026-12-07g): im Bereich Schiff die nächste der Szene, an einer
 * Weltkarte diese; `named` schreibt sie auf den Knopf.
 */
export function LandButton({ land, named = false, className = 'ghost compact' }: { land: LandView; named?: boolean; className?: string }) {
  const game = useGame();
  const [nudged, setNudged] = useState(false);
  const blocker = land.blocker;
  const far = blocker === undefined ? undefined : land.force ? `${blocker} Lange drücken landet trotzdem.` : blocker;
  const label = named ? `Landen auf ${land.name}` : 'Landen';
  return (
    <>
      <HoldButton
        className={className}
        label={label}
        hint="Lange drücken: auch von weit weg landen"
        title={far ?? `Auf ${land.name} landen; lange drücken landet auch von weit weg`}
        disabled={!land.force}
        onPress={() => (blocker === undefined ? game.land(false, land.world) : setNudged(true))}
        onHold={() => game.land(true, land.world)}
      >
        {label}
      </HoldButton>
      {nudged && far && (
        <p className="small-label fight-nudge" role="status">
          {far}
        </p>
      )}
    </>
  );
}

/** G so gerundet, wie die App Schub anzeigt (0,1 G). */
const gLabel = (g: number): string => (Math.round(g * 10) / 10).toLocaleString('de-DE', { maximumFractionDigits: 1 });

export function SpaceDock({ space }: { space: SpaceView }) {
  const game = useGame();
  const flight = space.flight;
  // Ohne Systemflug keine Aktionsleiste: Begonnen wird er mit „Starten“ (2026-12-07d).
  if (!flight) return undefined;
  const thrust = flight.phase === 'thrust';
  const launchable = flight.launchable;
  const dock = flight.dock;
  // Der eine Platz in der Aktionsleiste: „Andocken“ zurück zum Mutterschiff, sobald die Gruppe in einem Small
  // Craft sitzt, sonst „Launch“ aus dem Stapel (2026-11-23). Auf der Welt aufsetzen heißt im Modell
  // „Landen“ und bleibt die Landeautomatik. Der Knopf ist in beiden Phasen zu haben: Wer heimfliegt,
  // dockt auch nach dem Feuer noch an. Weiter als 100 km weg ist kein Grund: „Andocken“ setzt dann
  // den Andockflug und dockt mit der nächsten Bewegung an (2026-11-23c).
  // Warum „Launch“ bzw. „Andocken“ gesperrt ist, steht (wie im Vorbild vom Feld) als Zeile über der
  // Aktionsreihe – auf dem Handy sieht man den Titel nicht.
  const hint = dock === undefined ? (launchable.length === 0 ? 'Launch: Kein Beiboot am Mutterschiff.' : !thrust ? 'Launch: Beiboote startet man vor der Bewegung.' : undefined) : dock.blocker !== undefined ? `Andocken: ${dock.blocker}.` : undefined;
  return (
    <>
      {hint && <p className="combat-hint">{hint}</p>}
      <div className="actions oracle-actions space-actions">
        {dock === undefined ? (
          <button
            type="button"
            className="action dice"
            disabled={launchable.length === 0 || !thrust}
            title={launchable.length === 0 ? 'Kein Beiboot am Mutterschiff' : thrust ? 'Nächstes Beiboot aus dem Stapel frei' : 'Beiboote startet man vor der Bewegung'}
            onClick={() => launchable[0] !== undefined && game.launchCraft(launchable[0].id)}
          >
            Launch{launchable.length > 0 ? ` (${launchable.length})` : ''}
          </button>
        ) : (
          <button
            type="button"
            className="action draw"
            disabled={dock.blocker !== undefined}
            title={
              dock.armed
                ? `Andockflug: dockt mit der nächsten Bewegung an ${dock.mother} an – nochmal tippen hebt ihn auf`
                : dock.blocker ?? (dock.now ? `${dock.name} an ${dock.mother} andocken` : `Heimflug: ${gLabel(dock.g)} G bis ${dock.mother}, ${dock.name} hat ${gLabel(dock.maxG)} G`)
            }
            onClick={() => (dock.armed ? game.undockCraft(dock.id) : game.dockCraft(dock.id))}
          >
            {dock.armed ? 'Andocken ✓' : 'Andocken'}
          </button>
        )}
        {/* An der Stelle von „Anlanden“ und „Entern“ (die kommen später ans jeweilige Ziel) der Schalter „Schub
            steuern“ (Owner, 7. Dezember 2026, 2026-12-07h): aus, wählt ein Finger im Zielkreis Welten, verschiebt und zoomt. */}
        <button
          type="button"
          className="action dice"
          aria-pressed={flight.steer}
          title={flight.steer ? 'Ein Finger im Zielkreis setzt den Schub; tippen schaltet aus' : 'Der Zielkreis setzt keinen Schub: Welten wählen, verschieben, zoomen; tippen schaltet ein'}
          onClick={() => game.toggleSteer()}
        >
          Schub steuern
          <span className="action-sub">{flight.steer ? 'an' : 'aus'}</span>
        </button>
        {/* Schalter „Schnell“ (Owner, 7. Dezember 2026, 2026-12-07i): ohne Begegnung Raumrunden zu 10.000 statt 1.000 s. */}
        <button
          type="button"
          className="action dice"
          aria-pressed={flight.fast && flight.fastBlocker === undefined}
          disabled={flight.fastBlocker !== undefined}
          title={flight.fastBlocker ?? (flight.fast ? 'Raumrunden zu 10.000 s; tippen: zu 1.000 s' : 'Raumrunden zu 1.000 s; tippen: zu 10.000 s')}
          onClick={() => game.toggleSlow()}
        >
          Schnell
          <span className="action-sub">{flight.fastBlocker !== undefined ? 'Begegnung' : flight.fast ? '10.000 s' : '1.000 s'}</span>
        </button>
        <button type="button" className="action draw" title={thrust ? 'Schub der Runde ausführen' : 'Salve schließen: die fremden Schiffe feuern, dann die nächste Raumrunde'} onClick={() => (thrust ? game.runRound() : game.endTurn())}>
          {thrust ? 'Bewegen' : 'End Turn'}
        </button>
      </div>
    </>
  );
}
