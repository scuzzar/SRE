import { useRef, useState, type ChangeEvent } from 'react';
import type { ShipView, ShipYardRow, Snapshot } from '../../controller';
import { credits, mcr } from '../format';
import { SpaceCard, SpaceDock } from '../space/SpacePanel';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { DropIcon, ExpandIcon, PencilIcon, ShipIcon, TrashIcon } from '../icons';
import { DetailPage } from '../DetailPage';
import { CrewPersonSheet, CrewPostSheet, CrewTab } from './CrewTab';
import { ComputerTab, ProgramSheet, SoftwareYard } from './ComputerTab';
import { RuleHint } from './YardSheet';
import { deckImage } from './deck-image';
import { CabinsList, HoldTab } from './HoldTab';
import { YardSheet, type YardTab } from './YardSheet';

/** Die Ansicht unter den Kacheln: eigene Deckpläne, die Crew und der Rechner. */
type Tab = 'deck' | 'crew' | 'computer' | 'craft';

/**
 * Die Detailseite, die an der Stelle des Bereichs steht; die Werft ist eine, kein eigener Unterreiter.
 * Die Werft und alles, was von ihr aus erreicht wird (Bestellung, Schaden), kennt den **Unterreiter**,
 * aus dem man kam: „← Werft“ und ✕ führen dorthin zurück (2026-11-28).
 */
type Sheet =
  | { readonly kind: 'yard'; readonly tab: YardTab }
  | { readonly kind: 'buy'; readonly design: string; readonly method: 'cash' | 'bank'; readonly tab: YardTab }
  | { readonly kind: 'edit' }
  | { readonly kind: 'fuel' }
  | { readonly kind: 'hold' }
  | { readonly kind: 'cabins' }
  | { readonly kind: 'damage'; readonly back?: YardTab }
  | { readonly kind: 'rename' }
  | { readonly kind: 'deck'; readonly name: string }
  | { readonly kind: 'post'; readonly shipId: string; readonly at: number }
  | { readonly kind: 'person'; readonly shipId: string; readonly who: string }
  | { readonly kind: 'program'; readonly shipId: string; readonly program: string }
  | { readonly kind: 'software' };

type Boat = NonNullable<ShipView['ship']>;

/**
 * Der Bereich Schiff: oben die Leiste mit Name (Stift zum Umbenennen) und Entwurf, dazu die Kasse;
 * darunter die Stände als Kacheln und zwei Ansichten – die eigenen Deckpläne und die Details.
 * Unten im Dock: Bearbeiten, Treibstoff und die goldene Werft. Die Werft und die übrigen Detailseiten
 * stehen als Feld an der Stelle des Bereichs, im Ziehblatt; in der Werft wird bar oder über die Bank gekauft.
 */
