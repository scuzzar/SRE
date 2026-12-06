import type { CSSProperties } from 'react';
import type { ShipCheckView, SystemJourneyView } from '../../controller';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { CloseIcon } from '../icons';
import { ShipCheckBody } from '../space/ShipCheckDialog';
import { JourneyTiles } from './JourneyTiles';

/** Cr mit Tausenderpunkt. */
function cr(value: number): string {
  return `Cr ${value.toLocaleString('de-DE')}`;
}

/**
 * Die Reise im System (2026-11-20d), wie der Sprung als Dialog: mit Ticket (Cr 25 je Stunde und
 * Reisendem, 1 G) oder mit dem eigenen Schiff. Entfernung, Flugzeit nach T = 2·√(D/A), Tage und
 * Preis rechnet der Controller; nach der Reise zeigt der Dialog das Ergebnis, bei der Ankunft mit
 * der Begegnungsprüfung der Ankunft im selben Dialog (2026-12-05).
 */
export function SystemJourneySheet({ journey, check }: { journey: SystemJourneyView; check?: ShipCheckView | undefined }) {
  const game = useGame();
  const result = journey.result;
  const chosen = journey.options.find((o) => o.mode === journey.mode && o.craft === journey.craft);
  const arrived = result?.arrived === true;
  // Solange die Prüfung der Ankunft offen ist, gibt es weder ✕ noch „Weiter“ (Owner, 5. Dezember
  // 2026) — auch nicht, solange zur Sichtung geantwortet werden muss.
  const waiting = arrived && check !== undefined && check.phase !== 'rolled';
  return (
    <div className="modal">
      <section className="result journey-sheet" role="dialog" aria-modal="true" aria-labelledby="system-journey-title">
        <div className="sheet-head centered">
          <h2 id="system-journey-title" className="journey-title">
            {result ? (result.arrived ? 'Angekommen' : 'Unterwegs') : 'Reise im System'}: {journey.fromName} → {journey.toName}
          </h2>
          {!waiting && (
            <button data-escape type="button" className="icon-button" aria-label="Schließen" onClick={() => game.closeSystemJourney()}>
              <CloseIcon />
            </button>
          )}
        </div>
        {result ? (
          <>
            <span className="verdict small">
              {result.from} → {result.to}
            </span>
            <p className="journey-facts">
              {result.fromDate} → {result.toDate} · {result.flight} · {result.how}
            </p>
            {/* Unter den Eckdaten die Prüfung der Ankunft (GUI-Handbuch, *Ankunftsdialog*); was bei einer
                Ankunft im System wirkt, steht nicht im Dialog, deshalb folgt hier nichts mehr. */}
            {arrived && check !== undefined && (
              <div className="journey-ship-check">
                <span className="kicker">{check.kicker}</span>
                <ShipCheckBody check={check} nextButton={false} />
              </div>
            )}
            {result.arrived ? (
              <button type="button" className="primary" disabled={waiting} onClick={() => game.closeSystemJourney()}>
                Weiter
              </button>
            ) : (
              <>
                <p className="journey-formula">Oder ✕: Dann geht es mit „Weiterreisen“ unter dem Log oder im Bereich Begegnung weiter.</p>
                {/* Gleich hier weiterreisen (QoL 2026-11-29): Bei einer kurzen Reise ist man mit einem Tipp da. */}
                <button type="button" className="primary journey-on" onClick={() => game.travelOnFromDialog()}>
                  Weiterreisen
                  {result.left !== undefined && <small>noch {result.left === 1 ? '1 Tag' : `${result.left} Tage`}</small>}
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <div className="segmented" style={{ '--seg-cols': journey.options.length } as CSSProperties} role="radiogroup" aria-label="Art zu reisen">
              {journey.options.map((o) => (
                <button key={`${o.mode}-${o.craft ?? ''}`} type="button" role="radio" aria-checked={o === chosen} disabled={o.blocker !== undefined} title={o.blocker} onClick={() => game.chooseSystemJourneyMode(o.mode, o.craft)}>
                  {o.button}
                </button>
              ))}
            </div>
            {/* Warum eine Art nicht geht, steht als Zeile da, nicht nur im Titel (QoL 2026-11-29); die gewählte steht weiter unten. */}
            {journey.options
              .filter((o) => o !== chosen && o.blocker !== undefined)
              .map((o) => (
                <p key={`why-${o.mode}-${o.craft ?? ''}`} className="combat-hint">
                  {o.button}: {o.blocker}
                </p>
              ))}
            {chosen && (
              <JourneyTiles
                label="Flug"
                tiles={[
                  { label: 'Flug', text: `${chosen.hours} h`, sub: `${chosen.mode === 'ticket' ? 'Fremdes Schiff' : chosen.label} · ${chosen.g} G` },
                  { label: 'Ankunft', text: chosen.arrival.split(', ')[0] ?? chosen.arrival, sub: `${chosen.arrival.split(', ')[1] ?? ''} · ${chosen.days} ${chosen.days === 1 ? 'Tag' : 'Tage'}` },
                  { label: 'Strecke', text: journey.distance, sub: `${journey.travellers.length} ${journey.travellers.length === 1 ? 'Reisender' : 'Reisende'}` },
                  { label: 'Kosten', text: chosen.cost === 0 ? 'keine' : cr(chosen.cost), sub: chosen.cost === 0 ? `Kasse ${cr(journey.funds)}` : 'Cr 25 je Stunde und Reisendem', negative: chosen.cost > journey.funds },
                ]}
              />
            )}
            {chosen?.blocker && <p className="combat-hint">{chosen.blocker}</p>}
            <p className="journey-facts">Es reisen {journey.travellers.join(', ')}.</p>
            <p className="journey-formula">Beschleunigen bis zur Mitte, dann abbremsen: T = 2·√(D/A).{chosen && chosen.cost > 0 ? ` Kasse ${cr(journey.funds)}.` : ''}</p>
            {journey.error && (
              <p className="error" role="alert">
                {journey.error}
              </p>
            )}
            <button
              type="button"
              className="primary"
              disabled={chosen?.blocker !== undefined}
              onClick={() => {
                haptic('shake');
                game.travelInSystem();
              }}
            >
              Reisen
            </button>
          </>
        )}
      </section>
    </div>
  );
}
