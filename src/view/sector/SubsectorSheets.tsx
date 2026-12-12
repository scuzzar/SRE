import { useEffect, useRef, useState } from 'react';
import type { Density } from '../../model';
import type { SectorInfoView, SubsectorView } from '../../controller';
import { useGame } from '../game-context';
import { haptic } from '../haptics';

/**
 * Namen und Dichte (2026-12-12, siehe modell/sektor.md, *Namen und Dichte*): der Kurzdialog zu einem
 * Subsektor mit Name, Dichte und „Subsektor würfeln“, geöffnet mit einem Tipp auf den weit
 * herausgezoomten Subsektor, und von dort der zum Namen des Sektors. Was getippt und gewählt ist, bleibt Darstellung, bis
 * „Übernehmen“ es dem Controller gibt.
 */

/** Kurzdialog: den Sektor umbenennen; leer nimmt den Namen weg. */
export function SectorNameSheet({ info, onClose }: { info: SectorInfoView; onClose: () => void }) {
  const game = useGame();
  const [name, setName] = useState(info.name ?? '');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  const save = () => {
    haptic('pick');
    game.renameSector(name);
    onClose();
  };
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sheet note-sheet" role="dialog" aria-modal="true" aria-labelledby="sector-name-title">
        <div className="sheet-head centered">
          <h2 id="sector-name-title">Name des Sektors</h2>
        </div>
        <div className="sheet-body">
          <label className="field">
            <span>Name</span>
            <input ref={field} value={name} maxLength={60} placeholder="ohne Namen" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
          </label>
        </div>
        <div className="sheet-foot">
          <button type="button" className="ghost" data-escape onClick={onClose}>
            Abbrechen
          </button>
          <span className="grow" />
          <button type="button" className="primary" onClick={save}>
            Übernehmen
          </button>
        </div>
      </section>
    </div>
  );
}

/**
 * Kurzdialog zu einem Subsektor: Name und Dichte ändern, oder alle offenen Felder auf einmal würfeln.
 * Würfeln fragt in einem eigenen Kurzdialog nach, weil es sich nicht zurücknehmen lässt; es übernimmt
 * vorher Name und Dichte, wie sie im Dialog stehen.
 */
export function SubsectorSheet({ info, subsector, onClose, onSector }: { info: SectorInfoView; subsector: SubsectorView; onClose: () => void; /** Öffnet den Kurzdialog zum Namen des Sektors. */ onSector: () => void }) {
  const game = useGame();
  const [name, setName] = useState(subsector.name ?? '');
  const [density, setDensity] = useState<Density>(subsector.density);
  const [confirm, setConfirm] = useState(false);
  const chosen = info.densities.find((d) => d.id === density);
  const save = () => {
    haptic('pick');
    game.changeSubsector(subsector.letter, { name, density });
    onClose();
  };
  if (confirm) {
    return (
      <div className="overlay" onClick={(e) => e.target === e.currentTarget && setConfirm(false)}>
        <section className="sheet note-sheet" role="dialog" aria-modal="true" aria-labelledby="subsector-roll-title">
          <div className="sheet-head centered">
            <h2 id="subsector-roll-title">Subsektor {subsector.letter} würfeln?</h2>
          </div>
          <div className="sheet-body">
            <p className="muted psi-note">
              {subsector.open} {subsector.open === 1 ? 'offenes Feld bekommt' : 'offene Felder bekommen'} ihr Vorkommen ({chosen?.label}, Welt bei {chosen?.target}+). Jede Welt wird bis zum Namen gewürfelt, der Name kommt von der Namenskarte. Fertige Felder bleiben, wie sie sind.
            </p>
          </div>
          <div className="sheet-foot">
            <button type="button" className="ghost" data-escape onClick={() => setConfirm(false)}>
              Abbrechen
            </button>
            <span className="grow" />
            <button
              type="button"
              className="primary"
              onClick={() => {
                haptic('shake');
                // Was im Dialog steht, gilt: erst Name und Dichte, dann die Felder.
                game.changeSubsector(subsector.letter, { name, density });
                game.rollSubsector(subsector.letter);
                onClose();
              }}
            >
              Würfeln
            </button>
          </div>
        </section>
      </div>
    );
  }
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sheet note-sheet" role="dialog" aria-modal="true" aria-labelledby="subsector-title">
        <div className="sheet-head centered">
          <h2 id="subsector-title">Subsektor {subsector.letter}</h2>
        </div>
        <div className="sheet-body">
          <p className="subsector-facts">
            <span className="small-label">
              {subsector.worlds} {subsector.worlds === 1 ? 'Welt' : 'Welten'} · {subsector.open} offen
            </span>
            <button type="button" className="ghost compact" onClick={onSector}>
              Sektor {info.name ?? 'ohne Namen'} ✎
            </button>
          </p>
          <label className="field">
            <span>Name</span>
            <input value={name} maxLength={60} placeholder="ohne Namen" onChange={(e) => setName(e.target.value)} />
          </label>
          <p className="small-label subsector-heading">Dichte · gilt für Felder, die noch gewürfelt werden</p>
          <div className="psi-choices" role="radiogroup" aria-label="Dichte">
            {info.densities.map((d) => (
              <button key={d.id} type="button" role="radio" aria-checked={d.id === density} className={d.id === density ? 'psi-choice chosen' : 'psi-choice'} onClick={() => setDensity(d.id)}>
                <span>{d.label}</span>
                <span className="muted">Welt bei {d.target}+</span>
              </button>
            ))}
          </div>
          <button type="button" className="ghost subsector-roll" disabled={subsector.open === 0} onClick={() => setConfirm(true)}>
            {subsector.open === 0 ? 'Alle Felder sind gewürfelt' : `Subsektor würfeln · ${subsector.open} ${subsector.open === 1 ? 'Feld' : 'Felder'}`}
          </button>
        </div>
        <div className="sheet-foot">
          <button type="button" className="ghost" data-escape onClick={onClose}>
            Abbrechen
          </button>
          <span className="grow" />
          <button type="button" className="primary" onClick={save}>
            Übernehmen
          </button>
        </div>
      </section>
    </div>
  );
}