export function ShipScreen({ view }: { view: Snapshot }) {
  const game = useGame();
  const ship = view.ship;
  const [tab, setTab] = useState<Tab>('deck');
  const [sheet, setSheet] = useState<Sheet | undefined>(undefined);
  // Im Systemflug: Flug, Kampf oder Schiff (GUI-Handbuch *Systemflug*, 2026-11-30); ein Raumkampf springt auf Kampf.
  const battle = view.space?.battle === true;
  const [part, setPart] = useState<FlightTab>(battle ? 'battle' : 'flight');
  const [seenBattle, setSeenBattle] = useState(battle);
  if (battle !== seenBattle) {
    setSeenBattle(battle);
    setPart(battle ? 'battle' : 'flight');
  }
  const close = () => setSheet(undefined);
  if (ship === undefined) return null;
  const boat = ship.ship;
  const deck = sheet?.kind === 'deck' ? ship.deckPlans.find((p) => p.name === sheet.name) : undefined;
  // Die Detailseiten von Crew und Rechner brauchen das Schiff aus der Liste der Schiffe, den Posten
  // oder das Programm daraus.
  const vessel = boat !== undefined && sheet !== undefined && 'shipId' in sheet ? sheet.shipId : undefined;
  const crewBoat = vessel === undefined || boat === undefined ? undefined : boat.crews.find((c) => c.shipId === vessel);
  const crewPost = sheet?.kind === 'post' ? crewBoat?.posts[sheet.at] : undefined;
  const compBoat = vessel === undefined || boat === undefined ? undefined : boat.computers.find((c) => c.shipId === vessel);
  const program = sheet?.kind === 'program' ? compBoat?.programs.find((p) => p.id === sheet.program) : undefined;
  const buying = sheet?.kind === 'buy' ? ship.yard.find((d) => d.designId === sheet.design) : undefined;
  /** Die Werft öffnet im Reiter Mein Schiff, wenn es ein Schiff gibt, sonst gleich bei den Schiffen. */
  const openYard = (): Sheet => ({ kind: 'yard', tab: boat === undefined ? 'ships' : 'ship' });
  /** Zurück aus der Detailseite Schaden: in den Reiter der Werft, aus dem man kam, sonst in den Bereich. */
  const backFromDamage = (tab: YardTab | undefined) => (tab === undefined ? close : () => setSheet({ kind: 'yard', tab }));
  // Eine offene Detailseite steht wie ein angetipptes Feld an der Stelle des Bereichs: im Ziehblatt, das sich
  // ziehen lässt, über der Karte; im Desktop-Modus in der Seitenspalte.
  const field =
    sheet?.kind === 'yard' ? (
      <YardSheet
        ship={ship}
        tab={sheet.tab}
        onTab={(tab) => setSheet({ kind: 'yard', tab })}
        hiddenHints={view.hiddenHints}
        onBuy={(d) => setSheet({ kind: 'buy', design: d.designId, method: d.price <= ship.funds ? 'cash' : 'bank', tab: sheet.tab })}
        onDamage={() => setSheet({ kind: 'damage', back: sheet.tab })}
        onClose={close}
      />
    ) : sheet?.kind === 'buy' && buying !== undefined ? (
      <BuySheet
        ship={ship}
        design={buying}
        method={sheet.method}
        onMethod={(method) => setSheet({ ...sheet, method })}
        onBack={() => setSheet({ kind: 'yard', tab: sheet.tab })}
        onBuy={() => {
          haptic('pick');
          game.buyShipDesign(sheet.design, sheet.method);
          close();
        }}
        onClose={close}
      />
    ) : sheet?.kind === 'edit' && boat !== undefined ? (
      <EditSheet boat={boat} onClose={close} />
    ) : sheet?.kind === 'hold' && boat !== undefined ? (
      <DetailPage title="Laderaum" aside={boat.name} onClose={close}>
        <HoldTab hold={view.hold} error={ship.error} />
      </DetailPage>
    ) : sheet?.kind === 'cabins' && boat !== undefined ? (
      <DetailPage title="Kabinen" aside={boat.name} onClose={close}>
        <CabinsList hold={view.hold} />
      </DetailPage>
    ) : sheet?.kind === 'damage' && boat !== undefined ? (
      <DamageSheet boat={boat} funds={ship.funds} error={ship.error} onClose={backFromDamage(sheet.back)} />
    ) : sheet?.kind === 'fuel' && boat !== undefined ? (
      <FuelSheet boat={boat} ship={ship} onClose={close} />
    ) : sheet?.kind === 'rename' && boat !== undefined ? (
      <RenameSheet boat={boat} onClose={close} />
    ) : sheet?.kind === 'deck' && deck !== undefined ? (
      <DeckSheet name={deck.name} image={deck.image} onClose={close} />
    ) : sheet?.kind === 'post' && crewBoat !== undefined && crewPost !== undefined ? (
      <CrewPostSheet boat={crewBoat} post={crewPost} onClose={close} />
    ) : sheet?.kind === 'person' && crewBoat !== undefined ? (
      <CrewPersonSheet boat={crewBoat} who={sheet.who} onClose={close} />
    ) : sheet?.kind === 'program' && compBoat !== undefined && program !== undefined ? (
      <ProgramSheet boat={compBoat} program={program} onClose={close} />
    ) : sheet?.kind === 'software' ? (
      <SoftwareYard ship={ship} onClose={close} />
    ) : undefined;
  if (field !== undefined) return <div className="screen">{field}</div>;
  // Auf der Raumkarte steht hier die Bedienung des Systemflugs (Owner, 21. November 2026), seit 2026-11-30
  // in den Teilen Flug, Kampf und Schiff; im Teil Schiff der Bereich wie sonst.
  // Im Raumkampf steht Raumrunde und Phase im Reiter Kampf (Owner, 30. November 2026: „Kopf weg, Runde im Reiter“).
  const flight = view.space?.flight;
  const tabs = flight ? <FlightTabs part={part} battle={battle} round={battle ? `R${flight.round} ${flight.phase === 'fire' ? 'Feuer' : 'Schub'}` : undefined} onPart={setPart} /> : undefined;
  // Die Bedienung steht hier nur, solange ein Systemflug läuft; eine Raumkarte ohne Flug gibt es nicht mehr (2026-12-07d).
  if (view.space?.flight && part !== 'ship') {
    return (
      <div className="screen">
        {tabs}
        <SpaceCard space={view.space} part={part === 'battle' && battle ? 'battle' : 'flight'} />
        <div className="dock">
          <SpaceDock space={view.space} />
        </div>
      </div>
    );
  }
  return (
    <div className="screen">
      {tabs}
      <div className="shop-top">
        <div className="shop-head">
          <div className="head-ship">
            <span className="head-name">
              <p className="shop-world">{boat === undefined ? <span className="muted">Kein Schiff</span> : <b>{boat.name}</b>}</p>
              {/* Umbenennen wie sonst auch: über das Stift-Symbol. */}
              {boat !== undefined && (
                <button type="button" className="icon-button" aria-label="Schiff umbenennen" onClick={() => setSheet({ kind: 'rename' })}>
                  <PencilIcon />
                </button>
              )}
            </span>
            {boat !== undefined && (
              <p className="head-sub mono muted">
                {boat.designName} ({boat.designCode})
              </p>
            )}
          </div>
          <p className="shop-funds">
            <span className="muted">Kasse</span> <strong className="mono">{credits(ship.funds)}</strong>
          </p>
        </div>
      </div>
      <section className="scroll shop-scroll" role="tabpanel">
        {ship.error && (
          <p className="error" role="alert">
            {ship.error}
          </p>
        )}
        {boat !== undefined && !ship.flying && view.shipAway ? (
          // Wo das Schiff steht, wenn die Gruppe nicht bei ihm ist, mit dem Weg dorthin (QoL 2026-11-29).
          <div className="hint-row ship-launch-hint">
            <p className="combat-hint">{view.shipAway}</p>
            <button type="button" className="ghost compact" onClick={() => game.goToShip()}>
              <ShipIcon /> Zum Schiff
            </button>
          </div>
        ) : (
          boat !== undefined && !ship.flying && ship.launchBlocker && <p className="combat-hint ship-launch-hint">Starten: {ship.launchBlocker}</p>
        )}
        {boat === undefined ? (
          <p className="log-empty">
            Die Gruppe hat noch kein Schiff. Unten die <b>Werft</b> öffnen und einen Standardentwurf kaufen; bei der Abmusterung gibt es Schiffe als Vorteil (Scout/Courier schuldenfrei, Subsidized
            Merchant mit Kreditschuld).
          </p>
        ) : (
          <>
            <div className="card-grid cols-2 ship-tiles">
              {/* Treibstoff und Fracht in einer Kachel wie Kabinen und Niedrigbetten. */}
              <div className="tile duo">
                <span className="duo-col">
                  <span className="tile-label">Treibstoff</span>
                  <span className="tile-text">
                    {boat.fuel} / {boat.fuelMax} t
                  </span>
                </span>
                <button type="button" className="duo-col tile-open" aria-label="Laderaum: was an Bord ist und wohin es soll" onClick={() => setSheet({ kind: 'hold' })}>
                  <span className="tile-label">Fracht ›</span>
                  <span className={boat.cargo > boat.cargoMax ? 'tile-text over' : 'tile-text'}>
                    {boat.cargo.toLocaleString('de-DE')} / {boat.cargoMax} t
                  </span>
                </button>
                {boat.unrefined > 0 && <span className="tile-sub">davon {boat.unrefined} t unraffiniert (Sprung DM +1)</span>}
              </div>
              <button type="button" className="tile duo tile-open" aria-label="Kabinen und Niedrigbetten: wer an Bord ist und wohin" onClick={() => setSheet({ kind: 'cabins' })}>
                <span className="duo-col">
                  <span className="tile-label">Kabinen ›</span>
                  <span className="tile-text">
                    {boat.cabins} / {boat.cabinsMax}
                  </span>
                </span>
                <span className="duo-col">
                  <span className="tile-label">Niedrigbetten</span>
                  <span className="tile-text">
                    {boat.lowBerthsUsed} / {boat.lowBerthsMax}
                  </span>
                </span>
              </button>
              <div className="tile">
                <span className="tile-label">Antrieb</span>
                <span className="tile-text">{boat.thruster}</span>
                {(boat.maneuverNow < boat.maneuver || boat.jumpNow < boat.jump) && (
                  <span className="tile-sub negative">
                    beschädigt: Jump-{boat.jumpNow} · {boat.maneuverNow}G
                  </span>
                )}
              </div>
              {boat.damage.length > 0 && (
                <button type="button" className="tile tile-open" aria-label="Schaden: Treffer ansehen und reparieren" onClick={() => setSheet({ kind: 'damage' })}>
                  <span className="tile-label">Schaden ›</span>
                  <span className="tile-text negative">{boat.damage.length} Treffer</span>
                  <span className="tile-sub">
                    {boat.damage.join(', ')}
                    {boat.turretsOut.length > 0 && boat.craftWeapons === undefined ? ` · Turret ${boat.turretsOut.join(', ')} ausgefallen` : ''}
                  </span>
                </button>
              )}
              <div className="tile">
                <span className="tile-label">{boat.craftWeapons !== undefined ? 'Bewaffnung' : 'Hardpoints'}</span>
                <span className="tile-text">{armamentLine(boat)}</span>
              </div>
              <div className="tile">
                <span className="tile-label">Computer</span>
                <span className="tile-text">{boat.computerName}</span>
              </div>
              {/* Die Restschuld steht als letzte Kache, nicht mehr im Unterreiter Details. */}
              <div className="tile">
                <span className="tile-label">Restschuld</span>
                <span className={`tile-text${boat.loanBalance === undefined ? '' : ' gold'}`}>{debtLine(boat)}</span>
                {boat.monthlyPayment !== undefined && boat.loanBalance !== undefined && <span className="tile-sub">{`${credits(boat.monthlyPayment)} im Monat`}</span>}
              </div>
            </div>
            <div className="shop-tabs" role="tablist" aria-label="Ansichten des Schiffs">
              <button type="button" role="tab" aria-selected={tab === 'deck'} onClick={() => setTab('deck')}>
                Deckplan
              </button>
              <button type="button" role="tab" aria-selected={tab === 'crew'} onClick={() => setTab('crew')}>
                Crew
              </button>
              <button type="button" role="tab" aria-selected={tab === 'computer'} onClick={() => setTab('computer')}>
                Computer
              </button>
              <button type="button" role="tab" aria-selected={tab === 'craft'} onClick={() => setTab('craft')}>
                Beiboote
              </button>
            </div>
            <div className="ship-panel" role="tabpanel" aria-label={tab === 'deck' ? 'Deckplan' : tab === 'crew' ? 'Crew' : tab === 'computer' ? 'Computer' : 'Beiboote'}>
              {tab === 'deck' ? (
              <DeckPlans ship={ship} onView={(name) => setSheet({ kind: 'deck', name })} />
            ) : tab === 'crew' ? (
              <CrewTab crews={boat?.crews ?? []} onOpenPost={(shipId, at) => setSheet({ kind: 'post', shipId, at })} onOpenPerson={(shipId, who) => setSheet({ kind: 'person', shipId, who })} />
            ) : tab === 'computer' ? (
              <ComputerTab ship={ship} onOpenProgram={(shipId, program) => setSheet({ kind: 'program', shipId, program })} onOpenYard={() => setSheet({ kind: 'software' })} />
            ) : (
              <CraftTab craft={boat?.craft ?? []} smallCraft={boat?.craftWeapons !== undefined} />
            )}
            </div>
          </>
        )}
      </section>
      {/* Die Aktionsleiste wie im Log: gleich breit, Symbol über dem Wort (2026-11-26). */}
      <div className="dock">
        <div className="actions oracle-actions">
          {boat === undefined ? (
            <button type="button" className="action gold" onClick={() => setSheet(openYard())}>
              <ShipIcon />
              Werft öffnen
            </button>
          ) : (
            <>
              {ship.flying ? (
                <button type="button" className="action draw" onClick={() => game.showFlight()}>
                  <ShipIcon />
                  Zum Flug
                </button>
              ) : (
                <button type="button" className="action draw" disabled={ship.launchBlocker !== undefined} title={ship.launchBlocker} onClick={() => game.launch()}>
                  <ShipIcon />
                  Starten
                </button>
              )}
              <button type="button" className="action soft" onClick={() => setSheet({ kind: 'edit' })}>
                <PencilIcon />
                Bearbeiten
              </button>
              <button type="button" className="action soft" onClick={() => setSheet({ kind: 'fuel' })}>
                <DropIcon />
                Treibstoff
              </button>
              <button type="button" className="action gold" onClick={() => setSheet(openYard())}>
                <ShipIcon />
                Werft
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Ansicht Deckplan: bis zu drei eigene Pläne, jeder voll in der Breite, darunter die zwei Knöpfe. */
function DeckPlans({ ship, onView }: { ship: ShipView; onView: (name: string) => void }) {
  const game = useGame();
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const full = ship.freeDeckSlots === 0;
  // Welcher Plan gerade fragt, ob er wirklich weg soll: Löschen braucht zwei Tipper, wie bei Kampagnen.
  const [confirming, setConfirming] = useState<string | undefined>(undefined);
  // PNG-Upload und Kamera: die Datei wird zum Data URL-Bild (große Fotos verkleinert), das der Controller ablegt.
  const take = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file === undefined) return;
    void deckImage(file)
      .catch(() => '')
      .then((image) => game.addDeckPlan(image));
  };
  return (
    <>
      {ship.deckPlans.length > 0 && (
        <div className="deck-stack">
          {ship.deckPlans.map((plan) => (
            <figure key={plan.name} className="deck-card">
              <img src={plan.image} alt={plan.name} onClick={() => onView(plan.name)} />
              <figcaption>
                <span>{plan.name}</span>
                <span>
                  <button type="button" className="icon-button" aria-label={`${plan.name} ansehen`} onClick={() => onView(plan.name)}>
                    <ExpandIcon />
                  </button>
                  {confirming === plan.name ? (
                    <>
                      <button type="button" className="ghost deck-keep" onClick={() => setConfirming(undefined)}>
                        Behalten
                      </button>
                      <button
                        type="button"
                        className="ghost danger deck-delete"
                        onClick={() => {
                          setConfirming(undefined);
                          void game.removeDeckPlan(plan.name);
                        }}
                      >
                        Löschen?
                      </button>
                    </>
                  ) : (
                    <button type="button" className="icon-button" aria-label={`${plan.name} löschen`} onClick={() => setConfirming(plan.name)}>
                      <TrashIcon />
                    </button>
                  )}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      <div className="deck-empty">{full ? (ship.deckPlans.length > 3 ? `${ship.deckPlans.length} Deckpläne aus dem Abgleich; für ein neues Bild erst auf drei löschen` : 'Alle drei Deckpläne belegt') : `Noch ${ship.freeDeckSlots} von 3 Plätzen frei`}</div>
      <div className="deck-adds">
        <button type="button" className="ghost" disabled={full} title={full ? 'Alle drei Deckpläne belegt' : undefined} onClick={() => fileRef.current?.click()}>
          PNG hochladen
        </button>
        <button type="button" className="ghost" disabled={full} title={full ? 'Alle drei Deckpläne belegt' : undefined} onClick={() => camRef.current?.click()}>
          Kamera
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={take} />
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={take} />
    </>
  );
}

/** Was in die Kachel „Restschuld“ gehört: der offene Rest, sonst „schuldenfrei“ oder „bezahlt“. */
function debtLine(boat: Boat): string {
  return boat.loanBalance === undefined ? (boat.initialLoan === undefined ? 'schuldenfrei' : 'bezahlt') : credits(boat.loanBalance);
}

/** Die Bewaffnung in einer Zeile: Hardpoints, Turrets und Waffen, oder „unbewaffnet“. */
function armamentLine(boat: Boat): string {
  if (boat.craftWeapons !== undefined) return boat.craftWeapons;
  const weapons = boat.turrets.reduce((n, t) => n + t.weapons.length, 0);
  if (boat.turrets.length === 0) return `${boat.hardpoints} · unbewaffnet`;
  return `${boat.turrets.length} / ${boat.hardpoints} Turrets · ${weapons === 0 ? 'unbestückt' : `${weapons} Waffe${weapons === 1 ? '' : 'n'}`}`;
}

/** In der Werft: der Schaden in einer Zeile und der Weg zur Detailseite Schaden (2026-11-27d). */
/**
 * Die Detailseite Schaden (2026-11-27d): oben die Treffer zum Auswählen, darunter wer repariert. Unterwegs
 * flickt ein Charakter einen Treffer (10+, einmal je Woche); in der Werft repariert ein Engineer selbst
 * (8+, Material oder Gebühr) oder die Werft repariert alles Ausgewählte. Die Handlungen stehen unten.
 */
function DamageSheet({ boat, funds, error, onClose }: { boat: Boat; funds: number; error: string | undefined; onClose: () => void }) {
  const game = useGame();
  const repair = boat.repair;
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [who, setWho] = useState<string | undefined>(repair.people.find((p) => p.blocker === undefined)?.id);
  const key = (h: { ship: string; at: number }) => `${h.ship}-${h.at}`;
  // Nach einer Reparatur stimmen alte Stellen nicht mehr: nur noch auswählen, was es gibt.
  const chosen = repair.hits.filter((h) => picked.includes(key(h)));
  const person = repair.people.find((p) => p.id === who);
  const single = chosen.length === 1 ? chosen[0]! : undefined;
  const attemptBlocker =
    person === undefined ? 'Wer repariert?' : single === undefined ? 'Genau einen Treffer auswählen.' : person.blockers[repair.hits.indexOf(single)];
  const yardCost = chosen.reduce((n, h) => n + h.yardPrice, 0);
  // Warum der Werft-Knopf aus ist (QoL 2026-12-01): auch als sichtbare Zeile, im Titel ist er auf dem Smartphone unsichtbar.
  const yardBlocker = chosen.length === 0 ? 'Treffer auswählen' : yardCost > funds ? 'Zu wenig in der Kasse' : repair.yardBlocker;
  const toggle = (h: { ship: string; at: number }) => setPicked((p) => (p.includes(key(h)) ? p.filter((k) => k !== key(h)) : repair.atYard ? [...p, key(h)] : [key(h)]));
  const attemptLabel = repair.atYard ? `Selbst reparieren (${person?.need ?? repair.target}+)` : `Flicken (${person?.need ?? repair.target}+)`;
  return (
    <DetailPage
      title="Schaden"
      aside={boat.name}
      onClose={onClose}
      foot={
        <>
          <button
            type="button"
            className={repair.atYard ? 'action soft' : 'action gold'}
            disabled={attemptBlocker !== undefined}
            title={attemptBlocker}
            onClick={() => {
              haptic('shake');
              game.attemptRepair(person!.id, single!.ship, single!.at);
              setPicked([]);
            }}
          >
            {attemptLabel}
          </button>
          {/* Die Werft repariert auch ohne Werft hier; das Banner sagt, dass es eigentlich nicht geht (2026-11-30). */}
          {(
            <button
              type="button"
              className={repair.atYard ? 'action gold' : 'action soft'}
              disabled={yardBlocker !== undefined}
              title={yardBlocker}
              onClick={() => {
                haptic('pick');
                game.repairHits(chosen.map((h) => ({ ship: h.ship, at: h.at })));
                setPicked([]);
              }}
            >
              Werft · {chosen.length === 0 ? 'auswählen' : mcr(yardCost)}
            </button>
          )}
        </>
      }
    >
      {repair.yardWarning !== undefined && <RuleHint text={repair.yardWarning} />}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <h4 className="section-title">
        Treffer{repair.atYard ? ' · auswählen, was repariert wird' : ' · einen zum Flicken auswählen'}
      </h4>
      <div className="chips" role="group" aria-label="Treffer">
        {repair.hits.map((h) => (
          <button key={key(h)} type="button" aria-pressed={picked.includes(key(h))} onClick={() => toggle(h)}>
            <span>{h.label}</span>
            {h.critical && <span className="negative"> · kritisch</span>}
            {h.patched && <span className="muted"> · geflickt</span>}
            {repair.atYard && <span className="mono muted"> · {mcr(h.yardPrice)}</span>}
          </button>
        ))}
      </div>
      {repair.atYard && (
        <button type="button" className="ghost compact" onClick={() => setPicked(chosen.length === repair.hits.length ? [] : repair.hits.map(key))}>
          {chosen.length === repair.hits.length ? 'Keinen auswählen' : 'Alle auswählen'}
        </button>
      )}
      <h4 className="section-title">Wer repariert · 2W6 + Engineering, {repair.target}+</h4>
      <div className="chips" role="group" aria-label="Wer repariert">
        {repair.people.map((p) => (
          <button key={p.id} type="button" aria-pressed={who === p.id} title={p.blocker} onClick={() => setWho(p.id)}>
            <span>{p.name}</span>
            <span className="mono muted"> · Engineering-{p.engineering} · {p.need}+</span>
          </button>
        ))}
      </div>
      {/* Der Grund zum Flicken-Knopf steht immer da (QoL 2026-12-01), nicht erst, wenn Person und Treffer gewählt sind. */}
      {attemptBlocker !== undefined && <p className="combat-hint">{attemptBlocker}</p>}
      {/* Der allgemeine Grund ist oft derselbe Text wie der Grund oben (trefferunabhängig): dann nur einmal zeigen. */}
      {person?.blocker !== undefined && person.blocker !== attemptBlocker && <p className="combat-hint">{person.blocker}</p>}
      <p className="shop-hint muted">
        {repair.atYard
          ? `In der Werft: Die Werft repariert, was ausgewählt ist (Cr 100.000 je Treffer, Cr 1.000.000 je kritischem). Oder ein Engineer ab Engineering-1 repariert einen Treffer selbst, 8+: gelingt es, kostet das Material ${credits(repair.material.hit)} (kritisch ${credits(repair.material.critical)}), sonst die Gebühr ${credits(repair.fee.hit)} (kritisch ${credits(repair.fee.critical)}). Je Engineer ein Treffer am Tag oder ein kritischer in der Woche.`
          : 'Unterwegs nur provisorisch (SR 42): Je Charakter einmal in der Woche, 2W6 + Engineering 10+, dann ist der Treffer geflickt – er wirkt nicht mehr, die Werft berechnet ihn trotzdem. Kritische Treffer repariert nur die Werft.'}
      </p>
      {/* Der Grund zum Werft-Knopf (QoL 2026-12-01) als Zeile über der Aktionsleiste; der Sperr-Grund der Werft selbst steht schon als Banner oben. */}
      {yardBlocker !== undefined && <p className="combat-hint">Werft: {yardBlocker}</p>}
    </DetailPage>
  );
}

/** Eine Liste der Werft: Standardentwürfe oder Small Craft, der Preis als Knopf. */
/** Die Werft als Detailseite: Reparatur und Bewaffnung des eigenen Schiffs (2026-11-21g/h), dann die Standardentwürfe und die Small Craft (2026-11-21c), der Preis als Knopf. */
/** Bestellung an der Werft: bar oder mit Bankfinanzierung, die Zahlungen vorausgerechnet. */
function BuySheet({ ship, design, method, onMethod, onBack, onBuy, onClose }: { ship: ShipView; design: ShipYardRow; method: 'cash' | 'bank'; onMethod: (m: 'cash' | 'bank') => void; onBack: () => void; onBuy: () => void; onClose: () => void }) {
  // Ersetzt der Kauf das eigene Schiff, wird es zuerst verkauft; sein Erlös zählt zur Kasse (2026-11-28c).
  const funds = ship.funds + (design.trade ?? 0);
  const cash = funds >= design.price;
  const canPay = method === 'cash' ? cash : funds >= design.down;
  const monthly = Math.round((design.price * 2) / 480);
  return (
    <DetailPage
      title={design.smallCraft ? `${design.name} kaufen` : `${design.name} (${design.code}) kaufen`}
      aside={design.smallCraft ? `${design.hull} t · ${design.maneuver}G · ${design.becomes}` : `${design.hull} t · Jump-${design.jump} · ${design.maneuver}G`}
      onClose={onClose}
      foot={
        <>
          <button type="button" className="action soft" onClick={onBack}>
            ← Werft
          </button>
          <button type="button" className="action gold" disabled={!canPay} onClick={onBuy}>
            {method === 'cash' ? 'Bar kaufen' : 'Finanzieren und bestellen'}
          </button>
        </>
      }
    >
      <div className="segmented" role="radiogroup" aria-label="Bezahlart">
        <button type="button" role="radio" aria-checked={method === 'cash'} disabled={!cash} onClick={() => onMethod('cash')}>
          Bar aus der Kasse
        </button>
        <button type="button" role="radio" aria-checked={method === 'bank'} onClick={() => onMethod('bank')}>
          Bankfinanzierung
        </button>
      </div>
      {design.replaces !== undefined && design.trade !== undefined && (
        <dl className="profile">
          <div>
            <dt>Verkauf {design.replaces}</dt>
            <dd>{`${design.trade < 0 ? '−' : '+'} ${credits(Math.abs(design.trade))}`}</dd>
          </div>
        </dl>
      )}
      {method === 'cash' ? (
        <dl className="profile">
          <div>
            <dt>Preis</dt>
            <dd>{credits(design.price)}</dd>
          </div>
          <div>
            <dt>Kasse danach</dt>
            <dd>{credits(funds - design.price)}</dd>
          </div>
          <div>
            <dt>Bauzeit (Referenz)</dt>
            <dd>{design.months === 0 ? 'keine Angabe' : `${design.months} Monate`}</dd>
          </div>
        </dl>
      ) : (
        <dl className="profile">
          <div>
            <dt>Anzahlung (20 %)</dt>
            <dd>{credits(design.down)}</dd>
          </div>
          <div>
            <dt>Kreditsumme (200 %)</dt>
            <dd>{credits(design.price * 2)}</dd>
          </div>
          <div>
            <dt>Monatsrate</dt>
            <dd>{`${credits(monthly)} × 480`}</dd>
          </div>
          <div>
            <dt>Gesamt (220 %)</dt>
            <dd>{credits(design.down + design.price * 2)}</dd>
          </div>
        </dl>
      )}
      {!canPay && (
        <p className="error" role="alert">
          Die Kasse ({credits(funds)}{design.trade === undefined ? '' : ' mit dem Verkauf'}) reicht dafür nicht.
        </p>
      )}
      {design.replaces !== undefined && <p className="shop-hint muted">Die Gruppe hat schon „{design.replaces}“. Beim Kaufen wird es zuerst verkauft (Preis minus 10 % und 1 % je Jahr, Restschuld mit 40 % abgelöst); ein Dienstschiff wird zurückgegeben.</p>}
    </DetailPage>
  );
}

/**
 * Der Unterreiter **Beiboote** (Owner, 28. November 2026: „eigener Abschnitt wie Deckplan, Crew etc.“):
 * je Beiboot Name, Entwurf und wo es ist. Vorher stand die Liste nur im Blatt Bearbeiten.
 */
function CraftTab({ craft, smallCraft }: { readonly craft: Boat['craft']; readonly smallCraft: boolean }) {
  if (craft.length === 0) return <p className="log-empty">{smallCraft ? 'Ein Small Craft trägt keine Beiboote.' : 'Keine Beiboote. In der Werft im Reiter Small Craft zu haben.'}</p>;
  return (
    <>
      <div className="shop-table" role="table" aria-label="Beiboote">
        {craft.map((c) => (
          <div key={c.name} className="shop-row soft-row" role="row">
            <span role="cell" className="shop-name">
              <span className="shop-label">{c.name}</span>
              <span className="shop-meta">{c.design}</span>
            </span>
            <span role="cell" className="shop-num soft-kind muted">
              {c.where}
            </span>
          </div>
        ))}
      </div>
      <p className="shop-hint muted">Im Systemflug aussetzen und wieder andocken; mit einem Beiboot landet die Gruppe, während das Schiff in der Umlaufbahn bleibt, oder reist damit im System. Gesprungen wird nur mit allen Beibooten an Bord.</p>
    </>
  );
}

/** Bearbeiten des Schiffsbogens: Name, Treibstoff und Fracht in ganzen Tonnen. */
function EditSheet({ boat, onClose }: { boat: Boat; onClose: () => void }) {
  const game = useGame();
  const [name, setName] = useState(boat.name);
  const [fuel, setFuel] = useState(String(boat.fuel));
  const tons = (value: string, max: number) => /^\d+$/.test(value.trim()) && Number(value) <= max;
  const valid = name.trim() !== '' && tons(fuel, boat.fuelMax);
  // Ausblenden erst beim zweiten Tippen, wie Löschen sonst auch (Owner, 22. November 2026).
  const [retiring, setRetiring] = useState(false);
  return (
    <DetailPage
      title="Schiff bearbeiten"
      aside={`${boat.designName} (${boat.designCode})`}
      onClose={onClose}
      foot={
        <>
          <button
            type="button"
            className="action soft danger"
            disabled={boat.retireBlocker !== undefined}
            title={boat.retireBlocker}
            onClick={() => {
              if (!retiring) return setRetiring(true);
              haptic('pick');
              game.retireShip();
              onClose();
            }}
          >
            {retiring ? 'Wirklich ausblenden?' : 'Ausblenden'}
          </button>
          <button
            type="button"
            className="action gold"
            disabled={!valid}
            onClick={() => {
              haptic('pick');
              game.editShip({ name: name.trim(), fuel: Number(fuel) });
              onClose();
            }}
          >
            Speichern
          </button>
        </>
      }
    >
      <label className="field">
        <span>Name</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>Treibstoff (von {boat.fuelMax} t)</span>
        <input type="number" inputMode="numeric" min={0} max={boat.fuelMax} value={fuel} onChange={(e) => setFuel(e.target.value)} />
      </label>
      <p className="shop-hint muted">Fracht und Fahrgäste kommen über den Handel an Bord: Markt in einer Stadt, Fracht, Passagiere und Post an einer Welt im Subsektor.</p>
      <dl className="profile">
        {boat.initialLoan !== undefined && (
          <div>
            <dt>Kredit</dt>
            <dd>{credits(boat.initialLoan)}</dd>
          </div>
        )}
        {boat.monthlyPayment !== undefined && (
          <div>
            <dt>Monatsrate</dt>
            <dd>{`${credits(boat.monthlyPayment)} × 480`}</dd>
          </div>
        )}
        {boat.nextPayment !== undefined && (
          <div>
            <dt>Nächste Rate</dt>
            <dd>{boat.nextPayment}</dd>
          </div>
        )}
        <div>
          <dt>Crewbedarf</dt>
          <dd>{boat.crew}</dd>
        </div>
        <div>
          <dt>Grundpreis</dt>
          <dd>{mcr(boat.basePrice)}</dd>
        </div>
        <div>
          <dt>Preis (gezahlt)</dt>
          <dd>{credits(boat.price)}</dd>
        </div>
      </dl>
      {boat.loanBalance !== undefined && <p className="shop-hint muted">Die Bank hebt die Monatsrate automatisch ein, wenn sie fällig ist; ohne Deckung bleibt die Rate als Hinweis in der Kasse stehen.</p>}
      <p className="shop-hint muted">
        Ausblenden (für die Spielleitung): {boat.name}
        {boat.craft.length > 0 ? ' und seine Beiboote verschwinden' : ' verschwindet'} aus dem Bereich Schiff, gelöscht wird nichts – Buchungen und Log zeigen {boat.craft.length > 0 ? 'sie' : 'es'} weiter. Raten fallen keine mehr an. Danach lässt sich ein neues Schiff oder ein eigenständiges Small Craft kaufen.
      </p>
      {boat.retireBlocker && <p className="combat-hint">Ausblenden: {boat.retireBlocker}</p>}
    </DetailPage>
  );
}

/** Treibstoff kaufen: raffiniert zu Cr 500 je Tonne (SR 30), höchstens bis der Tank voll ist. */
function FuelSheet({ boat, ship, onClose }: { boat: Boat; ship: ShipView; onClose: () => void }) {
  const game = useGame();
  const need = boat.fuelMax - boat.fuel;
  const [qty, setQty] = useState(need);
  const cost = qty * ship.fuelPrice;
  const buyable = qty >= 1 && cost <= ship.funds;
  return (
    <DetailPage
      title="Treibstoff kaufen"
      aside={`Cr ${ship.fuelPrice} / t · raffiniert`}
      onClose={onClose}
      foot={
        <>
          <button
            type="button"
            className="action gold"
            disabled={!buyable}
            onClick={() => {
              haptic('pick');
              game.buyFuelTons(qty);
              onClose();
            }}
          >
            Kaufen
          </button>
        </>
      }
    >
      <label className="field">
        <span>Menge in Tonnen</span>
        <span className="fuel-row">
          <input type="number" inputMode="numeric" min={0} max={need} value={qty} onChange={(e) => setQty(Math.max(0, Math.min(need, Math.floor(Number(e.target.value) || 0))))} />
          <button type="button" className="ghost compact" disabled={need === 0} onClick={() => setQty(need)}>
            Voll tanken ({need} t)
          </button>
        </span>
      </label>
      <dl className="profile">
        <div>
          <dt>Tank danach</dt>
          <dd>
            {boat.fuel + qty} / {boat.fuelMax} t
          </dd>
        </div>
        <div>
          <dt>Kosten</dt>
          <dd>{credits(cost)}</dd>
        </div>
        <div>
          <dt>Kasse danach</dt>
          <dd>{credits(ship.funds - cost)}</dd>
        </div>
      </dl>
      {need === 0 ? <p className="shop-hint muted">Der Tank ist voll.</p> : cost > ship.funds ? <p className="error" role="alert">Die Kasse ({credits(ship.funds)}) reicht dafür nicht.</p> : null}
    </DetailPage>
  );
}

/** Umbenennen über das Stift-Symbol am Namen. */
function RenameSheet({ boat, onClose }: { boat: Boat; onClose: () => void }) {
  const game = useGame();
  const [name, setName] = useState(boat.name);
  return (
    <DetailPage
      title="Schiff umbenennen"
      onClose={onClose}
      foot={
        <>
          <button
            type="button"
            className="action gold"
            disabled={name.trim() === ''}
            onClick={() => {
              haptic('pick');
              game.renameShip(name.trim());
              onClose();
            }}
          >
            Speichern
          </button>
        </>
      }
    >
      <label className="field">
        <span>Name</span>
        <input autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </label>
    </DetailPage>
  );
}

/** Einen hinterlegten Deckplan groß ansehen; hier lässt er sich auch entfernen. */
function DeckSheet({ name, image, onClose }: { name: string; image: string; onClose: () => void }) {
  const game = useGame();
  // Erst der zweite Tipper löscht, wie im Bereich Schiff und in der Kampagnenwahl.
  const [confirming, setConfirming] = useState(false);
  return (
    <DetailPage
      title={name}
      aside="Deckplan"
      onClose={onClose}
      foot={
        <>
          <button
            type="button"
            className="action soft danger"
            onClick={() => {
              if (!confirming) {
                setConfirming(true);
                return;
              }
              void game.removeDeckPlan(name);
              onClose();
            }}
          >
            {confirming ? 'Löschen?' : 'Löschen'}
          </button>
          <button type="button" className="action gold" onClick={onClose}>
            Fertig
          </button>
        </>
      }
    >
      <img className="deck-large" src={image} alt={name} />
    </DetailPage>
  );
}

/** Die Teile des Systemflugs im Bereich Schiff (2026-11-30). */
type FlightTab = 'flight' | 'battle' | 'ship';

/** Der Unterreiter des Systemflugs: Flug, Kampf (nur im Raumkampf) und Schiff (GUI-Handbuch *Systemflug*). */
function FlightTabs({ part, battle, round, onPart }: { readonly part: FlightTab; readonly battle: boolean; /** Raumrunde und Phase für den Reiter Kampf, z. B. „R1 Schub“. */ readonly round?: string | undefined; readonly onPart: (part: FlightTab) => void }) {
  const parts: readonly { readonly id: FlightTab; readonly name: string }[] = [{ id: 'flight', name: 'Flug' }, ...(battle ? [{ id: 'battle' as const, name: round === undefined ? 'Kampf' : `Kampf · ${round}` }] : []), { id: 'ship', name: 'Schiff' }];
  return (
    <div className="sub-tabs" role="tablist" aria-label="Systemflug">
      {parts.map((p) => (
        <button key={p.id} type="button" role="tab" aria-selected={part === p.id} onClick={() => onPart(p.id)}>
          {p.name}
        </button>
      ))}
    </div>
  );
}
