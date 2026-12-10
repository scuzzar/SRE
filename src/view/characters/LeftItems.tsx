import { useState, type CSSProperties } from 'react';
import type { StashLeftGroup, StashView } from '../../controller';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { HoldButton } from '../HoldButton';

/** Ein Ziel zum Zurücklassen: hier am Aufenthaltsort oder ein eigenes Schiff. */
export type LeaveTarget = 'here' | { readonly ship: string };

/** Die Ziele, die gerade gehen, mit ihrem Namen für Ablage und Umschalter. */
export function leaveTargets(stash: StashView): readonly { readonly id: string; readonly target: LeaveTarget; readonly label: string; readonly hint: string; readonly over: boolean }[] {
  const here = stash.here.blocker === undefined ? [{ id: 'leave:here', target: 'here' as const, label: 'Hier lassen', hint: stash.here.label ?? 'hier', over: false }] : [];
  const ships = stash.ships.map((s) => ({ id: `leave:ship:${s.id}`, target: { ship: s.id }, label: 'Ins Schiff', hint: `${s.name} ${tons(s.used)}/${tons(s.space)} t`, over: s.used > s.space }));
  return [...here, ...ships];
}

function tons(value: number): string {
  return value.toLocaleString('de-DE', { maximumFractionDigits: 1 });
}

/** Die Anzahl mit Minus und Plus, von 1 bis `max`. */
function CountStepper({ value, max, unit, onChange }: { value: number; max: number; unit: string; onChange: (n: number) => void }) {
  if (max <= 1) return null;
  return (
    <div className="left-count" role="group" aria-label="Anzahl">
      <button type="button" className="ghost" aria-label="Eins weniger" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        −
      </button>
      <input type="number" inputMode="numeric" min={1} max={max} value={value} aria-label="Anzahl" onChange={(e) => onChange(Math.min(max, Math.max(1, Math.round(Number(e.target.value) || 1))))} />
      <span className="muted">
        von {max} {unit}
      </span>
      <button type="button" className="ghost" aria-label="Eins mehr" disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

/**
 * Kurzdialog *Zurücklassen* (2026-12-10, GUI-Handbuch *Gepäck: Zurücklassen und Abholen*): die Anzahl,
 * dann das Ziel als Umschalter (hier oder ein eigenes Schiff), unten „Abbrechen“ und „Zurücklassen“.
 * Ein Ziel, das nicht geht, steht mit seinem Grund darunter. Die Wahl ist reine Darstellung.
 */
export function LeaveSheet({ stash, item, onClose }: { stash: StashView; item: StashView['items'][number]; onClose: () => void }) {
  const game = useGame();
  const targets = leaveTargets(stash);
  const [count, setCount] = useState(item.count);
  const [pick, setPick] = useState(0);
  const unit = item.kind === 'game' ? 'kg' : 'Stück';
  const reasons = [stash.here.blocker && `Hier: ${stash.here.blocker}`, stash.ships.length === 0 && 'Ins Schiff: Die Gruppe ist bei keinem eigenen Schiff.'].filter((t): t is string => typeof t === 'string');
  const blocker = item.leaveBlocker ?? (targets.length === 0 ? 'Hier geht beides nicht.' : undefined);
  const leave = () => {
    const target = targets[pick];
    if (!target) return;
    haptic('pick');
    game.leave(item.key, count, target.target);
    onClose();
  };
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sheet note-sheet left-sheet" role="dialog" aria-modal="true" aria-labelledby="leave-title">
        <div className="sheet-head centered">
          <h2 id="leave-title">Zurücklassen</h2>
        </div>
        <p className="target-line">
          <span className="target-text">{item.label}</span>
        </p>
        <CountStepper value={count} max={item.count} unit={unit} onChange={setCount} />
        {targets.length > 0 && (
          <div className="segmented" style={{ '--seg-cols': targets.length } as CSSProperties} role="radiogroup" aria-label="Wohin">
            {targets.map((t, i) => (
              <button key={t.id} type="button" role="radio" aria-checked={i === pick} onClick={() => setPick(i)}>
                {t.label}
                <span className={t.over ? 'left-hint over' : 'left-hint'}>{t.hint}</span>
              </button>
            ))}
          </div>
        )}
        {(blocker ? [blocker] : reasons).map((r) => (
          <p key={r} className="muted left-reason">
            {r}
          </p>
        ))}
        <div className="sheet-foot">
          <button type="button" className="ghost" data-escape onClick={onClose}>
            Abbrechen
          </button>
          <span className="grow" />
          <button type="button" className="primary" disabled={blocker !== undefined || targets[pick] === undefined} onClick={leave}>
            Zurücklassen
          </button>
        </div>
      </section>
    </div>
  );
}

/** Kurzdialog *Abholen* mit Anzahl, für den langen Druck auf „Abholen“. */
function PickUpSheet({ item, onClose }: { item: StashLeftGroup['items'][number]; onClose: () => void }) {
  const game = useGame();
  const [count, setCount] = useState(item.count);
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sheet note-sheet left-sheet" role="dialog" aria-modal="true" aria-labelledby="pickup-title">
        <div className="sheet-head centered">
          <h2 id="pickup-title">Abholen</h2>
        </div>
        <p className="target-line">
          <span className="target-text">{item.label}</span>
        </p>
        <CountStepper value={count} max={item.count} unit="Stück" onChange={setCount} />
        <div className="sheet-foot">
          <button type="button" className="ghost" data-escape onClick={onClose}>
            Abbrechen
          </button>
          <span className="grow" />
          <button
            type="button"
            className="primary"
            onClick={() => {
              haptic('pick');
              game.pickUp(item.key, count);
              onClose();
            }}
          >
            Abholen
          </button>
        </div>
      </section>
    </div>
  );
}

/** Wo eine Gruppe liegt, in Worten: hier, im Schiff oder der Ort. */
function reachText(group: StashLeftGroup): string {
  return group.reach === 'here' ? `${group.label} · hier` : group.reach === 'ship' ? `${group.label} · Schiff` : group.label;
}

/**
 * Was zurückgelassen ist, je Ort bzw. Schiff; Erreichbares hat „Abholen“ (Tippen: alles, langer Druck:
 * Anzahl wählen). Im Gepäck und an der Detailseite eines Felds gleich.
 */
export function LeftGroups({ groups, title = true }: { groups: readonly StashLeftGroup[]; title?: boolean }) {
  const game = useGame();
  const [asking, setAsking] = useState<StashLeftGroup['items'][number] | undefined>(undefined);
  return (
    <>
      {groups.map((g) => (
        <div key={g.key} className="left-group">
          {title && <p className="left-where">{reachText(g)}</p>}
          <ul className="stash-items" aria-label={`Zurückgelassen: ${g.label}`}>
            {g.items.map((item) => (
              <li key={item.key} className="stash-item">
                <span className="stash-item-name">
                  {item.count > 1 && <span className="mono">{item.count} × </span>}
                  {item.label}
                </span>
                {item.blocker === undefined && (
                  <HoldButton
                    className="ghost left-pickup"
                    label={`${item.label} abholen`}
                    hint="Lange drücken: Anzahl wählen"
                    onPress={() => {
                      haptic('pick');
                      game.pickUp(item.key, item.count);
                    }}
                    onHold={() => setAsking(item)}
                  >
                    Abholen
                  </HoldButton>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {asking && <PickUpSheet item={asking} onClose={() => setAsking(undefined)} />}
    </>
  );
}
