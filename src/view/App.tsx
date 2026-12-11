import { useState, type ReactElement } from 'react';
import { LiftoffStage } from './space/LiftoffStage';
import type { Screen } from '../controller';
import { AboutScreen } from './AboutScreen';
import { CampaignSheet } from './CampaignSheet';
import { CharacterEditor } from './characters/CharacterEditor';
import { CombatScreen, type Patient } from './combat/CombatScreen';
import { EncounterScreen, type EncounterOptions } from './combat/EncounterScreen';
import { EncounterChoiceDialog, EncounterRollDialog } from './combat/EncounterRollDialog';
import { EncounterDock } from './combat/EncounterDock';
import { TradeScreen } from './trade/TradeScreen';
import { SettlementDialog } from './trade/SettlementDialog';
import { ShopScreen } from './shop/ShopScreen';
import { ShipScreen } from './ship/ShipScreen';
import { CharactersScreen } from './characters/CharactersScreen';
import { NpcScreen } from './characters/NpcScreen';
import { FundsScreen } from './characters/FundsScreen';
import { GenerationSheet } from './characters/GenerationSheet';
import { ResultDialog } from './characters/ResultDialog';
import { PsiDialogs } from './psionics/PsiDialogs';
import { useGame, useSnapshot } from './game-context';
import { useEscapeCloses, useShortcuts } from './keyboard';
import { useIsDesktop } from './media';
import { CloseIcon, EncounterIcon, LogIcon, MenuIcon, MissionsIcon, PeopleIcon, ShipIcon } from './icons';
import { MissionsScreen } from './missions/MissionsScreen';
import { Menu } from './Menu';
import { ElsewhereDialog, NoticeToast } from './Notices';
import { CardSheet } from './oracle/CardSheet';
import { DiceRoll } from './oracle/DiceRoll';
import { OracleScreen } from './oracle/OracleScreen';
import { OracleDock } from './oracle/OracleDock';
import { TaskPage } from './oracle/TaskPage';
import { SectorPicker, SectorScreen } from './sector/SectorScreen';
import { useWorldDock } from './sector/WorldSheet';
import { JourneySheet } from './sector/JourneySheet';
import { SystemJourneySheet } from './sector/SystemJourneySheet';
import { LandingPage } from './sector/LandingPage';
import { ShipCheckDialog } from './space/ShipCheckDialog';
import { FieldCard, GlobeScreen } from './sector/GlobeScreen';
import { FieldDock } from './sector/FieldDock';
import type { ShotEffect } from './space/SpaceLayer';
import { SystemScreen } from './sector/SystemScreen';
import { ZoomLevels } from './sector/ZoomLevels';
import { LoadingOverlay } from './loading';
import { NpcRunDisc } from './NpcRunDisc';
import { Tray } from './Tray';
import { SpaceVolley } from './space/SpaceVolley';

/**
 * Die fünf Bereiche der Navigationsleiste im Ziehblatt bzw. oben in der Seitenspalte des Desktops, in dieser Reihenfolge. Im
 * Bereich Begegnung schaltet man oben zwischen Begegnung und Kampf um, im Bereich Charaktere zwischen
 * SC, Kasse und NSC (`also`); den Shop öffnet „Einkaufen“ am Feld bzw. an der Weltkarte des
 * Aufenthaltsorts.
 */
const areas: readonly { readonly id: Screen; readonly label: string; readonly Icon: () => ReactElement; readonly also?: readonly Screen[] }[] = [
  { id: 'oracle', label: 'Log', Icon: LogIcon },
  { id: 'encounter', label: 'Begegnung', Icon: EncounterIcon, also: ['combat'] },
  { id: 'characters', label: 'Charaktere', Icon: PeopleIcon, also: ['funds', 'npcs'] },
  { id: 'ship', label: 'Schiff', Icon: ShipIcon },
  { id: 'missions', label: 'Missionen', Icon: MissionsIcon },
];

/** Der Bereich, zu dem ein Screen gehört; der Shop und „Über die App“ gehören zu keinem. */
const areaOf = (screen: Screen) => areas.find((a) => a.id === screen || a.also?.includes(screen));

