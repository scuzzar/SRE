import { credits } from '../format';
import type { JourneyView, ShipCheckView } from '../../controller';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { CloseIcon } from '../icons';
import { JourneyBody } from '../oracle/LogList';
import { ShipCheckBody } from '../space/ShipCheckDialog';
import { JourneyTiles } from './JourneyTiles';

/** Cr mit Tausenderpunkt. */
function cr(value: number): string {
  return `Cr ${value.toLocaleString('de-DE')}`;
}

/**
 * Die Reise (SE S. 8–9): mit Passagen – je Reisendem High, Middle oder Low Passage, für die
 * Low-Passagiere ihr Tipp für die Lotterie – oder mit dem eigenen Schiff (2026-11-16d) über
 * einen Sprung, mit Treibstoffverbrauch und dem Wurf auf den Fehlsprung. Was es kostet, wie
 * viele NSC mitreisen und welcher DM beim Aufwachen gilt, sagt der Controller. Nach der Reise
 * zeigt der Dialog das Ergebnis; bei der Ankunft steht **die Begegnungsprüfung der Ankunft im
 * selben Dialog** (2026-12-05), erst der Wurf und dann, was bei der Ankunft wirkt.
 */
export function JourneySheet({ journey, check }: { journey: JourneyView; check?: ShipCheckView | undefined }) {
  const game = useGame();
  const result = journey.result;
  const ship = journey.ship;
  const arrived = result?.arrived === true;
  // Solange die Prüfung der Ankunft offen ist, gibt es weder ✕ noch „Weiter“ (Owner, 5. Dezember
  // 2026) — auch nicht, solange zur Sichtung geantwortet werden muss.
  const waiting = arrived && check !== undefined && check.phase !== 'rolled';
  return (
    <div className="modal">
      <section className="result journey-sheet" role="dialog" aria-modal="true" aria-labelledby="journey-title">
        <div className="sheet-head centered">
          <h2 id="journey-title" className="journey-title">
            {result ? (result.arrived ? 'Angekommen' : 'Unterwegs') : journey.mode === 'ship' ? 'Sprung' : 'Reise'}: {journey.fromName} → {journey.toName}
          </h2>
          {!waiting && (
            <button data-escape type="button" className="icon-button" aria-label="Schließen" onClick={() => game.closeJourney()}>
              <CloseIcon />
            </button>
          )}
        </div>
        {result ? (
          <>
            {arrived && check !== undefined ? (
              <>
                <JourneyBody item={result} part="facts" />
                <div className="journey-ship-check">
                  <span className="kicker">{check.kicker}</span>
                  <ShipCheckBody check={check} nextButton={false} />
                </div>
                {/* Erst nach der Entscheidung steht da, was bei der Ankunft wirkt (GUI-Handbuch, *Ankunftsdialog*). */}
                {!waiting && <h3 className="section-title">Was bei der Ankunft wirkt</h3>}
                {!waiting && <JourneyBody item={result} part="effects" />}
              </>
            ) : (
              <JourneyBody item={result} />
            )}
            {journey.income && !waiting && (
              <section className="trade-income" aria-label="Einnahmen am Ziel">
                <h3 className="section-title">Einnahmen am Ziel</h3>
                <ul className="trade-list">
                  {journey.income.lines.map((l, i) => (
                    <li key={i} className="trade-row">
                      <span className="trade-row-main">{l.text}</span>
                      <span className={`mono${l.amount < 0 ? ' negative' : ''}`}>{l.amount === 0 ? '–' : credits(l.amount)}</span>
                    </li>
                  ))}
                  <li className="trade-row trade-income-total">
                    <span className="trade-row-main">
                      <b>Zusammen</b>
                    </span>
                    <b className="mono">{credits(journey.income.total)}</b>
                  </li>
                </ul>
              </section>
            )}
            {/* Unterwegs gleich hier weiterreisen (QoL 2026-11-29); ✕ schließt, weiter geht es dann unter dem Log. */}
            {result.arrived ? (
              <button type="button" className="primary" disabled={waiting} onClick={() => game.closeJourney()}>
                Weiter
              </button>
            ) : (
              <button type="button" className="primary journey-on" onClick={() => game.travelOnFromDialog()}>
                Weiterreisen
                {result.left !== undefined && <small>noch {result.left === 1 ? '1 Tag' : `${result.left} Tage`}</small>}
              </button>
            )}
          </>
        ) : (
          <>
            <JourneyTiles
              label="Strecke"
              tiles={[
                { label: 'Sprung', text: `${journey.parsecs} Parsec`, sub: `${journey.days} Tage im Sprung` },
                { label: 'Ankunft', text: journey.arrival.split(', ')[0] ?? journey.arrival, sub: journey.arrival.split(', ')[1] },
              ]}
            />
            {ship !== undefined && (
              <div className="segmented" role="radiogroup" aria-label="Art zu reisen">
                <button type="button" role="radio" aria-checked={journey.mode === 'passage'} disabled={journey.passageBlocker !== undefined} title={journey.passageBlocker ?? 'Mit gebuchten Passagen (SE S. 8)'} onClick={() => game.chooseJourneyMode('passage')}>
                  Passage
                </button>
                <button type="button" role="radio" aria-checked={journey.mode === 'ship'} disabled={ship.blocker !== undefined} title={ship.blocker ?? `Mit ${ship.name}: Sprung ${ship.jump}, ohne Passagen`} onClick={() => game.chooseJourneyMode('ship')}>
                  Eigenes Schiff
                </button>
              </div>
            )}
            {/* Warum eine Art nicht geht, steht als Zeile da, nicht nur im Titel: den sieht man auf dem Handy nicht (QoL 2026-11-29). */}
            {ship !== undefined && journey.mode !== 'passage' && journey.passageBlocker !== undefined && <p className="combat-hint">Passage: {journey.passageBlocker}</p>}
            {ship !== undefined && journey.mode !== 'ship' && ship.blocker !== undefined && <p className="combat-hint">Eigenes Schiff: {ship.blocker}</p>}
            {journey.mode === 'ship' && ship !== undefined ? (
              <>
                <JourneyTiles
                  label="Schiff"
                  tiles={[
                    { label: 'Schiff', text: ship.name, sub: `${ship.design} · Sprung ${ship.jump}` },
                    { label: 'Treibstoff', text: `${ship.fuel} → ${ship.after} t`, sub: `${ship.perJump} t je Sprung`, negative: ship.after < 0 },
                    {
                      label: 'Kabinen',
                      text: `${ship.travellers} Reisende`,
                      sub: `${ship.staterooms} Kabinen${ship.travellers > ship.staterooms && ship.travellers <= ship.staterooms * 2 ? ' · Doppelbelegung' : ''}`,
                    },
                    { label: 'Lebenserhaltung', text: cr(ship.lifeSupport), sub: `Kasse ${cr(journey.funds)}` },
                  ]}
                />
                <p className="journey-facts">Es reisen alle mit; niemand braucht eine Passage.</p>
                <p className="journey-formula">Fehlsprung bei 13+ auf 2W6 (SR 28; ohne DMs nie) – der Wurf steht an der Reise im Log, was daraus folgt, entscheidest du.</p>
              </>
            ) : (
              <>
                <ul className="journey-travellers">
                  {journey.travellers.map((t) => (
                    <li key={t.id}>
                      <span className="journey-name">{t.name}</span>
                      <select aria-label={`Passage für ${t.name}`} value={t.passage} onChange={(e) => game.choosePassage(t.id, e.target.value as typeof t.passage)}>
                        {journey.passages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.tickets > 0 ? `${p.tickets} im Gepäck` : cr(p.price)})
                          </option>
                        ))}
                      </select>
                      {t.guess !== undefined && (
                        <label className="journey-guess">
                          <span>
                            Tipp: wie viele wachen auf? {t.dm ? `(DM ${t.dm > 0 ? '+' : '−'}${Math.abs(t.dm)} beim Aufwachen)` : ''}
                          </span>
                          <select aria-label={`Tipp von ${t.name}`} value={t.guess} onChange={(e) => game.guessSurvivors(t.id, Number(e.target.value))}>
                            {Array.from({ length: journey.lowTotal + 1 }, (_, n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
                {journey.lowTotal > 0 && (
                  <p className="journey-facts">
                    Low Passage: aufwachen mit 5+ auf 2W6, sonst tot. Mit euch reisen {journey.npcs} NSC im Kälteschlaf; die Low Lottery hat {cr(journey.pot)} im Topf.
                  </p>
                )}
                <JourneyTiles
                  label="Kosten"
                  tiles={[
                    { label: 'Kosten', text: journey.cost === 0 ? 'keine' : cr(journey.cost), sub: journey.cost === 0 ? 'alles aus dem Gepäck' : undefined },
                    { label: 'Kasse', text: cr(journey.funds), negative: journey.cost > journey.funds },
                  ]}
                />
              </>
            )}
            {journey.error && (
              <p className="error" role="alert">
                {journey.error}
              </p>
            )}
            <button
              type="button"
              className="primary"
              onClick={() => {
                haptic('shake');
                game.travel();
              }}
            >
              {journey.mode === 'ship' ? 'Springen' : 'Reisen'}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
