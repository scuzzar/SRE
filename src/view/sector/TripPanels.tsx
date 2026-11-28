import { useState } from 'react';
import type { TripPlanView, TripRoll, TripView } from '../../controller';
import { DiceView, THROW_MS, useTimeline } from '../Dice';
import { useGame } from '../game-context';
import { HoldButton } from '../HoldButton';

const hoursText = (h: number) => `${String(h).replace('.', ',')} h`;
const cr = (n: number) => `Cr${n.toLocaleString('de-DE')}`;
const daysText = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

/** Die Abschnitte einer Fahrt, je eine Zeile. */
function Legs({ trip }: { trip: TripView }) {
  return (
    <ol className="trip-legs">
      {trip.legs.map((leg, i) => (
        <li key={i} className={leg.done ? 'done' : undefined}>
          <strong>
            {leg.vehicle}
            {leg.rented ? ' (gemietet)' : ''}
          </strong>{' '}
          {leg.flight ? 'fliegt' : 'fährt'} von {leg.from} nach {leg.to} · {hoursText(leg.hours)}
          {leg.rentPerDay > 0 ? ` · ${cr(leg.rentPerDay)} je Tag` : ''}
          {leg.fare > 0 ? ` · Fahrpreis ${cr(leg.fare)}` : ''}
        </li>
      ))}
    </ol>
  );
}

/** Ein Symbol je Fahrzeug, wie die Verkehrsmittel einer Karten-App. */
const VEHICLE_ICONS: Readonly<Record<string, string>> = {
  walk: '🚶',
  'ground-car': '🚗',
  'wheeled-atv': '🚙',
  'tracked-atv': '🚜',
  'motor-boat': '🚤',
  submersible: '🛥️',
  hovercraft: '🛶',
  'primitive-biplane': '🛩️',
  'fixed-wing-aircraft': '✈️',
  helicopter: '🚁',
  'air-raft': '🛸',
  gcarrier: '🛸',
  speeder: '🛸',
  'grav-belt': '🛸',
  airline: '✈️',
};

/** Die Dauer groß: unter einem Reisetag in Stunden, sonst in Tagen. */
function duration(trip: TripView): { readonly big: string; readonly small: string } {
  return trip.days <= 1 ? { big: hoursText(trip.totalHours), small: '1 Reisetag' } : { big: daysText(trip.days), small: `${hoursText(trip.totalHours)} Fahrt` };
}