export function App() {
  const game = useGame();
  const view = useSnapshot();
  // Desktop-Modus (ab 1024 px): links eine Spalte mit der Navigationsleiste und darunter dem Log oder dem
  // gewählten Bereich bzw. Feld, rechts die Grundkarte. Auf dem Smartphone liegt die Grundkarte unter
  // dem Ziehblatt.
  const desktop = useIsDesktop();
  // Ob das Menü offen ist, ist reine Darstellung; was man darin wählt, entscheidet der Controller.
  const [menu, setMenu] = useState(false);
  // Wen der Heilen-Dialog im Kampf zeigt.
  const [patient, setPatient] = useState<Patient | undefined>(undefined);
  // Was im Bereich Begegnung eingestellt ist (wie viele Tage, Manuell wählen, NSC dazunehmen): reine
  // Darstellung, auf dem Blatt gewählt, von der Aktionsleiste unten benutzt.
  const [encounterOptions, setEncounterOptions] = useState<EncounterOptions>({ days: 1, manual: false, withNpcs: false });
  // Ob der Hinweis „OneDrive hat dich abgemeldet“ weggeklickt ist; reine Darstellung, beim nächsten
  // Start kommt er wieder, solange die Anmeldung fehlt.
  const [syncHintClosed, setSyncHintClosed] = useState(false);
  const [storageHintClosed, setStorageHintClosed] = useState(false);
  // Der Platz im Ziehblatt bzw. Panel, in den der Subsektor sein gewähltes Feld zeichnet.
  const [fieldSlot, setFieldSlot] = useState<HTMLDivElement | null>(null);
  // Esc schließt das oberste Popup; die Ziffern wählen den Bereich an dieser Stelle.
  useEscapeCloses(menu);
  useShortcuts(Object.fromEntries(areas.map((a, i) => [String(i + 1), () => game.showScreen(a.id)])));
  // Die Weltkarte eines gewählten Feldes, als Feld und als Aktionsleiste unten, wie beim Globus; ohne Globus,
  // sonst zeigt der seine eigene (`panel === 'world'`).
  // Auf dem Globus steht dieselbe Weltkarte im Blatt, wenn man oben auf den Namen tippt (Owner, 21. November 2026).
  // Beim NSC wählen (auch an der Weltkarte, 2026-11-27) tritt die Weltkarte zurück, damit die NSC-Liste zu sehen ist.
  // Über der offenen Raumkarte fehlt der Knopf „Raum“ (2026-12-06): man steht schon im Raum.
  // Über der Raumkarte steht der Bereich Schiff mit dem Systemflug, nicht die Weltkarte (2026-12-07b).
  // Ein Tipp auf die Welt des Flugs legt ihre Weltkarte mit „Landen“ darüber (2026-12-07e).
  const worldShown = view.world && (!view.space?.flight || view.space.flight.card) && (!view.globe || view.worldCard) && !view.npcs.placing ? view.world : undefined;
  const worldDock = useWorldDock(worldShown, view.world !== undefined && view.location === view.world.id, view.travel, view.log, view.logDays, view.globe !== undefined, view.orders, { npcTotal: view.npcs.total, missionPicking: view.missions.picking });

  // Der Schuss, dessen Würfe gerade liegen: Die Raumkarte zeigt dazu Laserstrahl und Trefferzonen (2026-11-21i).
  const [shot, setShot] = useState<ShotEffect | undefined>(undefined);

  if (!view.ready) return <div className="app" aria-busy="true" />;
  const closeResult = () => game.closeResult();

  // Der Ankunftsdialog (2026-12-05): Die Begegnungsprüfung der Ankunft steht im Dialog der Reise selbst,
  // nicht als Blatt darüber; die übrigen Prüfungen (Start, von Hand) bleiben ihr eigener Dialog.
  const arrivalCheck = view.shipCheck?.occasion === 'arrival' && (view.journey !== undefined || view.systemJourney !== undefined) ? view.shipCheck : undefined;
  const checkDialog = arrivalCheck === undefined ? view.shipCheck : undefined;

  // Den Sektor gibt es nicht mehr als Bereich: Er ist die Grundkarte ohne Globus. Wer dort noch steht,
  // sieht das Log.
  const screen: Screen = view.screen === 'sector' ? 'oracle' : view.screen;
  // Ein angetipptes Feld des Globus steht an der Stelle des Bereichs, ebenso eine gewählte Weltkarte
  // und ein gewähltes Feld des Subsektors (das zeichnet der Subsektor selbst in den Platz, den
  // `.field-slot` freihält). Für die Heimatwelt- bzw. Welt-eines-Terms-Wahl (`picking`) steht der
  // Subsektor schon selbst in einem Blatt; die neue Welt bekommt dort ein eigenes, obendrauf.
  const globeField = view.globe?.picked ? <FieldCard globe={view.globe} error={view.world?.error} log={view.log} logDays={view.logDays} tripPlan={view.tripPlan} /> : undefined;
  // Solange die Gruppe einen Landeplatz wählen muss, steht unten die Seite Landeplatz über der Kugel
  // (2026-12-06): ein Klick auf eine Zeile landet, ein Tipp auf die Kugel wählt den Ort aus.
  const landingPage = view.landing && !view.journey && !view.systemJourney && !view.shipCheck ? <LandingPage landing={view.landing} /> : undefined;
  // Die Bedienung der Raumkarte steht im Bereich Schiff (Owner, 21. November 2026), nicht mehr an der Stelle des Bereichs.
  const field = landingPage ?? globeField ?? (view.picking ? undefined : worldDock.field) ?? (!view.globe && view.selected ? <div ref={setFieldSlot} className="field-slot" /> : undefined);
  const area = (
    <>
      {screen === 'encounter' && <EncounterScreen view={view} options={encounterOptions} onOptions={setEncounterOptions} />}
      {screen === 'combat' && <CombatScreen view={view} patient={patient} onPatient={setPatient} />}
      {screen === 'shop' && <ShopScreen view={view} onClose={desktop ? undefined : () => game.closeShop()} />}
      {screen === 'trade' && <TradeScreen view={view} />}
      {screen === 'ship' && <ShipScreen view={view} />}
      {screen === 'characters' && <CharactersScreen view={view} />}
      {screen === 'npcs' && <NpcScreen view={view} />}
      {screen === 'funds' && <FundsScreen view={view} />}
      {screen === 'missions' && <MissionsScreen view={view} />}
      {screen === 'about' && <AboutScreen persistent={view.persistent} durable={view.durable} />}
    </>
  );

  const nav = (
    <nav className="nav" aria-label="Bereiche">
      {areas.map(({ id, label, Icon, also }, i) => {
        const open = (screen === id || also?.includes(screen) === true) && !field;
        return (
        <button
          key={id}
          type="button"
          aria-current={open ? 'page' : undefined}
          title={`${label} (${i + 1})`}
          aria-keyshortcuts={String(i + 1)}
          // Im Desktop-Modus führt ein zweiter Klick auf den offenen Bereich zurück zum Log; sonst
          // bleibt ein offener Bereich, wie er ist (im Bereich Charaktere etwa bei NSC oder Kasse).
          onClick={() => game.showScreen(open ? (desktop ? 'oracle' : screen) : id)}
        >
          <Icon />
          {label}
        </button>
        );
      })}
    </nav>
  );

  const banners = (
    <>
      {view.storageError && (
        <p className="banner" role="alert">
          {view.storageError}
        </p>
      )}
      {/* ✕ blendet ihn aus, bis die Seite neu lädt: Merken kann sich das hier niemand, genau der Speicher fehlt. */}
      {!view.persistent && !view.storageError && !storageHintClosed && (
        <div className="banner sync-hint" role="status">
          <span>Dieser Browser speichert hier nichts dauerhaft: Kampagnen, Charaktere und Sektor sind beim Schließen weg. Zum Sichern über die Kampagnenwahl exportieren.</span>
          <button type="button" className="icon-button" aria-label="Hinweis schließen" onClick={() => setStorageHintClosed(true)}>
            <CloseIcon />
          </button>
        </div>
      )}
      {view.sync.status === 'expired' && !syncHintClosed && (
        <div className="banner sync-hint" role="alert">
          <span>OneDrive hat dich abgemeldet, es wird nicht mehr abgeglichen.</span>
          <button type="button" className="ghost compact" onClick={() => void game.signIn()}>
            Wieder anmelden
          </button>
          <button type="button" className="icon-button" aria-label="Hinweis schließen" onClick={() => setSyncHintClosed(true)}>
            <CloseIcon />
          </button>
        </div>
      )}
    </>
  );

  // Die Aktionsleiste Notiz, Tag, Würfeln, Karte: im Ziehblatt nur im Log, die übrigen Bereiche haben unten
  // Platz für ihre eigenen Knöpfe; in der Seitenspalte des Desktops unter jedem Bereich, der keine
  // eigene Aktionsleiste hat, und unter Schiff (1 Tag und 2W6 auch dort, 2026-11-22c), nur unter dem
  // Kampf nicht (Owner, 26. November 2026). Beim angetippten Feld des Globus steht dort stattdessen die Aktionsleiste des Felds.
  const dock = <OracleDock view={view} shortcuts />;
  const fieldDock = view.globe?.picked ? <FieldDock globe={view.globe} trip={view.trip} tripPlan={view.tripPlan} npcs={view.npcs} missionPicking={view.missions.picking} marketBlocker={view.marketBlocker} /> : undefined;
  // Im Bereich Begegnung: die Würfe der Begegnungen und die Zeit bzw. Weiterfahren.
  const encounterDock = screen === 'encounter' && field === undefined ? <EncounterDock view={view} options={encounterOptions} /> : undefined;
  const own = landingPage === undefined ? fieldDock ?? (view.picking ? undefined : worldDock.foot) ?? encounterDock : undefined;
  // Die Detailseite Probe (2026-11-27) tritt an die Stelle dessen, was offen ist; ihre Aktionsleiste (2W6 und
  // die drei Stufen) bringt die des Logs mit, damit der Wurf dort weiterrollt, wo er begonnen hat.
  const taskPage = view.taskPage && view.editor === undefined;
  const foot = taskPage ? dock : (own ?? ((desktop || screen === 'oracle') && field === undefined && screen !== 'combat' ? dock : undefined));

  // Die Grundkarte (2026-12-07): die Systemkarte (im Systemflug mit dem Flug darin, 2026-12-07d), der Globus der offenen Welt oder der Subsektor.
  // Rechts die Knöpfe der Zoomstufen, oben rechts das Menü.
  const base = (
    <div className="base">
      {view.systemMap ? (
        <SystemScreen key={`system-${view.systemMap.hex}`} map={view.systemMap} space={view.space} shot={shot} />
      ) : view.globe ? (
        <GlobeScreen key={`globe-${view.globe.id}`} globe={view.globe} world={view.world} card={view.worldCard} logDays={view.logDays} trip={view.trip} focus={view.globeFocus} pick={view.landing?.picked} />
      ) : (
        <div className="base-sector">
          <SectorScreen view={view} fill dockTo={fieldSlot} />
        </div>
      )}
      <ZoomLevels zoom={view.zoom} />
      <header className="map-menu">
        <button type="button" className="globe-round" aria-label="Menü" aria-expanded={menu} onClick={() => setMenu(true)}>
          <MenuIcon />
        </button>
      </header>
    </div>
  );

  // Was unter der Navigationsleiste steht: das angetippte Feld, sonst das Log oder der gewählte Bereich.
  // Der Charakter-Editor ist eine Detailseite (2026-11-26): Er tritt an die Stelle dessen, was gerade offen ist.
  const editorPage = view.editor && <CharacterEditor key={view.editor.id ?? 'new'} editor={view.editor} skills={view.skills} items={view.items} />;
  // Eine Detailseite bringt Kopf und Aktionsleiste selbst mit: kein Kopf des Bereichs, keine Leiste des Logs.
  // Steht ein angetipptes Feld oder eine Welt vor einer offenen Detailseite (Missions-Editor, Markt,
  // Aufträge), zeigt die App das Feld mit seiner Aktionsleiste; nur der Charakter-Editor geht immer vor.
  const detail = view.editor !== undefined || (field === undefined && ((screen === 'missions' && view.missions.editor !== undefined && !view.missions.picking) || screen === 'trade'));
  const body = <div className="screen-host">{editorPage ?? (taskPage ? <TaskPage view={view} /> : undefined) ?? field ?? (screen === 'oracle' ? <OracleScreen view={view} dock={false} /> : area)}</div>;
  const areaTitle = screen === 'shop' ? 'Shop' : screen === 'about' ? 'Über die App' : (areaOf(screen)?.label ?? '');

  return (
    <div className={desktop ? 'app map-app desktop' : 'app map-app'}>
      {desktop ? (
        <>
          {/* Eine Spalte: oben die Navigationsleiste, darunter das Log oder an seiner Stelle der gewählte Bereich
              bzw. das angetippte Feld; ✕ oder ein zweiter Klick auf den Bereich führt zum Log zurück. */}
          <aside className="side-panel" aria-label="Seitenspalte">
            {banners}
            {nav}
            {!field && !detail && !taskPage && screen !== 'oracle' && (
              <div className="area-head">
                <h2 className="section-title">{areaTitle}</h2>
                <button type="button" className="icon-button" aria-label={`${areaTitle} schließen`} onClick={() => (screen === 'shop' ? game.closeShop() : game.showScreen('oracle'))}>
                  <CloseIcon />
                </button>
              </div>
            )}
            {body}
            {!detail && foot}
          </aside>
          {base}
        </>
      ) : (
        <>
          {base}
          <Tray
            stop={view.trayStop}
            expand={view.editor ? `editor-${view.editor.id ?? 'new'}` : detail && view.missions.editor ? `mission-${view.missions.editor.id ?? 'new'}` : undefined}
            raise={taskPage ? 'task-page' : landingPage !== undefined ? 'landing' : view.space?.flight && !view.space.flight.card ? `space-${view.space.world.id}` : view.globe?.picked?.cell ?? view.selected?.id ?? (view.world && (!view.globe || view.worldCard) ? view.world.id : undefined)}
            head={banners}
            body={body}
            foot={detail ? undefined : foot}
            bar={nav}
          />
        </>
      )}

      {menu && <Menu view={view} onClose={() => setMenu(false)} />}
      {view.generation && <GenerationSheet generation={view.generation} log={view.log} />}
      {view.picking && <SectorPicker view={view} title={view.picking.title} />}
      {/* Eine neue Welt aus der Heimatwelt- bzw. Welt-eines-Terms-Wahl: Der Subsektor steht schon in
          einem Blatt, darüber kommt ein eigenes, aus denselben Teilen wie sonst im Ziehblatt. */}
      {view.picking && view.world && !view.globe && (
        <div className="overlay">
          <section className="sheet generation" role="dialog" aria-modal="true" aria-label={worldDock.title}>
            {worldDock.field}
            {worldDock.foot}
          </section>
        </div>
      )}
      {view.journey && <JourneySheet journey={view.journey} check={arrivalCheck} />}
      {view.settlement && !view.journey && !view.landing && <SettlementDialog settlement={view.settlement} />}
      {view.systemJourney && <SystemJourneySheet journey={view.systemJourney} check={arrivalCheck} />}
      {view.card && !view.card.forNote && <CardSheet card={view.card} />}
      {view.encounterChoice && <EncounterChoiceDialog kind={view.encounterChoice} view={view} />}
      {view.encounterRoll && <EncounterRollDialog key={`${view.encounterRoll.kind}-${view.log.length}`} roll={view.encounterRoll} view={view} />}
      {view.ready && <PsiDialogs psi={view.psi} covered={view.result !== undefined} />}
      {view.result?.kind === 'damage' ? (
        <DiceRoll key={view.result.at} item={view.result} seed={view.result.of} onDone={closeResult} />
      ) : (
        view.result && <ResultDialog key={view.result.kind === 'psiRoll' ? `${view.result.at}:${view.result.step}` : view.result.at} result={view.result} />
      )}
      {checkDialog && <ShipCheckDialog key={`${checkDialog.kicker}-${checkDialog.phase}-${checkDialog.dice ? 'r' : 'n'}`} check={checkDialog} />}
      {view.spaceVolley && <SpaceVolley key={view.spaceVolley.key} volley={view.spaceVolley} onShot={setShot} onDone={() => game.closeVolley()} />}
      <LoadingOverlay />
      <NpcRunDisc run={view.npcRun} />
      {view.campaignSheet && <CampaignSheet key={view.campaign.id} sheet={view.campaignSheet} campaigns={view.campaigns} open={view.campaign} sync={view.sync} conflicts={view.conflicts} />}
      {view.liftoff && <LiftoffStage key={view.liftoff.id} liftoff={view.liftoff} />}
      {view.notice && <NoticeToast text={view.notice} />}
      {view.elsewhere && <ElsewhereDialog />}
    </div>
  );
}
