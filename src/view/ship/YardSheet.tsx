import { useState, type CSSProperties, type ReactNode } from 'react';
import type { ShipView, ShipYardRow } from '../../controller';
import type { HintId } from '../../model';
import { Capacity } from '../Capacity';
import { DetailPage } from '../DetailPage';
import { mcr, price } from '../format';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { CloseIcon } from '../icons';

/** Die Unterreiter der Werft, in der Reihenfolge, in der sie stehen (2026-11-28). */
export type YardTab = 'ship' | 'ships' | 'craft';

const TABS: readonly YardTab[] = ['ship', 'ships', 'craft'];
const TAB_NAMES: Record<YardTab, string> = { ship: 'Mein Schiff', ships: 'Schiffe', craft: 'Small Craft' };

/** Das eigene Schiff mit allem, was die Werft zeigt. */
type Boat = NonNullable<ShipView['ship']>;
/** Ein Hardpoint mit seinem Turret und dessen Waffen. */
type Turret = Boat['turrets'][number];
/** Ein Angebot der Werft: eine Turmart oder eine Schiffswaffe (SE 10). */
type Offer = ShipView['shipWeapons'][number];

/** Was als Kurzdialog offen ist – eine Radio-Liste oder ein Bestätigen, nie beides. */
type Dialog =
  | { readonly kind: 'weapons'; readonly at: number }
  | { readonly kind: 'turretType'; readonly at: number }
  | { readonly kind: 'turret'; readonly at: number }
  | { readonly kind: 'weaponOut'; readonly at: number; readonly slot: number; readonly name: string }
  | { readonly kind: 'turretOut'; readonly at: number };

/**
 * Die **Werft** (überarbeitet 2026-11-28, GUI-Handbuch *Werft*): eine Detailseite im Bereich Schiff mit
 * dem Kopf „<Ort> · Raumhafen <X>“, dem Kapazitätskopf mit der **Kasse** und den drei **Unterreitern**
 * *Mein Schiff*, *Schiffe* und *Small Craft*. Gekauft wird nur an einer Werft (SR 29, *Wo gekauft
 * wird*): Der Grund steht als **Sperrhinweis** einmal oben im Reiter, alles Darunter ist gedimmt und
 * gesperrt. Umrüstet wird in **Hardpoint-Karten** mit Chips statt Auswahlfeldern; eingebaut, getauscht
 * und ausgebaut wird in **Kurzdialogen**, in denen erst gewählt und dann die Hauptaktion mit dem Preis
 * angetippt wird. Welcher Reiter offen ist, weiß der Bereich Schiff – die Bestellung und die Detailseite
 * Schaden führen in denselben Reiter zurück.
 */