/** Die Planung im angetippten Feld: die Varianten wie bei einer Karten-App, die gewählte mit ihren Abschnitten. „Losfahren“ und „Abbrechen“ stehen unten in der Aktionsleiste des Felds (`FieldDock`). */
export function TripPlanCard({ plan }: { plan: TripPlanView }) {
  const game = useGame();
  const chosen = plan.options[plan.chosen];
  return (
    <div className="trip-plan" role="region" aria-label="Route">
      <h4>Route nach {plan.target}</h4>
      {plan.options.length > 0 && (
        <ul className="trip-options" role="listbox" aria-label="Varianten der Route">
          {plan.options.map((option, i) => {
            const time = duration(option.trip);
            return (
              <li key={i}>
                <button
                  type="button"
                  role="option"
                  aria-selected={i === plan.chosen}
                  className={i === plan.chosen ? 'trip-option on' : 'trip-option'}
                  onClick={() => game.chooseTripOption(i)}
                >
                  <span className="trip-option-icon" aria-hidden>
                    {VEHICLE_ICONS[option.vehicle] ?? '➜'}
                  </span>
                  <span className="trip-option-main">
                    <span className="trip-option-title">{option.title}</span>
                    {option.chain.length > 1 && (
                      <span className="trip-option-chain">
                        {option.chain.map((c, k) => (
                          <span key={k}>
                            {k > 0 && ' › '}
                            <span aria-hidden>{VEHICLE_ICONS[c.vehicle] ?? ''}</span> {c.name}
                          </span>
                        ))}
                      </span>
                    )}
                    {option.trip.leaves.map((l) => (
                      <span key={l} className="trip-option-leaves">
                        ⚠ {l}
                      </span>
                    ))}
                    {option.tags.length > 0 && (
                      <span className="trip-option-tags">
                        {option.tags.map((t) => (
                          <span key={t} className="trip-tag">
                            {t}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="trip-option-side">
                    <strong className="trip-option-time">{time.big}</strong>
                    <small>{time.small}</small>
                    <small className="trip-option-cost">{option.trip.cost > 0 ? cr(option.trip.cost) : 'kostenlos'}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {chosen && (
        <>
          <Legs trip={chosen.trip} />
          {chosen.short !== undefined && <p className="combat-hint">In der Kasse sind nur {cr(chosen.short)}; unterwegs geht es nur weiter, solange das Geld für den Tag reicht.</p>}
        </>
      )}
      {plan.error && (
        <p className="error" role="alert">
          {plan.error}
        </p>
      )}
    </div>
  );
}

/**
 * Die laufende Fahrt im Bereich Begegnung: wohin, wie lange noch, die Abschnitte und abbrechen.
 * Weiterfahren steht unten in der Aktionsleiste `EncounterDock`, die einzige Stelle dafür.
 */
export function TripBar({ trip, note }: { trip: TripView; note: string | undefined }) {
  const game = useGame();
  return (
    <section className="trip-bar" aria-label="Fahrt">
      <p className="trip-head">
        Unterwegs nach <strong>{trip.to}</strong> · noch {daysText(trip.daysLeft)} · bei {trip.at}
      </p>
      {trip.leaves.map((l) => (
        <p key={l} className="trip-option-leaves">
          ⚠ {l}
        </p>
      ))}
      <details>
        <summary>Abschnitte</summary>
        <Legs trip={trip} />
      </details>
      <div className="globe-actions">
        <button type="button" className="ghost compact" onClick={() => game.cancelTrip()}>
          Fahrt abbrechen
        </button>
      </div>
      {note && (
        <p className="error" role="alert">
          {note}
        </p>
      )}
    </section>
  );
}

/**
 * Der Begegnungstest eines Reisetags am Boden (5+ auf 1W6): der Würfel rollt, dann steht da, ob es
 * zur Begegnung kommt; in der Wildnis sind es Tiere. Ein Tippen überspringt die Animation.
 */
/** Auf dem Globus: Eine Fahrt läuft. Ein Tippen öffnet den Bereich Begegnung, dort geht es weiter. */
export function TripHint({ trip }: { trip: TripView }) {
  const game = useGame();
  return (
    <button type="button" className="trip-hint" onClick={() => game.showScreen('encounter')}>
      Fahrt nach <strong>{trip.to}</strong> · Tag {trip.days - trip.daysLeft + 1}/{trip.days} ›
    </button>
  );
}

/** Was das lange Drücken auf „Abbrechen“ im Würfeldialog des Reisetags tut (2026-11-29). */
const SKIP_HINT = 'Lange drücken: ohne Begegnung weiterfahren';

export function TripRollDialog({ roll }: { roll: TripRoll }) {
  const game = useGame();
  // Ein kurzes Tippen auf „Abbrechen“ hebt nur den Hinweis hervor, dass man lange drücken muss.
  const [nudged, setNudged] = useState(false);
  const [phase, skip] = useTimeline([200, THROW_MS, 250]);
  const landed = phase >= 2;
  const total = roll.dice.reduce((s, d) => s + d, 0);
  return (
    <div className="modal">
      <section className="result trip-roll" role="dialog" aria-modal="true" aria-labelledby="trip-roll-title" onClick={() => phase < 3 && skip(3)}>
        <span className="kicker">Reisetag · Begegnung am Boden</span>
        <h2 id="trip-roll-title" className="shop-buy-title">
          {roll.kind === 'animal' ? 'Tiere (Wildnis)' : 'Zufallsbegegnung'}
        </h2>
        {phase >= 1 ? <DiceView dice={roll.dice} seed={total * 11 + roll.target} landed={landed} /> : <div className="dice-stage large" aria-hidden="true" />}
        <p className={landed ? 'surprise-verdict shown' : 'surprise-verdict'} aria-live="polite">
          {landed ? `${total} (${roll.target}+ nötig) · ${roll.text}` : ''}
        </p>
        {/* Esc schließt erst, wenn der Wurf steht; vorher springt es wie ein Tippen zum Ergebnis. */}
        {roll.encounter && landed ? (
          <>
            {/* Abbrechen wie bei der Prüfung bei Abreise und Ankunft: nur lang gedrückt (2026-11-29). */}
            <div className="encounter-choice-actions">
              <HoldButton className="ghost" onPress={() => setNudged(true)} onHold={() => game.skipTripEncounter()} label="Abbrechen" hint={SKIP_HINT} title={SKIP_HINT}>
                Abbrechen
              </HoldButton>
              <button type="button" className="primary" data-escape onClick={() => game.closeTripRoll()}>
                Zur Begegnung
              </button>
            </div>
            <p className={nudged ? 'small-label ship-check-nudge' : 'small-label'} role={nudged ? 'status' : undefined}>
              {SKIP_HINT}
            </p>
          </>
        ) : (
          <button type="button" className="primary" data-escape={landed || undefined} onClick={() => game.closeTripRoll()}>
            {roll.encounter ? 'Zur Begegnung' : 'Weiter'}
          </button>
        )}
      </section>
    </div>
  );
}
