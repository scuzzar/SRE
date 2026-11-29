import { useState } from 'react';
import type { GlobeView, LandingView } from '../../controller';
import { useGame } from '../game-context';
import { PinIcon } from '../icons';

/**
 * Der Dialog Landeplatz (2026-11-21): Kommt die Gruppe auf eine Welt mit Globus, wählt sie zuerst ein
 * Feld, eine Stadt mit Hafen oder, mit eigenem Schiff, „Anderer Ort“ auf dem Globus. Ohne Schließen:
 * Vorher geht nichts anderes.
 */
export function LandingSheet({ landing }: { landing: LandingView }) {
  const game = useGame();
  // Die besten Häfen oben (QoL 2026-11-29): Raumhäfen A–E am Boden, dann der Highport; die Landeplätze F–H
  // stehen eingeklappt darunter. Ob sie aufgeklappt sind, ist reine Darstellung.
  const [more, setMore] = useState(false);
  const rank = (p: (typeof landing.ports)[number]) => (p.highport ? 1 : p.port <= 'E' ? 0 : 2);
  const sorted = [...landing.ports].sort((a, b) => rank(a) - rank(b) || a.port.localeCompare(b.port));
  const spaceports = sorted.filter((p) => p.highport || p.port <= 'E');
  const pads = sorted.filter((p) => !p.highport && p.port > 'E');
  // Ohne Raumhafen die ersten fünf Landeplätze, der Rest eingeklappt.
  const top = spaceports.length > 0 ? spaceports : pads.slice(0, 5);
  const folded = sorted.length > top.length;
  const shown = folded && !more ? top : sorted;
  return (
    <div className="modal">
      <section className="result journey-sheet" role="dialog" aria-modal="true" aria-labelledby="landing-title">
        <h2 id="landing-title" className="journey-title">
          Landeplatz auf {landing.name}
        </h2>
        <p className="journey-facts">Wo landet die Gruppe? {landing.free ? 'An einem Hafen oder, mit dem eigenen Schiff, an einem beliebigen Ort.' : 'Ein fremdes Schiff landet an einem Hafen.'}</p>
        <div className="landing-ports" role="group" aria-label="Häfen">
          {shown.map((p) => (
            <button key={p.city} type="button" className={p.highport || p.port <= 'E' ? 'ghost landing-port spaceport' : 'ghost landing-port'} aria-label={`${p.highport ? 'Andocken am' : 'Landen in'} ${p.name}`} onClick={() => game.landAtPort(p.city)}>
              <span className="landing-port-name">{p.name}</span>
              <span className="landing-port-kind">{p.highport ? `Andocken · Raumhafen ${p.port}` : p.port <= 'E' ? `Raumhafen ${p.port}` : `Landeplatz ${p.port}`}</span>
            </button>
          ))}
          {folded && (
            <button type="button" className="link-button landing-more" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? 'Weniger zeigen ▴' : `Weitere Landeplätze (${sorted.length - top.length}) ▾`}
            </button>
          )}
        </div>
        {landing.free && (
          <button type="button" className="primary" onClick={() => game.startFreeLanding()}>
            <PinIcon />
            Anderer Ort …
          </button>
        )}
      </section>
    </div>
  );
}

/** Die Aktionsleiste unten, solange der Landeplatz auf dem Globus angetippt wird. */
export function LandingDock({ globe }: { globe: GlobeView }) {
  const game = useGame();
  const picked = globe.picked;
  return (
    <section className="dock" aria-label="Landeplatz">
      <p className="npc-placing">
        <PinIcon /> {picked ? `Landen ${picked.cities[0] ? `in ${picked.cities[0].name}` : `auf ${picked.landform}`}?` : 'Landeplatz: ein Feld auf dem Globus antippen.'}
      </p>
      <div className="actions oracle-actions field-actions trip-plan-actions">
        <button type="button" className="action note" onClick={() => game.cancelFreeLanding()}>
          Zurück
        </button>
        <button type="button" className="action draw" disabled={!picked} onClick={() => game.landHere()}>
          Hier landen
        </button>
      </div>
    </section>
  );
}
