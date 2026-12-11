import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { WorldDmPart } from '../../model';
import type { LogItem, WorldAction, WorldLine, WorldView } from '../../controller';
import { HappenedList } from './HappenedList';
import { DiceView, THROW_MS, useTimeline } from '../Dice';
import { roleText, signed } from '../format';
import { useGame, useSnapshot } from '../game-context';
import { WorldIcon } from './WorldIcon';
import { animated, haptic, stopHaptics } from '../haptics';
import { HoldButton } from '../HoldButton';
import { BriefcaseIcon, CheckIcon, CloseIcon, DiceIcon, FlagIcon, GlobeIcon, NpcPinIcon, PeopleIcon, PinIcon, PsiIcon, RouteIcon, ShipIcon } from '../icons';
import { NameFromCard } from '../NameFromCard';
import { Form } from '../Form';
import { withLoading } from '../loading';
import { LandButton } from '../space/SpacePanel';

/** Wie lange das Ergebnis nach dem Landen braucht, bis es feststeht und die Knöpfe wieder gehen. */
const SETTLE_MS = 350;

/** Der DM in Teilen: der feste Teil der Formel ohne Namen („−7“), dann die Stellen mit Namen („Größe 7 +7“). */
function partsText(parts: readonly WorldDmPart[]): string {
  return parts.map((p) => (p.label ? ` ${p.label} ${signed(p.dm)}` : ` ${signed(p.dm)}`)).join('');
}

/** Der DM eines Wurfs; passen die Teile nicht zur festgehaltenen Summe, nur die Summe. */
function dmText(line: WorldLine): string {
  if (line.parts.length === 0 && line.dm === 0) return '';
  const fits = line.parts.reduce((sum, p) => sum + p.dm, 0) === line.dm;
  return fits ? partsText(line.parts) : ` ${signed(line.dm)}`;
}

/**
 * Die Weltkarte an der Stelle des Bereichs, schiebbar wie jedes angetippte Feld (Hexfeld im
 * Subsektor, Feld auf dem Globus): oben die Welt, wie sie gerade steht (UWP im Klartext, Basen,
 * Handelscodes); wieder geöffnet zeigt sie nur die Werte. Unten, wie die Aktionsleiste Notiz, Tag, 2W6,
 * Karte im Orakel: Solange sie entsteht, die Würfelbühne und der Knopf für den nächsten Wurf, wie in
 * der Charaktererschaffung; danach Hierher reisen, Gruppe platzieren und Öffnen
 * (`WorldActions`). Eingetragen ist ein Wurf schon, bevor die Würfel rollen; die Karte zeigt den
 * neuen Stand erst, wenn das Ergebnis unten feststeht. Ein Tippen irgendwo beendet die Animation.
 *
 * Eine andere Welt (oder keine mehr) fängt frisch an, wie neu geöffnet; das gleicht einem Neustart
 * über `key`, ohne dass dafür eine eigene Stelle im Baum nötig wäre, denn Feld und Aktionsleiste unten
 * stehen an zwei verschiedenen Stellen (`App.tsx`), aus demselben Aufruf. Für eine neue Welt aus der
 * Heimatwelt- bzw. Welt-eines-Terms-Wahl (`picking`), wo der Subsektor selbst schon ein Blatt ist,
 * baut `App.tsx` aus Feld und Aktionsleiste unten stattdessen ein eigenes Blatt obendrauf (`title` nennt es).
 */