export function YardSheet({
  ship,
  tab,
  onTab,
  hiddenHints,
  onBuy,
  onDamage,
  onClose,
}: {
  readonly ship: ShipView;
  readonly tab: YardTab;
  readonly onTab: (tab: YardTab) => void;
  readonly hiddenHints: readonly HintId[];
  readonly onBuy: (design: ShipYardRow) => void;
  readonly onDamage: () => void;
  readonly onClose: () => void;
}) {
  const game = useGame();
  const [dialog, setDialog] = useState<Dialog | undefined>(undefined);
  const boat = ship.ship;
  const rows = ship.yard.filter((d) => (tab === 'craft' ? d.smallCraft : !d.smallCraft)).sort((a, b) => a.price - b.price);
  const tabBlocker = tab === 'ships' ? ship.shipsBlocker : tab === 'craft' ? ship.craftBlocker : undefined;
  // Was in diesem Reiter gesperrt ist: der Grund des Reiters, im Reiter Mein Schiff der des Umrüstens.
  const blocker = tab === 'ship' ? boat?.armamentBlocker : tabBlocker;
  // Die Kasse wird nur rot, wenn sie selbst zu klein ist – die Werft offen, aber nichts in diesem
  // Reiter bezahlbar. Ein Reiter, der ganz gesperrt ist, macht die Kasse nicht rot (Entwurf Bild 5).
  const short =
    tab === 'ship'
      ? boat !== undefined && boat.hardpoints > 0 && boat.craftWeapons === undefined && boat.armamentBlocker === undefined && ![...ship.turretTypes, ...ship.shipWeapons].some((o) => o.affordable)
      : tabBlocker === undefined && rows.length > 0 && rows.every((d) => d.blocker === undefined && !d.affordable);
  const place = ship.yardPlace;
  const aside = place === undefined ? 'kein Ort' : place.port === undefined ? `${place.name} · kein Raumhafen` : `${place.name} · Raumhafen ${place.port}`;
  /** Eine Handlung aus einem Kurzdialog: sie wirkt, der Dialog ist zu. */
  const act = (run: () => void) => {
    haptic('pick');
    run();
    setDialog(undefined);
  };
  const turret = (at: number): Turret | undefined => boat?.turrets[at];
  return (
    <>
      <DetailPage title="Werft" aside={aside} onClose={onClose}>
        {ship.error && (
          <p className="error" role="alert">
            {ship.error}
          </p>
        )}
        <Capacity tiles={[{ label: 'Kasse', before: price(ship.funds), after: undefined, short }]} />
        <div className="segmented" style={{ '--seg-cols': TABS.length } as CSSProperties} role="tablist" aria-label="Werft">
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === tab}
              onClick={() => {
                setDialog(undefined);
                onTab(id);
              }}
            >
              {TAB_NAMES[id]}
            </button>
          ))}
        </div>
        {blocker !== undefined && <LockHint text={blocker} />}
        <div className={`yard-tab${blocker === undefined ? '' : ' locked'}`} role="tabpanel" aria-label={TAB_NAMES[tab]}>
          {tab === 'ship' ? (
            boat === undefined ? (
              <>
                <p className="log-empty">Noch kein Schiff. Im Reiter Schiffe kaufen.</p>
                <div className="yard-chips">
                  <button type="button" className="yard-chip add" onClick={() => onTab('ships')}>
                    Zu den Schiffen
                  </button>
                </div>
              </>
            ) : (
              <>
                {boat.damage.length > 0 && (
                  <button
                    type="button"
                    className="yard-damage"
                    aria-label="Schaden: Treffer ansehen und reparieren"
                    /** Reparieren kann nur die Werft: Was der Sperrhinweis sperrt, ist auch hier zu (2026-11-28). */
                    disabled={boat.repairBlocker !== undefined}
                    title={boat.repairBlocker}
                    onClick={onDamage}
                  >
                    <span className="yard-damage-t">
                      Schaden · {boat.damage.length} Treffer
                      <small>
                        {boat.damage.join(', ')}
                        {boat.turretsOut.length > 0 && boat.craftWeapons === undefined ? ` · Turret ${boat.turretsOut.join(', ')} ausgefallen` : ''} · Werft {mcr(boat.repairCost)}
                      </small>
                    </span>
                    <span className="yard-chev" aria-hidden="true">
                      ›
                    </span>
                  </button>
                )}
                {boat.hardpoints === 0 ? (
                  <p className="shop-hint muted">{boat.designName} hat keine Hardpoints.</p>
                ) : (
                  <>
                    <h2 className="section-title">
                      Bewaffnung von {boat.name} <span className="muted">· {boat.hardpoints} Hardpoint{boat.hardpoints === 1 ? '' : 's'}</span>
                    </h2>
                    <Hardpoints
                      locked={boat.armamentBlocker !== undefined}
                      /** Ein Small Craft wird nicht umgerüstet: die Bewaffnung ist nur anzusehen. */
                      view={boat.craftWeapons !== undefined}
                      turrets={boat.turrets}
                      hardpoints={boat.hardpoints}
                      onWeapon={(at) => setDialog({ kind: 'weapons', at })}
                      onType={(at) => setDialog({ kind: 'turretType', at })}
                      onWeaponOut={(at, slot, name) => setDialog({ kind: 'weaponOut', at, slot, name })}
                      onTurret={(at) => setDialog({ kind: 'turret', at })}
                    />
                    <YardHint id="yardArmament" hidden={hiddenHints.includes('yardArmament')} text="Einbauen bucht den Preis aus der Kasse, ohne Kredit. Ausbauen bringt nichts zurück. Preise nach SE 10." />
                  </>
                )}
              </>
            )
          ) : (
            <>
              {tab === 'craft' && boat !== undefined && ship.freeCargo !== undefined && (
                <p className="yard-hold muted mono">
                  Laderaum von {boat.name}: {ship.freeCargo} t frei
                </p>
              )}
              <YardList title={TAB_NAMES[tab]} rows={rows} funds={ship.funds} hideWhy={blocker !== undefined} onBuy={onBuy} />
              <YardHint
                id={tab === 'ships' ? 'yardShips' : 'yardCraft'}
                hidden={hiddenHints.includes(tab === 'ships' ? 'yardShips' : 'yardCraft')}
                text={
                  tab === 'ships'
                    ? 'Bar oder über die Bank: 20 % Anzahlung, 480 Monatsraten, zusammen 220 % (SR 29).'
                    : 'Ein Small Craft wird mit Schiff dessen Beiboot und liegt im Laderaum; ohne Schiff gehört es euch allein.'
                }
              />
            </>
          )}
        </div>
      </DetailPage>
      {/* Ein Tipp auf den Hintergrund oder Esc bricht ab; die Hauptaktion wirkt und schließt. */}
      {dialog !== undefined && dialog.kind === 'weapons' && turret(dialog.at) !== undefined && (
        <OfferDialog
          key={`w${dialog.at}`}
          title={`Waffe in Hardpoint ${dialog.at + 1}`}
          sub={`${turret(dialog.at)!.typeName} · Platz ${turret(dialog.at)!.weapons.length + 1} von ${turret(dialog.at)!.slots}`}
          offers={ship.shipWeapons}
          accept="Einbauen"
          onCancel={() => setDialog(undefined)}
          onAccept={(id) => act(() => game.installWeapon(dialog.at, id))}
        />
      )}
      {dialog !== undefined && dialog.kind === 'turretType' && turret(dialog.at) !== undefined && (
        <OfferDialog
          key={`t${dialog.at}`}
          title={`Turmart von Hardpoint ${dialog.at + 1}`}
          sub={`${turret(dialog.at)!.typeName} · ${turret(dialog.at)!.weapons.length} Waffe${turret(dialog.at)!.weapons.length === 1 ? '' : 'n'} an Bord`}
          offers={ship.turretTypes.filter((k) => k.id !== turret(dialog.at)!.typeId)}
          holding={turret(dialog.at)!.weapons.length}
          accept="Tauschen"
          onCancel={() => setDialog(undefined)}
          onAccept={(id) => act(() => game.replaceTurret(dialog.at, id))}
          below={
            <button type="button" className="ghost danger yard-remove" onClick={() => setDialog({ kind: 'turretOut', at: dialog.at })}>
              Turret ausbauen
            </button>
          }
        />
      )}
      {dialog !== undefined && dialog.kind === 'turret' && (
        <OfferDialog
          key={`i${dialog.at}`}
          title={`Turret auf Hardpoint ${dialog.at + 1}`}
          sub="Der Hardpoint ist frei."
          offers={ship.turretTypes}
          accept="Einbauen"
          onCancel={() => setDialog(undefined)}
          onAccept={(id) => act(() => game.installTurret(id))}
        />
      )}
      {dialog !== undefined && dialog.kind === 'weaponOut' && (
        <ConfirmDialog
          title={`${dialog.name} ausbauen?`}
          text="Dafür gibt es kein Geld zurück."
          onCancel={() => setDialog(undefined)}
          onAccept={() => act(() => game.removeWeapon(dialog.at, dialog.slot))}
        />
      )}
      {dialog !== undefined && dialog.kind === 'turretOut' && (
        <ConfirmDialog
          title={`Turret ${dialog.at + 1} ausbauen?`}
          text="Dafür gibt es kein Geld zurück – auch nicht für die Waffen darin."
          onCancel={() => setDialog(undefined)}
          onAccept={() => act(() => game.removeTurret(dialog.at))}
        />
      )}
    </>
  );
}

