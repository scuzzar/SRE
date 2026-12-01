import { useState, type CSSProperties, type ReactNode } from 'react';
import type { SaleRow, ShipView, ShipYardRow } from '../../controller';
import type { HintId } from '../../model';
import { Capacity } from '../Capacity';
import { DetailPage } from '../DetailPage';
import { mcr, price } from '../format';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { CloseIcon } from '../icons';

/** Die Unterreiter der Werft, in der Reihenfolge, in der sie stehen (2026-11-28). */
export type YardTab = 'ship' | 'ships' | 'craft' | 'sale';

const TABS: readonly YardTab[] = ['ship', 'ships', 'craft', 'sale'];
const TAB_NAMES: Record<YardTab, string> = { ship: 'Mein Schiff', ships: 'Schiffe', craft: 'Small Craft', sale: 'Verkauf' };

/** Das eigene Schiff mit allem, was die Werft zeigt. */
type Boat = NonNullable<ShipView['ship']>;
/** Ein Hardpoint mit seinem Turret und dessen Waffen. */
type Turret = Boat['turrets'][number];
/** Ein Angebot der Werft: eine Turmart oder eine Schiffswaffe (SE 10). */
type Offer = ShipView['shipWeapons'][number];

/** Was als Kurzdialog offen ist – eine Radio-Liste oder ein Bestätigen, nie beides. */
type Dialog =
  | { readonly kind: 'weapons'; readonly at: number; readonly vessel?: string }
  | { readonly kind: 'turretType'; readonly at: number }
  | { readonly kind: 'turret'; readonly at: number }
  | { readonly kind: 'weaponOut'; readonly at: number; readonly slot: number; readonly name: string; readonly vessel?: string }
  | { readonly kind: 'turretOut'; readonly at: number }
  | { readonly kind: 'sell'; readonly id: string };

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
  const tabBlocker = tab === 'ships' ? ship.shipsBlocker : tab === 'craft' ? ship.craftBlocker : tab === 'sale' ? ship.saleBlocker : undefined;
  // Wo eigentlich nicht gekauft wird, sagt ein Banner; gekauft wird trotzdem (Owner, 30. November 2026).
  const tabWarning = tab === 'ships' ? ship.shipsWarning : tab === 'craft' ? ship.craftWarning : undefined;
  // Was in diesem Reiter gesperrt ist: der Grund des Reiters, im Reiter Mein Schiff der des Umrüstens.
  const blocker = tab === 'ship' ? boat?.armamentBlocker : tabBlocker;
  // Die Kasse wird nur rot, wenn sie selbst zu klein ist – die Werft offen, aber nichts in diesem
  // Reiter bezahlbar. Ein Reiter, der ganz gesperrt ist, macht die Kasse nicht rot (Entwurf Bild 5).
  const short =
    tab === 'ship'
      ? boat !== undefined && boat.hardpoints > 0 && boat.craftWeapons === undefined && boat.armamentBlocker === undefined && ![...ship.turretTypes, ...ship.shipWeapons].some((o) => o.affordable)
      : tab === 'sale'
        ? false
        : tabBlocker === undefined && rows.length > 0 && rows.every((d) => d.blocker === undefined && !d.affordable);
  const place = ship.yardPlace;
  const aside = place === undefined ? 'kein Ort' : place.port === undefined ? `${place.name} · kein Raumhafen` : `${place.name} · Raumhafen ${place.port}`;
  /** Eine Handlung aus einem Kurzdialog: sie wirkt, der Dialog ist zu. */
  const act = (run: () => void) => {
    haptic('pick');
    run();
    setDialog(undefined);
  };
  const craftOf = (vessel: string | undefined) => (vessel === undefined ? undefined : boat?.yardCraft.find((c) => c.id === vessel));
  const turret = (at: number, vessel?: string): Turret | undefined => (vessel === undefined ? boat?.turrets[at] : craftOf(vessel)?.turrets[at]);
  const selling = dialog?.kind === 'sell' ? ship.sale.find((r) => r.id === dialog.id) : undefined;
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
        {blocker === undefined && (tab === 'ship' ? boat?.yardWarning : tabWarning) !== undefined && <RuleHint text={(tab === 'ship' ? boat?.yardWarning : tabWarning)!} />}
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
                  <>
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
                    {/* Warum Reparieren gerade nicht geht, sichtbar unter dem Knopf (auf dem Handy ist der Titel unsichtbar); nennt ihn der Sperrhinweis oben schon, nicht zweimal. */}
                    {boat.repairBlocker !== undefined && boat.repairBlocker !== blocker && <p className="shop-hint muted">{boat.repairBlocker}</p>}
                  </>
                )}
                {boat.hardpoints === 0 && boat.craftWeapons === undefined ? (
                  <p className="shop-hint muted">{boat.designName} hat keine Hardpoints.</p>
                ) : (
                  <>
                    <h2 className="section-title">
                      Bewaffnung von {boat.name} <span className="muted">{boat.craftWeapons === undefined ? `· ${boat.hardpoints} Hardpoint${boat.hardpoints === 1 ? '' : 's'}` : '· Small Craft'}</span>
                    </h2>
                    <Hardpoints
                      locked={boat.armamentBlocker !== undefined}
                      /** Ein Small Craft hat eine feste Small Craft Weaponry: nur Waffen ein- und ausbauen (2026-11-30). */
                      view={false}
                      fixed={boat.craftWeapons !== undefined}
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
                {boat.ammo !== undefined && <AmmoRows rows={boat.ammo} hideWhy={boat.armamentBlocker !== undefined} />}
                {boat.yardCraft.map((c) => (
                  <div key={c.id} className="yard-craft">
                    <h2 className="section-title">
                      Bewaffnung von {c.name} <span className="muted">· {c.designName}</span>
                    </h2>
                    <Hardpoints
                      locked={boat.armamentBlocker !== undefined}
                      view={false}
                      fixed
                      label={c.name}
                      turrets={c.turrets}
                      hardpoints={0}
                      onWeapon={(at) => setDialog({ kind: 'weapons', at, vessel: c.id })}
                      onType={() => undefined}
                      onWeaponOut={(at, slot, name) => setDialog({ kind: 'weaponOut', at, slot, name, vessel: c.id })}
                      onTurret={() => undefined}
                    />
                    {c.ammo !== undefined && <AmmoRows rows={c.ammo} vessel={c.id} hideWhy={boat.armamentBlocker !== undefined} />}
                  </div>
                ))}
              </>
            )
          ) : tab === 'sale' ? (
            <>
              {ship.sale.length === 0 ? <p className="log-empty">Kein Schiff zu verkaufen.</p> : <SaleList rows={ship.sale} hideWhy={blocker !== undefined} onSell={(id) => setDialog({ kind: 'sell', id })} />}
              <YardHint id="yardSale" hidden={hiddenHints.includes('yardSale')} text="Ein Schiff bringt den gezahlten Preis minus 10 % und 1 % je Jahr Alter. Eine Restschuld wird mit 40 % abgelöst – der geliehene Anteil ohne künftige Zinsen. Ein Dienstschiff des Scout Service wird ohne Geld zurückgegeben." />
            </>
          ) : (
            <>
              {tab === 'craft' && boat !== undefined && ship.freeCargo !== undefined && (
                <p className="yard-hold muted mono">
                  Laderaum von {boat.name}: {ship.freeCargo} t frei
                </p>
              )}
              <YardList title={TAB_NAMES[tab]} rows={rows} funds={ship.funds} hideWhy={blocker !== undefined} warnShown={tabWarning !== undefined} onBuy={onBuy} />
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
      {dialog !== undefined && dialog.kind === 'weapons' && turret(dialog.at, dialog.vessel) !== undefined && (
        <OfferDialog
          key={`w${dialog.at}`}
          title={dialog.vessel === undefined ? (boat?.craftWeapons === undefined ? `Waffe in Hardpoint ${dialog.at + 1}` : `Waffe für ${boat.name}`) : `Waffe für ${craftOf(dialog.vessel)!.name}`}
          sub={`${turret(dialog.at, dialog.vessel)!.typeName} · Platz ${turret(dialog.at, dialog.vessel)!.weapons.length + 1} von ${turret(dialog.at, dialog.vessel)!.slots}`}
          offers={dialog.vessel === undefined ? ship.shipWeapons : craftOf(dialog.vessel)!.offers}
          accept="Einbauen"
          onCancel={() => setDialog(undefined)}
          onAccept={(id) => act(() => game.installWeapon(dialog.at, id, dialog.vessel))}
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
          onAccept={() => act(() => game.removeWeapon(dialog.at, dialog.slot, dialog.vessel))}
        />
      )}
      {selling !== undefined && (
        <SheetDialog
          title={selling.returned ? `${selling.name} zurückgeben?` : `${selling.name} verkaufen?`}
          sub={selling.design}
          accept={selling.returned && selling.net === 0 ? 'Zurückgeben' : `${selling.returned ? 'Zurückgeben' : 'Verkaufen'} · ${signed(selling.net)}`}
          acceptDisabled={selling.blocker !== undefined}
          danger
          onCancel={() => setDialog(undefined)}
          onAccept={() => act(() => game.sellShip(selling.id))}
        >
          <SaleBill row={selling} />
        </SheetDialog>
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
 * Das **Regelbanner** (GUI-Handbuch *Werft*, 2026-11-30): Nach den Regeln ginge das hier eigentlich
 * nicht – gekauft wird trotzdem, der Spieler hält sich selbst daran. Klein, nichts wird gedimmt.
 */
export function RuleHint({ text }: { text: string }) {
  return (
    <p className="rule-hint" role="note">
      <b>Eigentlich nicht erlaubt:</b> {text} Kaufen geht trotzdem.
    </p>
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
  fixed = false,
  label,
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
  /** Small Craft (2026-11-30): eine feste Small Craft Weaponry, nur Waffen ein- und ausbauen. */
  readonly fixed?: boolean;
  /** Der Name des Small Craft für die Beschriftung der Knöpfe; ohne heißt es „Hardpoint n“. */
  readonly label?: string;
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
            <b>{fixed ? 'Bewaffnung' : `Hardpoint ${i + 1}`}</b>
            <span className="yard-hp-n">
              {t.weapons.length}/{t.slots}
            </span>
            {view || fixed ? (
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
                <button key={k} type="button" className="yard-chip weapon" disabled={locked} aria-label={label === undefined ? `${w.name} in Hardpoint ${i + 1} ausbauen` : `${w.name} aus ${label} ausbauen`} onClick={() => onWeaponOut(i, k, w.name)}>
                  {w.name} <span className="yard-x" aria-hidden="true">✕</span>
                </button>
              ),
            )}
            {!view &&
              Array.from({ length: t.slots - t.weapons.length }, (_, k) => (
                <button key={`add${k}`} type="button" className="yard-chip add" disabled={locked} aria-label={label === undefined ? `Waffe in Hardpoint ${i + 1} einbauen` : `Waffe in ${label} einbauen`} onClick={() => onWeapon(i)}>
                  + Waffe
                </button>
              ))}
          </div>
        </li>
      ))}
      {!view &&
        !fixed &&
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
function YardList({ title, rows, funds, hideWhy, warnShown, onBuy }: { readonly title: string; readonly rows: readonly ShipYardRow[]; readonly funds: number; readonly hideWhy: boolean; /** Das Banner oben nennt die Warnung schon für alle Zeilen. */ readonly warnShown: boolean; readonly onBuy: (design: ShipYardRow) => void }) {
  return (
    <div className="shop-table" role="table" aria-label={title}>
      {rows.map((d) => {
        // Warum diese Zeile gesperrt ist: der Grund aus dem Model, sonst die Kasse.
        const why = d.blocker ?? (d.affordable ? undefined : `Anzahlung ${price(d.down)} · Kasse zu klein${d.trade === undefined ? '' : ` (mit Verkauf von ${d.replaces})`}`);
        const cash = d.price <= funds + (d.trade ?? 0);
        return (
          <div key={d.designId} className="shop-row ship-row" role="row">
            <span role="cell" className="shop-name">
              <span className="shop-label">
                {d.name} {!d.smallCraft && <small>{d.code}</small>}
              </span>
              <span className="shop-meta mono">{designLine(d)}</span>
              {d.replaces !== undefined && !d.owned && <span className="shop-meta mono">ersetzt {d.replaces} · {signed(d.trade ?? 0)}</span>}
              {why !== undefined && !hideWhy && <span className="yard-why">{why}</span>}
              {why === undefined && d.warning !== undefined && !warnShown && <span className="yard-why">Eigentlich nicht hier: {d.warning}</span>}
            </span>
            <span role="cell" className="shop-num">
              <button type="button" className="shop-price yard-price" title={d.blocker} disabled={!d.affordable} onClick={() => onBuy(d)}>
                <span>{mcr(d.price)}</span>
                {d.affordable && <span className="shop-price-sub">{cash ? 'bar' : `Anzahlung ${price(d.down)}`}</span>}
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

/** Ein Betrag mit Vorzeichen, wie er in die Kasse geht: „+ Cr 3.708.000“, „− Cr 120.000“. */
function signed(amount: number): string {
  return `${amount < 0 ? '−' : '+'} ${price(Math.abs(amount))}`;
}

/**
 * Der Reiter **Verkauf** (2026-11-28c, GUI-Handbuch *Werft*): das eigene Schiff mit den Beibooten seines
 * Entwurfs, darunter jedes einzeln gekaufte Beiboot. Der Knopf nennt, was in die Kasse geht; ein Tipp
 * öffnet den Kurzdialog mit der Rechnung.
 */
function SaleList({ rows, hideWhy, onSell }: { readonly rows: readonly SaleRow[]; readonly hideWhy: boolean; readonly onSell: (id: string) => void }) {
  return (
    <div className="shop-table" role="table" aria-label="Verkauf">
      {rows.map((r) => (
        <div key={r.id} className="shop-row ship-row" role="row">
          <span role="cell" className="shop-name">
            <span className="shop-label">{r.name}</span>
            <span className="shop-meta mono">
              {r.design}
              {r.along === '' ? '' : ` · mit ${r.along}`}
            </span>
            <span className="shop-meta mono">{r.returned ? 'Dienstschiff · ohne Erlös' : `Wert ${price(r.value)}${r.payoff > 0 ? ` · Ablöse ${price(r.payoff)}` : ''}`}</span>
            {r.blocker !== undefined && !hideWhy && <span className="yard-why">{r.blocker}</span>}
          </span>
          <span role="cell" className="shop-num">
            <button type="button" className="shop-price yard-price" title={r.blocker} disabled={r.blocker !== undefined} onClick={() => onSell(r.id)}>
              <span>{r.returned && r.net === 0 ? 'Zurückgeben' : signed(r.net)}</span>
              {!(r.returned && r.net === 0) && <span className="shop-price-sub">{r.returned ? 'zurückgeben' : 'verkaufen'}</span>}
            </button>
          </span>
        </div>
      ))}
    </div>
  );
}

/** Die Rechnung im Kurzdialog des Verkaufs: je Schiff und Beiboot Erlös und Ablöse, unten was in die Kasse geht. */
function SaleBill({ row }: { readonly row: SaleRow }) {
  return (
    <dl className="profile yard-bill">
      {row.returned && (
        <div>
          <dt>{row.name}</dt>
          <dd>zurück an den Scout Service</dd>
        </div>
      )}
      {row.lines.map((l) => (
        <div key={l.name}>
          <dt>{l.name}</dt>
          <dd>
            {price(l.value)}
            {l.payoff > 0 ? ` · Ablöse − ${price(l.payoff)}` : ''}
          </dd>
        </div>
      ))}
      {row.along !== '' && (
        <div>
          <dt>Beiboote des Entwurfs</dt>
          <dd>gehen mit ({row.along})</dd>
        </div>
      )}
      <div>
        <dt>In die Kasse</dt>
        <dd>{signed(row.net)}</dd>
      </div>
    </dl>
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
                disabled={!o.affordable || o.blocker !== undefined}
                title={o.blocker ?? (o.affordable ? undefined : 'Kasse zu klein')}
                className={`yard-option${o.id === chosen ? ' on' : ''}${o.affordable && o.blocker === undefined ? '' : ' short'}`}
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
  if (o.blocker !== undefined) teile.push(o.blocker);
  else if (!o.affordable) teile.push('Kasse zu klein');
  return teile.join(' · ');
}

/** Munition eines Schiffs (2026-11-30): je Art Bestand und Preis, darunter Chips zum Kaufen; alle Gründe der Chips als eine Zeile, wenn es nicht geht. */
function AmmoRows({ rows, vessel, hideWhy }: { readonly rows: NonNullable<Boat['ammo']>; readonly vessel?: string; readonly hideWhy: boolean }) {
  const game = useGame();
  return (
    <>
      <h2 className="section-title">Munition</h2>
      {rows.map((a) => {
        // Die Chips (+1, +3) können verschiedene Gründe haben: alle verschiedenen zusammen in eine Zeile (QoL 2026-11-29).
        const whys = [...new Set(a.blockers)].filter((b) => b !== undefined);
        return (
          <div key={a.kind} className="yard-ammo">
            <p className="yard-hold muted mono">
              {a.name}: {a.ready} schussbereit · {a.stock} im Vorrat · {price(a.price)} je Stück
            </p>
            <div className="yard-chips">
              {([1, 3] as const).map((n, i) => (
                <button key={n} type="button" className="yard-chip add" disabled={a.blockers[i] !== undefined} title={a.blockers[i]} onClick={() => game.buyAmmunition(a.kind, n, vessel)}>
                  +{n} · {price(n * a.price)}
                </button>
              ))}
            </div>
            {whys.length > 0 && !hideWhy && <p className="shop-hint muted">{whys.join(' · ')}</p>}
          </div>
        );
      })}
      <p className="shop-hint muted">Gekauftes füllt zuerst die leeren Magazine, der Rest geht in den Vorrat: 20 Stück je Tonne Laderaum. Preise nach SR 33.</p>
    </>
  );
}

/** Der Kurzdialog vor einem Ausbauen: Es gibt nichts zurück, deshalb fragt die Werft vorher – das ersetzt das frühere „Nochmal tippen“. */
function ConfirmDialog({ title, text, onCancel, onAccept }: { readonly title: string; readonly text: string; readonly onCancel: () => void; readonly onAccept: () => void }) {
  return (
    <SheetDialog title={title} accept="Ausbauen" danger onCancel={onCancel} onAccept={onAccept}>
      <p className="yard-dialog-sub">{text}</p>
    </SheetDialog>
  );
}