export function useWorldDock(
  world: WorldView | undefined,
  here: boolean,
  travel: { readonly blocker: string | undefined; readonly inSystem?: boolean; readonly toShip?: boolean } | undefined,
  log: readonly LogItem[],
  logDays: readonly (string | undefined)[],
  /** Auf dem Globus: ✕ schließt nur das Blatt, und „Öffnen“ fehlt, weil der Globus schon offen ist. */
  onGlobe = false,
  /** Aufträge zu dieser Welt (2026-11-27); fehlt ohne Schiff. */
  orders: { readonly blocker: string | undefined } | undefined = undefined,
  /** Wie viele lebende NSC es gibt, und ob gerade ein Ort für eine Mission gewählt wird (2026-11-27). */
  extra: { readonly npcTotal: number; readonly missionPicking: { readonly title: string } | undefined } = { npcTotal: 0, missionPicking: undefined },
): { field: ReactNode; foot: ReactNode; title: string | undefined } {
  const game = useGame();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Was schon da war, als die Weltkarte aufging, rollt nicht noch einmal.
  const [seen, setSeen] = useState(world?.lines.length ?? 0);
  const [settled, setSettled] = useState(-1);
  const [shown, setShown] = useState(world);
  const [skips, setSkips] = useState(0);
  const [seenId, setSeenId] = useState(world?.id);
  if (world?.id !== seenId) {
    setSeenId(world?.id);
    setConfirmDiscard(false);
    setSeen(world?.lines.length ?? 0);
    setSettled(-1);
    setShown(world);
    setSkips(0);
  }
  if (!world) return { field: undefined, foot: undefined, title: undefined };

  const latest = world.lines.at(-1);
  // Ein Wurf aus dieser Sitzung der Weltkarte; ältere rollen nicht noch einmal.
  const fresh = latest !== undefined && latest.index >= seen;
  const animate = fresh && animated();
  const rolling = animate && settled < latest.index;
  if (!rolling && shown !== world) setShown(world);
  const view = rolling ? (shown ?? world) : world;
  // In Erschaffung; eine fertige Welt ohne Temperatur würfelt sie nur nach.
  const running = world.step !== 'done';
  const hasRoll = world.action.kind !== 'done';
  const title = running ? `Weltenerschaffung ${world.id}` : `${world.name ?? 'Leer'} · ${world.id}`;

  const skipTap = (e: React.MouseEvent) => {
    if (!rolling) return;
    e.stopPropagation();
    e.preventDefault();
    stopHaptics();
    setSkips((n) => n + 1);
  };

  const field = (
    // Eine andere Welt (etwa aus der Systemkarte, 2026-12-07) ist ein neues Blatt und beginnt oben.
    <section key={world.id} className="field-card scroll" aria-label={title} onClickCapture={skipTap}>
      <div className="globe-sheet-head" data-tray-peek>
        <h3>{running ? 'Weltenerschaffung' : (world.name ?? 'Leer')}</h3>
        <span className="header-right">
          {running &&
            (confirmDiscard ? (
              <button type="button" className="ghost danger compact" onClick={() => game.discardWorld()}>
                Wirklich verwerfen?
              </button>
            ) : (
              <button type="button" className="ghost compact" onClick={() => setConfirmDiscard(true)}>
                Verwerfen
              </button>
            ))}
          <button type="button" className="icon-button" aria-label={running ? 'Später weiter' : 'Schließen'} onClick={() => (onGlobe ? game.hideWorldCard() : game.closeWorld())}>
            <CloseIcon />
          </button>
        </span>
      </div>
      {/* Ohne Unterreiter (2026-12-07): Das System zeigt die Systemkarte; hier stehen Art und Lage der Welt. */}
      <>
        {view.place && <p className="world-place">{view.place}</p>}
        {!view.empty && <WorldCard world={view} plain here={here} />}
        {view.surface && <SurfaceSection lines={view.surface} />}
        {world.subordinate && <RenameSection key={world.id} name={world.name} />}
        {world.canNote && <NoteSection key={`note-${world.id}`} note={world.note} />}
        <WorldPeople world={world} />
        {world.happened.length > 0 && <HappenedList title="Was hier geschah" indices={world.happened} log={log} logDays={logDays} />}
      </>
    </section>
  );

  // Eine ältere Welt ohne Temperatur ist schon fertig (canNote), würfelt aber noch nach: dann stehen
  // Würfelbühne und die Aktionsleiste Hierher reisen/Gruppe platzieren/Öffnen zusammen unten.
  const rollDock = hasRoll || fresh ? (
    <section className="generation-dock" aria-label="Weltenerschaffung" onClickCapture={skipTap}>
      {latest && <RollStage key={latest.index} line={latest} animate={animate} onSettled={setSettled} skips={skips} />}
      {view.prompt && (
        <p className="generation-prompt" aria-live="polite">
          {view.prompt}
        </p>
      )}
      {view.error && (
        <p className="error" role="alert">
          {view.error}
        </p>
      )}
      <Actions
        action={view.action}
        disabled={rolling}
        onRun={() => {
          game.runWorld();
          setSeen(game.snapshot().world?.lines.length ?? 0);
        }}
      />
    </section>
  ) : undefined;
  const actionsDock = extra.missionPicking && world.canNote ? (
    <MissionWorldDock world={view} title={extra.missionPicking.title} onGlobe={onGlobe} />
  ) : world.canGlobe || world.canNote ? (
    <section className="dock" aria-label="An der Welt">
      <WorldActions world={view} here={here} travel={travel} onGlobe={onGlobe} orders={orders} npcTotal={extra.npcTotal} />
    </section>
  ) : undefined;
  const foot = rollDock || actionsDock ? (
    <>
      {rollDock}
      {actionsDock}
    </>
  ) : undefined;

  return { field, foot, title };
}