/**
 * Der **Sperrhinweis** (GUI-Handbuch *Werft*): warum in diesem Reiter gerade nichts geht – einmal oben,
 * in voller Schriftgröße, der erste Satz fett. Nicht rot alarmierend; der Strich am linken Rand sagt,
 * dass hier etwas zu ist.
 */
function LockHint({ text }: { text: string }) {
  const at = text.indexOf('. ');
  return (
    <p className="lock-hint">
      <b>{at < 0 ? text : text.slice(0, at + 1)}</b>
      {at < 0 ? '' : ` ${text.slice(at + 2)}`}
    </p>
  );
}

/** Der **Hinweis mit ✕** am Ende eines Reiters (GUI-Handbuch *Meldung und Hinweis*); das Gerät merkt sich das Ausblenden. */
function YardHint({ id, hidden, text }: { id: HintId; hidden: boolean; text: string }) {
  const game = useGame();
  if (hidden) return null;
  return (
    <div className="shop-hint-box yard-hint">
      <p className="muted shop-hint">{text}</p>
      <button type="button" className="icon-button" aria-label="Hinweis ausblenden" onClick={() => game.hideHint(id)}>
        <CloseIcon />
      </button>
    </div>
  );
}

/**
 * Die **Hardpoint-Karten**: erst die besetzten Hardpoints in Reihenfolge, dann je freiem Hardpoint eine
 * gestrichelte – wie heute nur am ersten freien ein Knopf zum Einbauen. Ein Tipp auf einen Chip öffnet
 * den passenden Kurzdialog; ein Small Craft wird nicht umgerüstet, seine Bewaffnung ist nur anzusehen.
 */
