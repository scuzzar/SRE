import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { EquipSlotView, StashView } from '../../controller';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { CloseIcon } from '../icons';
import { dragActive, PICK_MS } from '../drag';
import { LeaveSheet, LeftGroups, leaveTargets, type LeaveTarget } from './LeftItems';

type Slot = EquipSlotView['slot'];

const slotNames: Record<Slot, string> = { primary: 'Primär', secondary: 'Sekundär', wears: 'Rüstung', shield: 'Psi-Schild' };

/**
 * Was gerade gezogen wird: ein Stück aus dem Gepäck (mit seiner Anzahl und ob es zurückbleiben kann,
 * 2026-12-10) oder was ein SC an einer Stelle hat. Reine Anzeige.
 */
type Dragged = ({ readonly key: string; readonly count: number; readonly leavable: boolean } | { readonly from: string; readonly fromSlot: Slot }) & { readonly fits: readonly Slot[]; readonly label: string };

/** So weit bewegt sich die Maus, bevor sie zieht; so lange hält der Finger, bevor er zieht (sonst scrollt er). */
const MOUSE_SLOP = 4;
const TOUCH_SLOP = 8;

function kg(value: number): string {
  return value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

/** Ein Ziel unter dem Zeiger: eine Stelle („c1:primary“), das Gepäck („stash“) oder eine Ablage („leave:here“, „leave:ship:s1“). */
function targetAt(x: number, y: number): string | undefined {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]');
  return el?.dataset.drop;
}

/** Ob das Ziel das Gezogene aufnimmt: eine passende Stelle oder, für etwas von einer Stelle, das Gepäck. */
function accepts(dragged: Dragged, target: string | undefined): boolean {
  if (target === undefined) return false;
  if (target === 'stash') return 'from' in dragged;
  if (target.startsWith('leave:')) return 'key' in dragged && dragged.leavable;
  const slot = target.split(':')[1] as Slot;
  return dragged.fits.includes(slot) && !('from' in dragged && `${dragged.from}:${dragged.fromSlot}` === target);
}

interface DragState {
  readonly dragged: Dragged | undefined;
  readonly over: string | undefined;
  /** Die Zeiger-Handler für etwas, das sich ziehen lässt. */
  readonly bind: (what: Dragged) => { onPointerDown: (event: ReactPointerEvent) => void; onContextMenu: (event: ReactMouseEvent) => void };
  /** Ob gerade ein Ziehen endete: Das folgende Klicken ist dann kein Antippen. */
  readonly justDragged: () => boolean;
}

const DragContext = createContext<DragState | undefined>(undefined);

function useDrag(): DragState {
  const state = useContext(DragContext);
  if (!state) throw new Error('StashDrag fehlt um Ausrüstung und Gepäck.');
  return state;
}

/**
 * Ziehen zwischen den Ausrüstungsstellen der Charakterkacheln und dem Gepäck, mit Maus und Finger gleich:
 * Die Maus zieht nach ein paar Pixeln, der Finger nach kurzem Halten (wischt er gleich, scrollt die
 * Seite). Ein Schild mit dem Namen folgt dem Zeiger; passende Ziele leuchten. Losgelassen auf einer
 * passenden Stelle rüstet aus, auf dem Gepäck legt ab. Was erlaubt ist, entscheidet der Controller.
 * Reine Anzeige.
 */