/**
 * Beim Ort wählen einer Mission an der Weltkarte (2026-11-27): „OK“ nimmt die ganze Welt als Ort, nötig auf Welten
 * ohne Oberfläche; „Öffnen“ führt auf den Globus, um dort ein Feld zu wählen. Wie die Aktionsleiste am Feld beim
 * Ort wählen (`FieldDock`): links „Abbrechen“, rechts die Bestätigung.
 */
function MissionWorldDock({ world, title, onGlobe }: { world: WorldView; title: string; onGlobe: boolean }) {
  const game = useGame();
  const name = world.name ?? world.id;
  return (
    <section className="dock" aria-label="An der Welt">
      <p className="npc-placing">
        <FlagIcon /> Missionsort für „{title}“: ganz {name}?
      </p>
      <div className="actions oracle-actions world-actions trip-plan-actions">
        <button type="button" className="action note" onClick={() => game.cancelMissionPicking()}>
          <CloseIcon />
          Abbrechen
        </button>
        {!onGlobe && world.hasMap && (
          <button type="button" className="action note" title="Auf dem Globus ein Feld wählen" onClick={() => withLoading('Welt wird aufgebaut …', () => game.openGlobe())}>
            <GlobeIcon />
            Öffnen
          </button>
        )}
        <button type="button" className="action draw" aria-label={`OK, ganz ${name} als Missionsort`} onClick={() => game.confirmMissionWorld()}>
          <CheckIcon />
          OK
        </button>
      </div>
    </section>
  );
}

/**
 * NSC und offene Missionen an der Weltkarte (2026-11-27), wie am angetippten Feld des Globus: alle auf dieser Welt,
 * auf der ganzen Welt oder genauer (dann steht dabei, wo). Ein Tipp öffnet den NSC bzw. die Mission.
 */