function Hardpoints({
  turrets,
  hardpoints,
  locked,
  view,
  onWeapon,
  onType,
  onWeaponOut,
  onTurret,
}: {
  readonly turrets: readonly Turret[];
  readonly hardpoints: number;
  /** Keine Werft hier: alles steht da, ist aber gedimmt und gesperrt. */
  readonly locked: boolean;
  /** Nur anzusehen (Small Craft): keine Chips zum Aus- und Einbauen. */
  readonly view: boolean;
  readonly onWeapon: (at: number) => void;
  readonly onType: (at: number) => void;
  readonly onWeaponOut: (at: number, slot: number, name: string) => void;
  readonly onTurret: (at: number) => void;
}) {
  const free = Math.max(0, hardpoints - turrets.length);
  return (
    <ul className="yard-hardpoints">
      {turrets.map((t, i) => (
        <li key={i} className="yard-hp">
          <div className="yard-hp-head">
            <b>Hardpoint {i + 1}</b>
            <span className="yard-hp-n">
              {t.weapons.length}/{t.slots}
            </span>
            {view ? (
              <span className="yard-hp-turret">{t.typeName}</span>
            ) : (
              <button type="button" className="yard-hp-turret" disabled={locked} aria-label={`Turmart von Hardpoint ${i + 1} ändern`} onClick={() => onType(i)}>
                {t.typeName} ▾
              </button>
            )}
          </div>
          <div className="yard-slots">
            {t.weapons.map((w, k) =>
              view ? (
                <span key={k} className="yard-chip weapon">
                  {w.name}
                </span>
              ) : (
                <button key={k} type="button" className="yard-chip weapon" disabled={locked} aria-label={`${w.name} in Hardpoint ${i + 1} ausbauen`} onClick={() => onWeaponOut(i, k, w.name)}>
                  {w.name} <span className="yard-x" aria-hidden="true">✕</span>
                </button>
              ),
            )}
            {!view &&
              Array.from({ length: t.slots - t.weapons.length }, (_, k) => (
                <button key={`add${k}`} type="button" className="yard-chip add" disabled={locked} aria-label={`Waffe in Hardpoint ${i + 1} einbauen`} onClick={() => onWeapon(i)}>
                  + Waffe
                </button>
              ))}
          </div>
        </li>
      ))}
      {!view &&
        Array.from({ length: free }, (_, k) => (
          <li key={`free${k}`} className="yard-hp free">
            <div className="yard-hp-head">
              <b>Hardpoint {turrets.length + k + 1}</b>
              <span className="yard-hp-n">· frei</span>
            </div>
            {/* Wie heute: eingebaut wird nur am ersten freien Hardpoint. */}
            {k === 0 && (
              <div className="yard-slots">
                <button type="button" className="yard-chip add" disabled={locked} aria-label={`Turret auf Hardpoint ${turrets.length + 1} einbauen`} onClick={() => onTurret(turrets.length)}>
                  + Turret
                </button>
              </div>
            )}
          </li>
        ))}
    </ul>
  );
}

