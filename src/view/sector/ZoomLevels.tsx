import type { ZoomView } from '../../controller';
import { useGame } from '../game-context';
import { GlobeIcon, SectorIcon, SystemIcon } from '../icons';
import { withLoading } from '../loading';

/**
 * Die Knöpfe der Zoomstufen (GUI-Handbuch *Zoomstufen und Systemkarte*, 2026-12-07): Sektor, System,
 * Globus untereinander rechts auf der Grundkarte, an der Stelle von + und −. Der Knopf der offenen
 * Stufe ist gold umrandet; was gerade nicht geht, ist ausgegraut, der Grund steht im Tooltip, und ein Tipp
 * sagt ihn oben als Meldung (auf dem Handy gibt es keinen Tooltip). Nur
 * diese Knöpfe wechseln die Stufe; Gesten zoomen innerhalb einer Stufe.
 */
export function ZoomLevels({ zoom }: { zoom: ZoomView }) {
  const game = useGame();
  const levels = [
    { id: 'sector', label: 'Sektor', Icon: SectorIcon, blocker: zoom.sector, run: () => game.showSector() },
    { id: 'system', label: 'System', Icon: SystemIcon, blocker: zoom.system, run: () => game.showSystem() },
    { id: 'globe', label: 'Globus', Icon: GlobeIcon, blocker: zoom.globe, run: () => withLoading('Welt wird aufgebaut …', () => game.showGlobe()) },
  ] as const;
  return (
    <div className="zoom-levels" role="group" aria-label="Zoomstufen">
      {levels.map(({ id, label, Icon, blocker, run }) => {
        const on = zoom.level === id;
        return (
          <button
            key={id}
            type="button"
            className={on ? 'globe-round zoom-level on' : 'globe-round zoom-level'}
            aria-label={label}
            aria-pressed={on}
            title={blocker ?? label}
            // Gesperrt, aber antippbar: Der Tipp sagt oben, warum (GUI-Handbuch, Grundsatz 4 „Nichts passiert still“).
            aria-disabled={!on && blocker !== undefined}
            onClick={() => {
              if (!on || id === 'system' || blocker !== undefined) run();
            }}
          >
            <Icon />
          </button>
        );
      })}
    </div>
  );
}