function WorldPeople({ world }: { world: WorldView }) {
  const game = useGame();
  if (world.npcs.length === 0 && world.missions.length === 0) return null;
  return (
    <>
      {world.npcs.length > 0 && (
        <div className="field-missions">
          <h4 className="section-title">NSC hier ({world.npcs.length})</h4>
          <ul className="globe-facts">
            {world.npcs.map((n) => (
              <li key={n.id}>
                <button type="button" className="link-button" aria-label={`NSC ${n.name} (${roleText[n.role]}) öffnen`} onClick={() => game.editCharacter(n.id)}>
                  {n.name}
                </button>{' '}
                · {roleText[n.role]}
                {n.where ? ` · ${n.where}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      {world.missions.length > 0 && (
        <div className="field-missions">
          <h4 className="section-title">Missionen hier ({world.missions.length})</h4>
          <ul className="here-missions">
            {world.missions.map((m) => (
              <li key={m.id}>
                <button type="button" aria-label={`Mission ${m.title} öffnen`} onClick={() => game.editMission(m.id)}>
                  <FlagIcon />
                  <span>
                    {m.title}
                    {m.labels.length > 0 && <small>{m.labels.join(' · ')}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/**
 * Die Reisezone des Systems (2026-11-27), von Hand gesetzt wie von der Spielleitung: Grün, Amber oder
 * Red; eine Wahl, ein Bedienelement (drei Knöpfe als `segmented`).
 */
function TravelZonePicker({ zone }: { zone: 'amber' | 'red' | undefined }) {
  const game = useGame();
  const options = [
    [undefined, 'Grün'],
    ['amber', 'Amber'],
    ['red', 'Red'],
  ] as const;
  return (
    <div className="trade-zone" role="group" aria-label="Reisezone">
      <span className="muted">Reisezone</span>
      <div className="segmented" style={{ '--seg-cols': 3 } as CSSProperties}>
        {options.map(([value, label]) => (
          <button key={label} type="button" className={`zone-${value ?? 'green'}`} aria-pressed={zone === value} onClick={() => game.setTravelZone(value)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Die Welt, wie sie gerade steht: UWP, jede Stelle im Klartext, Temperatur, Basen, Gasriese,
 * Handelscodes. Auf der Weltkarte schlicht wie das angetippte Feld des Globus (`plain`): ohne Kasten
 * und ohne Weltsymbol, das steht schon auf der Karte. Oben auf dem Globus als Kasten mit Weltsymbol.
 */
export function WorldCard({ world, plain = false, here = false }: { world: WorldView; plain?: boolean; here?: boolean }) {
  const yes = (value: boolean | undefined) => (value === undefined ? '–' : value ? 'ja' : 'nein');
  const head = (
    <div className="pc-head static">
      <span className="pc-name">{world.name ?? 'Neue Welt'}</span>
      <span className="pc-sub mono">
        {world.id} · {world.uwp}
      </span>
    </div>
  );
  const extras = (
    <>
      <p className="world-extras">
        <span>Marinebasis {yes(world.navalBase)}</span>
        <span>Scoutbasis {yes(world.scoutBase)}</span>
        <span>Gasriese {yes(world.gasGiant)}</span>
      </p>
      {world.trade.length > 0 && (
        <ul className="chips static" aria-label="Handelscodes" lang="en">
          {world.trade.map((t) => (
            <li key={t.code} title={t.name}>
              {t.code} · {t.name}
            </li>
          ))}
        </ul>
      )}
      {world.canNote && <TravelZonePicker zone={world.travelZone} />}
    </>
  );
  const profile = (
    <dl className="facts world-profile" lang="en">
      {world.profile.map((p) => (
        <Fragment key={p.kind}>
          <div className={p.code === undefined ? 'pending' : undefined}>
            <dt lang="de">{p.label}</dt>
            <dd>
              <span className="mono world-digit">{p.code ?? '–'}</span>
              {p.text && <span className="world-text">{p.text}</span>}
            </dd>
          </div>
          {p.kind === 'atmosphere' && <TemperatureRow temperature={world.temperature} />}
        </Fragment>
      ))}
    </dl>
  );
  // Wie am angetippten Feld des Globus: Steht die Gruppe hier, sagt es eine Zeile.
  const hereLine = here && (
    <ul className="globe-facts">
      <li>Die Gruppe ist hier</li>
    </ul>
  );
  if (plain) {
    return (
      <article className="world-plain" aria-label="Welt">
        <p className="globe-sheet-sub mono">
          {world.id} · {world.uwp}
        </p>
        {hereLine}
        {extras}
        {profile}
      </article>
    );
  }
  // Oben steht das Weltsymbol, halb so breit wie der Block, die Tabelle darunter.
  if (world.look) {
    return (
      <article className="pc generation-card world-card" aria-label="Welt">
        <div className="world-top">
          <div className="world-top-text">
            {head}
            {hereLine}
            {extras}
          </div>
          <WorldIcon look={world.look} className="world-top-icon" label={`Weltsymbol von ${world.name ?? world.id}`} />
        </div>
        {profile}
      </article>
    );
  }
  return (
    <article className="pc generation-card world-card" aria-label="Welt">
      {head}
      {hereLine}
      {profile}
      {extras}
    </article>
  );
}

/** Die Temperatur nach Mongoose Traveller, zwischen Atmosphäre und Hydrographie wie in der Erschaffung. */
function TemperatureRow({ temperature }: { temperature: WorldView['temperature'] }) {
  const swings = temperature?.swings ? ' Schwankt stark: glühend am Tag, gefroren in der Nacht.' : '';
  return (
    <div className={temperature === undefined ? 'pending' : 'world-temperature'} lang="de">
      <dt>Temperatur</dt>
      <dd>
        {temperature === undefined ? (
          <span className="mono world-digit">–</span>
        ) : (
          <>
            <span className="world-word">{temperature.name}</span>
            <span className="world-text">
              {temperature.average} · {temperature.text}
              {swings}
            </span>
          </>
        )}
      </dd>
    </div>
  );
}

/** Die Oberfläche nach dem World Builder's Handbook, an der Stelle der früheren Liste der Würfe. */
export function SurfaceSection({ lines }: { lines: readonly string[] }) {
  return (
    <section className="career world-surface" aria-label="Oberfläche">
      <div className="career-term">
        <h4 className="world-surface-head">Oberfläche</h4>
        <ul>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Die Aktionsleiste an der Welt, wie die Aktionsleiste am angetippten Feld des Globus (`FieldDock`) und im Stil von
 * Notiz, Tag, 2W6, Karte im Orakel: Hierher reisen (eine Woche im Sprung; was nicht geht, ist
 * ausgegraut, der Grund steht darüber), Gruppe platzieren (ohne Reise und ohne Zeit, wie „Gruppe
 * setzen“ am Feld; ist die Gruppe schon hier, ausgegraut) und Öffnen (die Hexkarte der Welt, nicht
 * auf dem Globus selbst).
 */
export function WorldActions({ world, here, travel, onGlobe = false, orders, npcTotal = 0 }: { world: WorldView; here: boolean; travel: { readonly blocker: string | undefined; readonly inSystem?: boolean; readonly toShip?: boolean } | undefined; onGlobe?: boolean; /** Aufträge zu dieser Welt (2026-11-27); fehlt ohne Schiff. */ orders?: { readonly blocker: string | undefined } | undefined; /** Wie viele lebende NSC es gibt (2026-11-27). */ npcTotal?: number }) {
  const game = useGame();
  const { ship, space, psi } = useSnapshot();
  // Über dem Flug zeigt die Weltkarte nur „Landen“ (2026-12-07e), an jeder Welt der Szene (2026-12-07g); alles andere
  // wartet, bis die Gruppe unten ist. Welten weiter weg zeigen im Flug keine Aktionen.
  if (space?.flight?.card === world.id) {
    if (!space.flight.cardLand) return null;
    return (
      <div className="actions oracle-actions world-actions">
        <LandButton land={space.flight.cardLand} className="action draw" />
      </div>
    );
  }
  // Den Globus gibt es erst auf ausdrücklichen Knopfdruck (2026-11-20d): „Globus erzeugen“, danach „Öffnen“.
  const showGlobe = !onGlobe && world.canGlobe;
  // An der Welt des Schiffs, wo die Gruppe ist, steht „Starten“ statt „Hierher reisen“ (2026-12-07d): Der
  // Systemflug setzt das Schiff in die Systemkarte.
  const launch = here && ship !== undefined && !ship.flying && ship.launchFrom === world.id;
  if (!showGlobe && !world.canNote) return null;
  const travelBlocker = here ? 'Die Gruppe ist schon hier' : (world.arriveBlocker ?? travel?.blocker);
  // Auf Gasriesen und Ringe setzt man die Gruppe nicht (Owner, 8. Dezember 2026).
  const placeBlocker = here ? 'Die Gruppe ist schon hier' : world.arriveBlocker;
  // NSC platzieren auf die ganze Welt (2026-11-27); geholt wird von jeder Welt.
  // Auf Gasriesen und Ringen lebt kein NSC (Owner, 8. Dezember 2026).
  const npcBlocker = world.arriveBlocker !== undefined ? 'Auf einem Gasriesen oder Ring lebt kein NSC' : npcTotal === 0 ? 'Noch keine NSC' : undefined;
  // Aufträge gibt es nur zu anderen Systemen: auf der eigenen Welt und im eigenen System fehlt die
  // zweite Aktionsleiste, damit die Weltkarte auf halber Höhe Platz hat (QoL 2026-11-29).
  const showOrders = world.canNote && !onGlobe && orders !== undefined && !here && !travel?.inSystem;
  return (
    <>
      {/* Gehen Fracht, Passagiere und Post nicht, sagt eine Zeile warum (QoL 2026-11-29), solange nicht schon das Reisen einen Grund nennt. */}
      {showOrders && !travel?.blocker && orders?.blocker && <p className="combat-hint">Fracht, Passagiere, Post: {orders.blocker}</p>}
      {world.canNote && !here && travel?.blocker && (
        // Ist die Gruppe von ihrem Schiff weg, bringt „Zum Schiff“ sie hin (QoL 2026-11-29): der Globus beim Schiff, die Route geplant.
        <div className="hint-row">
          <p className="combat-hint">{travel.blocker}</p>
          {travel.toShip && (
            <button type="button" className="ghost compact" onClick={() => game.goToShip()}>
              <ShipIcon /> Zum Schiff
            </button>
          )}
        </div>
      )}
      {world.canNote && psi.facility && <p className="combat-hint psi-facility">{psi.facility}</p>}
      {world.canNote && here && psi.search?.blocker && !psi.search.known && <p className="combat-hint">PI suchen: {psi.search.blocker}</p>}
      {showOrders && orders && (
        // Aufträge zu dieser Welt: eine zweite Aktionsleiste darüber (GUI-Handbuch, *Handel*).
        <div className="actions oracle-actions world-actions trade-orders">
          <button type="button" className="action note" title={orders.blocker ?? 'Fracht zu dieser Welt'} disabled={orders.blocker !== undefined} onClick={() => game.openOrders('freight')}>
            <BriefcaseIcon />
            Fracht
          </button>
          <button type="button" className="action note" title={orders.blocker ?? 'Passagiere zu dieser Welt'} disabled={orders.blocker !== undefined} onClick={() => game.openOrders('passengers')}>
            <PeopleIcon />
            Passagiere
          </button>
          <button type="button" className="action note" title={orders.blocker ?? 'Private Botschaften zu dieser Welt'} disabled={orders.blocker !== undefined} onClick={() => game.openOrders('message')}>
            <FlagIcon />
            Post
          </button>
        </div>
      )}
      <div className="actions oracle-actions world-actions">
        {world.canNote && launch && (
          <button type="button" className="action draw" title={ship.launchBlocker ?? 'Systemflug: das Schiff in die Systemkarte setzen'} disabled={ship.launchBlocker !== undefined} onClick={() => game.launch()}>
            <ShipIcon />
            Starten
          </button>
        )}
        {world.canNote && travel && !launch && (
          <button type="button" className="action draw" title={travelBlocker ?? (travel.inSystem ? 'Reise im System, mit Ticket oder eigenem Schiff' : 'Eine Woche im Sprung')} disabled={travelBlocker !== undefined} onClick={() => game.openJourney()}>
            <RouteIcon />
            Hierher reisen
          </button>
        )}
        {world.canNote && (
          <button type="button" className="action note" title={placeBlocker ?? 'Gruppe hierher setzen, ohne Reise und ohne Zeit'} disabled={placeBlocker !== undefined} onClick={() => game.stayHere()}>
            <PinIcon />
            Gruppe platzieren
          </button>
        )}
        {world.canNote && psi.search && (
          // Psionik (2026-12-10b): Wer sucht, wählt die App; darunter sein Vorname und Zielwert mit DM, nie Prozent.
          // Geht es nicht, bleibt der Knopf ausgegraut stehen, der Grund steht darüber bzw. im Titel.
          <button type="button" className="action note psi-search" aria-label={psi.search.searcher ? `PI suchen: ${psi.search.searcher}, ${psi.search.need}` : `PI suchen: ${psi.search.blocker ?? ''}`} title={psi.search.blocker ?? 'Die Zweigstelle des Psionic Institute suchen: eine Woche'} disabled={psi.search.blocker !== undefined} onClick={() => game.searchPsiBranch()}>
            <PsiIcon />
            PI suchen
            {psi.search.searcher && <small>{psi.search.searcher}</small>}
            {psi.search.searcher && <small>{psi.search.need}</small>}
          </button>
        )}
        {world.canNote && (
          <button type="button" className="action note" title={npcBlocker ?? 'Unter Charaktere › NSC auswählen, wer auf diese Welt kommt (ganze Welt, ohne Feld)'} disabled={npcBlocker !== undefined} onClick={() => game.startNpcPlacingOnWorld()}>
            <NpcPinIcon />
            NSC platzieren
          </button>
        )}
        {showGlobe && world.hasMap && (
          <button type="button" className="action note" title="Die Hexkarte der Welt" onClick={() => withLoading('Welt wird aufgebaut …', () => game.openGlobe())}>
            <GlobeIcon />
            Öffnen
          </button>
        )}
        {showGlobe && !world.hasMap && (
          <button type="button" className="action note" title="Die Oberflächenkarte der Welt würfeln: Gelände, Städte, Straßen" onClick={() => withLoading('Globus wird erzeugt …', () => game.createGlobe())}>
            <GlobeIcon />
            Globus erzeugen
          </button>
        )}
      </div>
    </>
  );
}

/**
 * Die Notiz zur Welt: freier Text, den man jederzeit ändert. Was getippt wird, ist reine Darstellung;
 * gespeichert wird beim Verlassen des Feldes, also auch, wenn man die Weltkarte schließt.
 */
/** Der Name einer Nebenwelt (2026-11-20d): jederzeit änderbar, leer nimmt ihn weg. */
export function RenameSection({ name }: { name: string | undefined }) {
  const game = useGame();
  const [text, setText] = useState(name ?? '');
  return (
    <label className="field world-note">
      <span>Name der Welt</span>
      <input
        value={text}
        placeholder="Noch ohne Namen"
        autoComplete="off"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text.trim() !== (name ?? '')) game.nameWorld(text);
        }}
      />
    </label>
  );
}

export function NoteSection({ note }: { note: string | undefined }) {
  const game = useGame();
  const [text, setText] = useState(note ?? '');
  return (
    <label className="field world-note">
      <span>Notiz zur Welt</span>
      <textarea
        value={text}
        placeholder="Was man über die Welt weiß: Orte, Leute, Gerüchte …"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text.trim() !== (note ?? '')) game.noteWorld(text);
        }}
      />
    </label>
  );
}

/** Der letzte Wurf auf der Bühne: Würfel rollen, landen, dann steht das Ergebnis da. Auch im Subsektor für das Vorkommen. */
export function RollStage({ line, animate, onSettled, skips }: { line: WorldLine; animate: boolean; onSettled: (index: number) => void; skips: number }) {
  const [phase, skip] = useTimeline(animate ? [THROW_MS, SETTLE_MS] : []);
  const LANDED = animate ? 1 : 0;
  const DONE = animate ? 2 : 0;

  const [skipsAtStart] = useState(skips);
  useEffect(() => {
    if (skips > skipsAtStart) skip(DONE);
  }, [skips, skipsAtStart, skip, DONE]);

  useEffect(() => {
    if (!animate) return;
    if (phase >= DONE) onSettled(line.index);
    if (phase === 0) haptic(line.dice.length === 1 ? 'land' : 'shake');
    if (phase === DONE) haptic(line.success === undefined ? 'add' : line.success ? 'success' : 'failure');
  }, [phase, DONE, animate, line.index, line.dice.length, line.success, onSettled]);

  const verdict = line.success === undefined ? '' : line.success ? ' success' : ' failure';
  const sum = line.dice.reduce((a, b) => a + b, 0);
  return (
    <div
      className={`generation-roll${phase >= DONE ? ` judged${verdict}` : ''}`}
      onClick={() => {
        if (phase >= DONE) return;
        stopHaptics();
        skip(DONE);
      }}
    >
      <div className="generation-roll-head">
        <span className="kicker">{line.label}</span>
        {line.target !== undefined && <span className="generation-target mono">{line.target}+</span>}
      </div>
      <DiceView dice={line.dice} seed={line.index + 1} landed={phase >= LANDED} size="small" />
      <div className="generation-roll-result" aria-live="polite">
        {phase >= LANDED && line.dm !== 0 && (
          <span className="mono generation-total">
            {sum}
            {dmText(line)} = {line.total}
          </span>
        )}
        {phase >= DONE && <strong lang="en">{line.result}</strong>}
      </div>
    </div>
  );
}

/**
 * Der Name der neuen Welt: Beim Erscheinen steht schon ein Vorschlag im Feld (Owner, 30. November 2026:
 * „Dann sollte immer schon ein Name vorgeschlagen werden“), ein Nachname von der Namenskarte; ändern,
 * eine Karte ziehen oder gleich übernehmen.
 */
function NameForm({ disabled }: { disabled: boolean }) {
  const game = useGame();
  const [name, setName] = useState(() => game.suggestWorldName());
  return (
    <Form className="inline-form generation-name" onSend={() => game.nameWorld(name)}>
      <label className="field">
        <span>Name der Welt</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" readOnly={disabled} />
      </label>
      <NameFromCard onPick={setName} disabled={disabled} />
      <button type="submit" className="primary" aria-disabled={disabled || undefined}>
        Übernehmen
      </button>
    </Form>
  );
}

/** Ein Tippen während des Wurfs überspringt die Animation; lange drücken lässt die Welt bis zum Namen durchlaufen. */
function Actions({ action, disabled, onRun }: { action: WorldAction; disabled: boolean; onRun: () => void }) {
  const game = useGame();
  switch (action.kind) {
    case 'roll':
      return (
        <HoldButton className="roll generation-main" busy={disabled} onPress={() => game.rollWorld()} onHold={onRun}>
          <DiceIcon />
          <span>
            {action.label}
            <span className="small-label">
              {action.dice === 1 ? '1W6' : '2W6'}
              {partsText(action.parts)}
              {action.target !== undefined ? ` · ${action.target}+` : ''}
            </span>
          </span>
        </HoldButton>
      );
    case 'surface':
    case 'system':
      return (
        <button type="button" className="roll generation-main" aria-disabled={disabled || undefined} onClick={() => game.rollWorld()}>
          <DiceIcon />
          <span>{action.label}</span>
        </button>
      );
    case 'name':
      return <NameForm disabled={disabled} />;
    case 'done':
      return (
        <button type="button" className="primary" aria-disabled={disabled || undefined} onClick={() => game.closeWorld()}>
          Schließen
        </button>
      );
  }
}
