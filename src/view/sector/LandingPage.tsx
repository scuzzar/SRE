import { useState } from 'react';
import type { LandingPickedView, LandingPortView, LandingView } from '../../controller';
import { useGame } from '../game-context';

/**
 * Die Seite Landeplatz (2026-11-21, auf dem Globus seit 2026-12-06): Oben steht der Globus der Welt
 * wie immer, unten liegt diese Liste im Ziehblatt. Ein Klick auf eine Zeile landet sofort, ohne
 * Weiter-Knopf; was auf dem Globus angewählt ist, steht als erste Zeile mit fettem Rand ganz oben und
 * landet mit einem Klick ebenfalls. Der alte Dialog mit der Textliste entfällt damit.
 */
export function LandingPage({ landing }: { landing: LandingView }) {
  // Raumhäfen A–E und der Hochport oben, die Landeplätze F–H eingeklappt darunter (QoL 2026-11-29).
  const [more, setMore] = useState(false);
  const rank = (p: (typeof landing.ports)[number]) => (p.highport ? 1 : p.port <= 'E' ? 0 : 2);
  const sorted = [...landing.ports].sort((a, b) => rank(a) - rank(b) || a.port.localeCompare(b.port));
  const spaceports = sorted.filter((p) => p.highport || p.port <= 'E');
  const pads = sorted.filter((p) => !p.highport && p.port > 'E');
  // Ohne Raumhafen die ersten fünf Landeplätze, der Rest eingeklappt.
  const top = spaceports.length > 0 ? spaceports : pads.slice(0, 5);
  const picked = landing.picked;
  // Die gewählte Stadt steht oben angepinnt; eingeklappt zählt sie nicht mit.
  const hidden = sorted.filter((p) => !top.includes(p) && p.city !== picked?.city).length;
  const folded = hidden > 0;
  const shown = folded && !more ? top : sorted;
  const rest = picked === undefined ? shown : shown.filter((p) => p.city !== picked.city);
  return (
    <section className="field-card scroll landing-page" aria-label={`Landeplatz auf ${landing.name}`}>
      <div className="globe-sheet-head">
        <h3>Landeplatz</h3>
      </div>
      <p className="globe-sheet-sub">
        Auf {landing.name}: Wo landet die Gruppe? {landing.free ? 'Ein Tipp auf die Kugel wählt ein Feld.' : 'Ein fremdes Schiff landet an einem Hafen: ein Tipp auf sein Abzeichen wählt ihn.'}
      </p>
      <div className="landing-ports" role="group" aria-label="Landeplätze">
        {picked !== undefined && <LandingRow picked={picked} />}
        {rest.map((p) => (
          <LandingRow key={p.city} port={p} />
        ))}
        {folded && (
          <button type="button" className="link-button landing-more" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'Weniger zeigen ▴' : `Weitere Landeplätze (${hidden}) ▾`}
          </button>
        )}
      </div>
    </section>
  );
}

/** Eine Zeile der Liste: ein Klick auf sie landet sofort (2026-12-06). */
function LandingRow({ port, picked }: { port?: LandingPortView; picked?: LandingPickedView }) {
  const game = useGame();
  if (picked !== undefined) {
    return (
      <button type="button" className="ghost landing-port landing-picked" aria-label={`Landen: ${picked.name}, ${picked.kind}`} onClick={() => game.landHere()}>
        <span className="landing-port-name">{picked.name}</span>
        <span className="landing-port-kind">{picked.kind}</span>
      </button>
    );
  }
  const p = port!;
  return (
    <button type="button" className={p.highport || p.port <= 'E' ? 'ghost landing-port spaceport' : 'ghost landing-port'} aria-label={`${p.highport ? 'Andocken am' : 'Landen in'} ${p.name}`} onClick={() => game.landAtPort(p.city)}>
      <span className="landing-port-name">{p.name}</span>
      <span className="landing-port-kind">{p.kind}</span>
    </button>
  );
}