/**
 * Die Liste der Werft: die Entwürfe nach Preis, der Preis als Knopf, der zur Bestellung führt. Ist eine
 * Zeile gesperrt, steht der Grund darunter (`yard-why`) – außer der Sperrhinweis oben nennt ihn schon
 * für den ganzen Reiter (`hideWhy`).
 */
function YardList({ title, rows, funds, hideWhy, onBuy }: { readonly title: string; readonly rows: readonly ShipYardRow[]; readonly funds: number; readonly hideWhy: boolean; readonly onBuy: (design: ShipYardRow) => void }) {
  return (
    <div className="shop-table" role="table" aria-label={title}>
      {rows.map((d) => {
        // Warum diese Zeile gesperrt ist: der Grund aus dem Model, sonst die Kasse.
        const why = d.blocker ?? (d.affordable ? undefined : `Anzahlung ${price(d.down)} · Kasse zu klein`);
        return (
          <div key={d.designId} className="shop-row ship-row" role="row">
            <span role="cell" className="shop-name">
              <span className="shop-label">
                {d.name} {!d.smallCraft && <small>{d.code}</small>}
              </span>
              <span className="shop-meta mono">{designLine(d)}</span>
              {why !== undefined && !hideWhy && <span className="yard-why">{why}</span>}
            </span>
            <span role="cell" className="shop-num">
              <button type="button" className="shop-price yard-price" title={d.blocker} disabled={!d.affordable} onClick={() => onBuy(d)}>
                <span>{mcr(d.price)}</span>
                {d.affordable && <span className="shop-price-sub">{d.price <= funds ? 'bar' : `Anzahlung ${price(d.down)}`}</span>}
                {d.owned && (
                  <span className="shop-owned" title="das habt ihr">
                    ✓
                  </span>
                )}
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Die Maße eines Entwurfs in einer Zeile: „100 t · J-2 · 2G · Crew 1 · Ship&apos;s Boat“, ein Small Craft ohne Jump und mit seiner Besetzung. */
function designLine(d: ShipYardRow): string {
  return d.smallCraft
    ? `${d.hull} t · ${d.maneuver}G · ${d.crew}`
    : `${d.hull} t · J-${d.jump} · ${d.maneuver}G · Crew ${d.crew.split(' (')[0]}${d.craft === '' ? '' : ` · ${d.craft}`}`;
}

/**
 * Das Gehäuse eines **Kurzdialog**s (GUI-Handbuch *Dialog und Kurzdialog*): oben der Titel, darunter die
 * Unterzeile und der Inhalt, unten „Abbrechen“ links und die Hauptaktion rechts im Daumenbereich. Ein
 * Tipp auf den Hintergrund und Esc (der Knopf trägt `data-escape`) schließen ab.
 */
function SheetDialog({
  title,
  sub,
  accept,
  acceptDisabled = false,
  danger = false,
  below,
  onCancel,
  onAccept,
  children,
}: {
  readonly title: string;
  readonly sub?: string | undefined;
  readonly accept: string;
  readonly acceptDisabled?: boolean;
  readonly danger?: boolean;
  readonly below?: ReactNode;
  readonly onCancel: () => void;
  readonly onAccept: () => void;
  readonly children: ReactNode;
}) {
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <section className="sheet note-sheet yard-dialog" role="dialog" aria-modal="true" aria-labelledby="yard-dialog-title">
        <div className="sheet-head">
          <h2 id="yard-dialog-title">{title}</h2>
        </div>
        {sub !== undefined && <p className="yard-dialog-sub muted">{sub}</p>}
        {children}
        {below}
        <div className="sheet-foot">
          <button type="button" className="ghost" data-escape onClick={onCancel}>
            Abbrechen
          </button>
          <span className="grow" />
          <button type="button" className={danger ? 'primary danger' : 'primary'} disabled={acceptDisabled} onClick={onAccept}>
            {accept}
          </button>
        </div>
      </section>
    </div>
  );
}

/**
 * Der Kurzdialog mit den Angeboten der Werft: Radio-Zeilen nach Preis, was die Kasse nicht hergibt, steht
 * ausgegraut da und sagt es. Gewählt und gebaut wird in zwei Tippern – ein Fehltipp kostet nichts, und der
 * Knopf unten rechts nennt den Preis der Wahl.
 */
function OfferDialog({
  title,
  sub,
  offers,
  holding,
  accept,
  below,
  onCancel,
  onAccept,
}: {
  readonly title: string;
  readonly sub: string;
  readonly offers: readonly Offer[];
  /** Nur beim Tausch der Turmart: wie viele Waffen im Turret liegen – eine Turmart mit weniger Plätzen lässt sie wegfallen. */
  readonly holding?: number | undefined;
  readonly accept: string;
  readonly below?: ReactNode;
  readonly onCancel: () => void;
  readonly onAccept: (id: string) => void;
}) {
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const sorted = [...offers].sort((a, b) => a.price - b.price);
  const picked = sorted.find((o) => o.id === chosen);
  return (
    <SheetDialog
      title={title}
      sub={sub}
      accept={picked === undefined ? accept : `${accept} · ${price(picked.price)}`}
      acceptDisabled={picked === undefined}
      below={below}
      onCancel={onCancel}
      onAccept={() => picked !== undefined && onAccept(picked.id)}
    >
      {sorted.length === 0 ? (
        <p className="yard-dialog-sub muted">Nichts mehr anzubieten.</p>
      ) : (
        <div className="yard-options" role="radiogroup" aria-label={title}>
          {sorted.map((o) => {
            const note = offerNote(o, holding);
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={o.id === chosen}
                disabled={!o.affordable}
                title={o.affordable ? undefined : 'Kasse zu klein'}
                className={`yard-option${o.id === chosen ? ' on' : ''}${o.affordable ? '' : ' short'}`}
                onClick={() => setChosen(o.id)}
              >
                <span className="yard-option-t">
                  {o.name}
                  {note !== '' && <small className="muted">{note}</small>}
                </span>
                <span className="yard-option-p mono">{price(o.price)}</span>
              </button>
            );
          })}
        </div>
      )}
    </SheetDialog>
  );
}

/** Die kleine Zeile unter dem Angebot: die Plätze einer Turmart, was ein Tausch mit den Waffen macht, und was die Kasse nicht hergibt. */
function offerNote(o: Offer, holding: number | undefined): string {
  const teile: string[] = [];
  if (o.slots !== undefined) {
    const plaetze = `${o.slots} Platz${o.slots === 1 ? '' : 'e'}`;
    teile.push(holding !== undefined && o.slots < holding ? `${plaetze} · nur ${o.slots} Waffe${o.slots === 1 ? '' : 'n'} bleibt` : plaetze);
  }
  if (!o.affordable) teile.push('Kasse zu klein');
  return teile.join(' · ');
}

/** Der Kurzdialog vor einem Ausbauen: Es gibt nichts zurück, deshalb fragt die Werft vorher – das ersetzt das frühere „Nochmal tippen“. */
function ConfirmDialog({ title, text, onCancel, onAccept }: { readonly title: string; readonly text: string; readonly onCancel: () => void; readonly onAccept: () => void }) {
  return (
    <SheetDialog title={title} accept="Ausbauen" danger onCancel={onCancel} onAccept={onAccept}>
      <p className="yard-dialog-sub">{text}</p>
    </SheetDialog>
  );
}