export function StashDrag({ children }: { children: ReactNode }) {
  const game = useGame();
  const [dragged, setDragged] = useState<Dragged | undefined>(undefined);
  const [over, setOver] = useState<string | undefined>(undefined);
  const [ghost, setGhost] = useState<{ x: number; y: number } | undefined>(undefined);
  const cleanup = useRef<() => void>(() => undefined);
  const dropped = useRef(false);
  useEffect(() => () => cleanup.current(), []);

  const bind = (what: Dragged) => ({
    onContextMenu: (event: ReactMouseEvent) => {
      // Langes Halten öffnet sonst das Kontextmenü des Browsers.
      if (dragged) event.preventDefault();
    },
    onPointerDown: (event: ReactPointerEvent) => {
      if (event.button !== 0 || (event.target as HTMLElement).closest('button, select')) return;
      cleanup.current();
      const touch = event.pointerType !== 'mouse';
      const start = { x: event.clientX, y: event.clientY };
      let active = false;
      let target: string | undefined;
      const begin = (x: number, y: number) => {
        active = true;
        dragActive.current = true;
        if (touch) haptic('pick');
        setDragged(what);
        setGhost({ x, y });
      };
      const timer = touch ? window.setTimeout(() => begin(start.x, start.y), PICK_MS) : undefined;
      const move = (e: PointerEvent) => {
        if (!active) {
          const far = Math.hypot(e.clientX - start.x, e.clientY - start.y) > (touch ? TOUCH_SLOP : MOUSE_SLOP);
          if (!far) return;
          // Der Finger wischt, bevor er gehalten hat: Das ist Scrollen, kein Ziehen.
          if (touch) return stop();
          begin(e.clientX, e.clientY);
        }
        target = targetAt(e.clientX, e.clientY);
        setOver(target);
        setGhost({ x: e.clientX, y: e.clientY });
      };
      // Solange gezogen wird, scrollt der Finger die Seite nicht.
      const noScroll = (e: TouchEvent) => active && e.preventDefault();
      const up = (e: PointerEvent) => {
        if (active) {
          const at = targetAt(e.clientX, e.clientY) ?? target;
          if (accepts(what, at)) {
            haptic('pick');
            if (at === 'stash' && 'from' in what) game.unequip(what.from, what.fromSlot);
            else if (at?.startsWith('leave:') && 'key' in what) {
              const target: LeaveTarget = at === 'leave:here' ? 'here' : { ship: at.slice('leave:ship:'.length) };
              game.leave(what.key, what.count, target);
            } else if (at !== undefined && at !== 'stash') {
              const [member, slot] = at.split(':') as [string, Slot];
              game.equip(member, slot, 'key' in what ? { key: what.key } : { from: what.from, fromSlot: what.fromSlot });
            }
          }
        }
        stop();
      };
      const stop = () => {
        if (active) {
          dropped.current = true;
          window.setTimeout(() => (dropped.current = false), 0);
        }
        window.clearTimeout(timer);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', stop);
        window.removeEventListener('touchmove', noScroll);
        cleanup.current = () => undefined;
        dragActive.current = false;
        setDragged(undefined);
        setOver(undefined);
        setGhost(undefined);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('touchmove', noScroll, { passive: false });
      cleanup.current = stop;
    },
  });

  return (
    <DragContext.Provider value={{ dragged, over, bind, justDragged: () => dropped.current }}>
      {children}
      {dragged && ghost && (
        <div className={accepts(dragged, over) ? 'drag-ghost ok' : 'drag-ghost'} style={{ '--ghost-x': `${Math.min(Math.max(ghost.x, 90), window.innerWidth - 90)}px`, '--ghost-y': `${ghost.y}px` } as CSSProperties} aria-hidden="true">
          {dragged.label}
        </div>
      )}
    </DragContext.Provider>
  );
}

/** Eine Stelle eines SC: Name der Stelle, was dort ist, ✕ zum Ablegen; lässt sich ziehen und nimmt auf. */
function SlotRow({ member, name, slot }: { member: string; name: string; slot: EquipSlotView }) {
  const game = useGame();
  const { dragged, over, bind } = useDrag();
  const id = `${member}:${slot.slot}`;
  const fits = dragged !== undefined && accepts(dragged, id);
  const fitsOf: readonly Slot[] = slot.slot === 'wears' || slot.slot === 'shield' ? [slot.slot] : ['primary', 'secondary'];
  return (
    <div
      className={['equip-slot', slot.item ? 'filled' : 'empty', dragged ? (fits ? 'droppable' : 'blocked') : '', over === id && fits ? 'over' : ''].filter(Boolean).join(' ')}
      aria-label={`${name}, ${slotNames[slot.slot]}: ${slot.label ?? 'leer'}`}
      data-drop={id}
      {...(slot.item && slot.label ? bind({ from: member, fromSlot: slot.slot, fits: fitsOf, label: slot.label }) : {})}
    >
      <span className="equip-slot-name">{slotNames[slot.slot]}</span>
      <span className="equip-slot-item">
        {slot.label ?? <span className="muted">{slot.slot === 'wears' ? 'keine' : slot.slot === 'shield' ? 'keiner' : 'Hände'}</span>}
        {slot.inHand && <span className="equip-hand"> · in der Hand</span>}
        {slot.rounds && <span className="mono stash-rounds"> {slot.rounds}</span>}
      </span>
      {slot.item && (
        <button type="button" className="icon-button equip-off" aria-label={`${slot.label} ablegen`} title="Ins Gepäck legen" onClick={() => game.unequip(member, slot.slot)}>
          <CloseIcon />
        </button>
      )}
    </div>
  );
}

/**
 * Die Ausrüstung eines SC in seiner Charakterkachel: Primärwaffe, Sekundärwaffe, Rüstung. Auf eine
 * Stelle zieht man aus dem Gepäck oder von einem anderen SC; ✕ legt ab.
 */
export function EquipSlots({ member, name, slots }: { member: string; name: string; slots: readonly EquipSlotView[] }) {
  return (
    <div className="equip-slots" role="group" aria-label={`Ausrüstung von ${name}`}>
      {slots.map((slot) => (
        <SlotRow key={slot.slot} member={member} name={name} slot={slot} />
      ))}
    </div>
  );
}

/**
 * Das Gruppengepäck unter den Charakterkacheln: Last gegen Traglast als Balken, darunter, was drin
 * ist, mit Gewicht. Ausrüstbares zieht man auf eine Stelle in einer Charakterkachel oder wählt es mit
 * „Ausrüsten …“; was man von einer Stelle hierher zieht, wird abgelegt.
 */
export function StashPack({ stash }: { stash: StashView }) {
  const game = useGame();
  const { dragged, over, bind, justDragged } = useDrag();
  const [leaving, setLeaving] = useState<string | undefined>(undefined);
  const targets = leaveTargets(stash);
  const leftCount = stash.left.reduce((n, g) => n + g.items.length, 0);
  const leavingItem = stash.items.find((i) => i.key === leaving);
  const ratio = stash.capacity > 0 ? stash.load / stash.capacity : stash.load > 0 ? 3 : 0;
  const takes = dragged !== undefined && accepts(dragged, 'stash');
  return (
    <section className="stash" aria-labelledby="stash-title">
      <h2 id="stash-title" className="section-title">
        Gepäck
      </h2>
      {stash.error && (
        <p className="error" role="alert">
          {stash.error}
        </p>
      )}
      <div className={['stash-pack', takes ? 'droppable' : '', over === 'stash' && takes ? 'over' : ''].filter(Boolean).join(' ')} data-drop="stash">
        <div className="stash-load" aria-label={`Last ${kg(stash.load)} von ${kg(stash.capacity)} kg`}>
          <span className="stash-load-text">
            Last <b>{kg(stash.load)}</b> / {kg(stash.capacity)} kg
            {stash.vehicleCargo > 0 && <span className="muted stash-vehicles"> · davon Fahrzeuge {kg(stash.vehicleCargo)} kg</span>}
          </span>
          <span className={['stash-bar', stash.burden > 0 ? `burden-${stash.burden}` : ''].filter(Boolean).join(' ')} aria-hidden="true">
            <span style={{ '--share': `${Math.min(100, (ratio / 2) * 100)}%` } as CSSProperties} />
            <i />
          </span>
          {stash.burden > 0 && (
            <span className="stash-burden" role="status">
              Belastet: STR, DEX und END aller SC −{stash.burden}
            </span>
          )}
        </div>
        {stash.items.length === 0 ? (
          <p className="muted stash-empty">Das Gepäck ist leer.</p>
        ) : (
          <ul className="stash-items" aria-label="Gepäck">
            {stash.items.map((item) => (
              <li
                key={item.key}
                className={item.fits.length > 0 || targets.length > 0 ? 'stash-item equipable' : 'stash-item'}
                {...(item.fits.length > 0 || targets.length > 0 ? bind({ key: item.key, count: item.count, leavable: item.leaveBlocker === undefined, fits: item.fits, label: item.label }) : {})}
                onClick={(e) => {
                  // Antippen öffnet den Kurzdialog Zurücklassen; nicht nach einem Ziehen und nicht auf der Auswahl.
                  if (justDragged() || (e.target as HTMLElement).closest('button, select')) return;
                  setLeaving(item.key);
                }}
              >
                <span className="stash-item-name">
                  {item.count > 1 && <span className="mono">{item.count} × </span>}
                  {item.label}
                  {item.rounds && <span className="mono stash-rounds"> {item.rounds}</span>}
                </span>
                <span className="mono stash-weight">{item.weight === undefined ? '–' : `${kg(item.weight)} kg`}</span>
                {item.fits.length > 0 && stash.members.length > 0 && (
                  <select
                    className="stash-equip"
                    aria-label={`${item.label} ausrüsten`}
                    value=""
                    onChange={(e) => {
                      const [member, slot] = e.target.value.split(':') as [string, Slot];
                      haptic('pick');
                      game.equip(member, slot, { key: item.key });
                    }}
                  >
                    <option value="">Ausrüsten …</option>
                    {stash.members.flatMap((m) =>
                      item.fits.map((slot) => (
                        <option key={`${m.id}:${slot}`} value={`${m.id}:${slot}`}>
                          {m.name.split(' ')[0]} · {slotNames[slot]}
                        </option>
                      )),
                    )}
                  </select>
                )}
              </li>
            ))}
          </ul>
        )}
        {targets.length > 0 && stash.items.length > 0 && (
          <div className="left-drops" style={{ '--seg-cols': targets.length } as CSSProperties}>
            {targets.map((t) => {
              const takes = dragged !== undefined && accepts(dragged, t.id);
              return (
                <div key={t.id} className={['left-drop', dragged ? (takes ? 'droppable' : 'blocked') : '', over === t.id && takes ? 'over' : ''].filter(Boolean).join(' ')} data-drop={t.id} aria-label={`${t.label}: ${t.hint}`}>
                  <span className="left-drop-label">⤓ {t.label}</span>
                  <span className={t.over ? 'left-hint over' : 'left-hint'}>{t.hint}</span>
                </div>
              );
            })}
          </div>
        )}
        {leftCount > 0 && (
          <details className="left-list">
            <summary>Zurückgelassen ({leftCount})</summary>
            <LeftGroups groups={stash.left} />
          </details>
        )}
      </div>
      {leavingItem && <LeaveSheet stash={stash} item={leavingItem} onClose={() => setLeaving(undefined)} />}
    </section>
  );
}
