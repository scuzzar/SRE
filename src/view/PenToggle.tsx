import { haptic } from './haptics';
import { PencilIcon } from './icons';
import { penMode, setPenMode } from './pen-mode';

/**
 * Der Stift-Schalter (2026-12-04): rechts im Kopf von Notiz und Deutung. Gedrückt gilt der
 * Stift-Betrieb, sonst der Tippweg – dauerhaft auf diesem Gerät, gleich ob ein Stift erkannt ist.
 * `onToggle` bekommt den neuen Stand, bevor die Seite neu zeichnet.
 */
export function PenToggle({ onToggle }: { onToggle?: (on: boolean) => void }) {
  const on = penMode();
  return (
    <button
      type="button"
      className="ghost pen-toggle"
      aria-pressed={on}
      aria-label="Stift-Betrieb"
      title={on ? 'Stift-Betrieb an – antippen zum Tippen' : 'Tippen – antippen für den Stift-Betrieb'}
      onClick={() => {
        haptic('pick');
        onToggle?.(!on);
        setPenMode(!on);
      }}
    >
      <PencilIcon />
      Stift
    </button>
  );
}
