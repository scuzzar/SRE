/** Der Unterreiter Computer: CPU, Speicher und Archiv des Rechners, Umstecken durch Ziehen, Kauf in der Werft (2026-11-22d). */
import { useState, type CSSProperties } from 'react';
import type { ProgramRow, ShipView, SoftwareOfferRow, SoftwareSlot, VesselSoftwareRow } from '../../controller';
import { useGame } from '../game-context';
import { mcr, price } from '../format';
import { DetailPage } from '../DetailPage';
import { useDrag } from '../drag';
import { TrashIcon } from '../icons';
import { RuleHint } from './YardSheet';
/** Die Ablagen des Rechners, in der Reihenfolge der Oberfläche (SR 38). */
const SLOTS: readonly { readonly slot: SoftwareSlot; readonly label: string }[] = [
  { slot: 'cpu', label: 'CPU · läuft' },
  { slot: 'storage', label: 'Speicher · bereit' },
  { slot: 'archive', label: 'Archiv' },
];

/** Die Programme in der Reihenfolge der Ablagen. */
const inSlot = (boat: VesselSoftwareRow, slot: SoftwareSlot): readonly ProgramRow[] => boat.programs.filter((p) => p.slot === slot);

/**
 * CPU, Speicher und Archiv des Rechners untereinander (Vorbild docs/mock/computer-programme.html).
 * Die Detailseiten dazu öffnet der Bereich Schiff, an der Stelle des Bereichs wie die
 * übrigen; `onOpenProgram` nennt das Schiff, `onOpenYard` führt in die Software-Werft.
 */
export function ComputerTab({ ship, onOpenProgram, onOpenYard }: { readonly ship: ShipView; readonly onOpenProgram: (shipId: string, program: string) => void; /** Ohne: keine Zeile zur Werft (im Raumkampf, 2026-11-30). */ readonly onOpenYard?: () => void }) {
  const game = useGame();
  const boats = ship.ship?.computers ?? [];
  const [vessel, setVessel] = useState(0);
  const boat = boats[Math.min(vessel, boats.length - 1)];
  // Ziele sind die Ablagen (`slot:cpu`) und die Programme selbst (`prog:<id>`, Owner, 30. November 2026):
  // auf ein Programm einer anderen Ablage gezogen tauschen beide; in derselben Ablage zählt es wie die Ablage.
  const aim = (program: string, target: string): { readonly swap: string } | { readonly slot: SoftwareSlot } => {
    if (!target.startsWith('prog:')) return { slot: target.slice(5) as SoftwareSlot };
    const other = boat?.programs.find((p) => p.id === target.slice(5));
    const mine = boat?.programs.find((p) => p.id === program);
    return other === undefined || mine === undefined || other.slot === mine.slot ? { slot: other?.slot ?? mine?.slot ?? 'storage' } : { swap: other.id };
  };
  const why = (program: string, target: string): string | undefined => {
    const row = boat?.programs.find((p) => p.id === program);
    if (row === undefined) return 'kein Rechner';
    const to = aim(program, target);
    return 'swap' in to ? row.swaps[to.swap] : row.blocked[to.slot];
  };
  const drag = useDrag<string>({
    onDrop: (program, target) => {
      const to = aim(program, target);
      if ('swap' in to) game.swapPrograms(program, to.swap);
      else game.plugProgram(program, to.slot);
    },
    blocker: why,
  });
  if (boat === undefined) return null;
  // Die Ablage leuchtet, wenn das Gezogene in ihr landet: über ihr selbst oder über einem Programm darin, mit dem es nicht tauscht.
  const zoneMark = (slot: SoftwareSlot): string => {
    const d = drag.dragging;
    if (d?.over === undefined) return '';
    const to = aim(d.payload, d.over);
    if ('swap' in to || to.slot !== slot) return '';
    return d.refused ? ' nope' : ' drop';
  };
  const gezogene = drag.dragging === undefined ? undefined : boat.programs.find((p) => p.id === drag.dragging?.payload)?.name;

  return (
    <div className="computer">
      {boats.length > 1 && (
        <div className="segmented" style={{ '--seg-cols': boats.length } as CSSProperties} role="tablist" aria-label="Schiff">
          {boats.map((c, i) => (
            <button type="button" key={c.shipId} role="tab" aria-selected={i === vessel} onClick={() => setVessel(i)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="comp-head">
        <b>{boat.computer}</b>
        {boat.computer !== 'kein Rechner' && (
          <span className="mono comp-use">
            CPU <strong>{boat.cpu}</strong>/{boat.cpuMax} · Speicher <strong>{boat.storage}</strong>/{boat.storageMax}
          </span>
        )}
      </div>
      {boat.missing.length > 0 && <p className="comp-warn mono">Pflicht in der CPU: {boat.missing.join(', ')}</p>}
      {boat.computer === 'kein Rechner' ? (
        <p className="crew-note">Kein Rechner. Fliegt und feuert ohne Programme, DM −1.</p>
      ) : (
        <>
          {SLOTS.map(({ slot, label }) => (
            <div className={`zone ${slot}${zoneMark(slot)}`} key={slot} {...drag.target(`slot:${slot}`)}>
              <div className="zone-head">
                <span>{label}</span>
                <span className="spacer" />
                <span className="mono zone-use">{slot === 'archive' ? inSlot(boat, slot).length : `${used(boat, slot)}/${slot === 'cpu' ? boat.cpuMax : boat.storageMax}`}</span>
              </div>
              <div className="prog-row">
                {inSlot(boat, slot).map((p) => (
                  <span
                    className={`prog${p.slot === 'cpu' ? ' runs' : ''}${p.works ? '' : ' off'}${drag.dragging?.over === `prog:${p.id}` && drag.dragging.payload !== p.id ? (drag.dragging.refused ? ' nope' : ' swap') : ''}`}
                    role="button"
                    aria-label={`${p.name} in ${label}`}
                    key={p.id}
                    {...drag.target(`prog:${p.id}`)}
                    {...drag.props(p.id, () => onOpenProgram(boat.shipId, p.id))}
                  >
                    <b>{p.name}</b>
                    <span className="mono prog-space">{p.space}</span>
                    <span className="prog-effect">{p.effect}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
          {onOpenYard !== undefined && (
          <button type="button" className="yard-line" onClick={onOpenYard}>
            <b>Werft</b>
            <span className="muted">Software kaufen</span>
            <span className="spacer" />
            <span className="mono">{mcr(ship.funds)}</span>
          </button>
          )}
        </>
      )}
      {drag.dragging !== undefined && (
        <div className={`drag-ghost${drag.dragging.refused ? ' refused' : ''}`} style={{ '--ghost-x': `${drag.dragging.x}px`, '--ghost-y': `${drag.dragging.y}px` } as CSSProperties}>
          {gezogene}
          {/* Warum es hier nicht hineinpasst, steht am Finger (2026-11-30), etwa „zu wenig Platz“. */}
          {drag.dragging.over !== undefined && 'swap' in aim(drag.dragging.payload, drag.dragging.over) && !drag.dragging.refused && <small> ⇄ {boat.programs.find((p) => `prog:${p.id}` === drag.dragging?.over)?.name}</small>}
          {drag.dragging.refused && drag.dragging.over !== undefined && <small> · {why(drag.dragging.payload, drag.dragging.over)}</small>}
        </div>
      )}
    </div>
  );
}

/** Wie viel Space in einer Ablage liegt. */
function used(boat: VesselSoftwareRow, slot: SoftwareSlot): number {
  return inSlot(boat, slot).reduce((sum, p) => sum + p.space, 0);
}

/** Die Detailseite am Programm: umstecken in eine der drei Ablagen, oder wegwerfen. */
export function ProgramSheet({ boat, program, onClose }: { readonly boat: VesselSoftwareRow; readonly program: ProgramRow; readonly onClose: () => void }) {
  const game = useGame();
  return (
    <DetailPage
      className="two-col"
      title={program.name}
      aside={`${program.space} Space · ${price(program.price)}`}
      onClose={onClose}
      foot={
        <button
          type="button"
          className="action soft"
          onClick={() => {
            game.discardProgram(program.id);
            onClose();
          }}
        >
          <TrashIcon />
          Werfen
        </button>
      }
    >
      <p className="sheet-effect">{program.effect}</p>
      <div className="shop-table" role="table" aria-label="Umstecken">
        {SLOTS.map(({ slot, label }) => {
          const here = program.slot === slot;
          const why = program.blocked[slot];
          return (
            <button
              type="button"
              key={slot}
              className="shop-row"
              disabled={here || why !== undefined}
              title={why}
              onClick={() => {
                game.plugProgram(program.id, slot);
                onClose();
              }}
            >
              <span>{label}</span>
              <span className="val mono">
                {here ? 'hier' : (why ?? `${free(boat, slot)}`)}
                {!here && why === undefined && <small>{slot === 'archive' ? 'angelegt' : 'frei'}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </DetailPage>
  );
}

/** Wie viel Platz in einer Ablage bleibt. */
function free(boat: VesselSoftwareRow, slot: SoftwareSlot): number {
  return slot === 'cpu' ? boat.cpuMax - boat.cpu : slot === 'storage' ? boat.storageMax - boat.storage : boat.programs.filter((p) => p.slot === slot).length;
}

/** Die Werft: die Software-Liste der SE 13, ein Tippen kauft bar aus der Kasse. */
export function SoftwareYard({ ship, onClose }: { readonly ship: ShipView; readonly onClose: () => void }) {
  const game = useGame();
  const kinds = ['offensive', 'defensive', 'routine'];
  const names: Record<string, string> = { offensive: 'Offensiv', defensive: 'Defensiv', routine: 'Routine' };
  return (
    <DetailPage className="two-col" title="Werft · Software" aside={mcr(ship.funds)} onClose={onClose}>
      {ship.softwareWarning !== undefined && <RuleHint text={ship.softwareWarning} />}
      {ship.error !== undefined && (
        <p className="error" role="alert">
          {ship.error}
        </p>
      )}
      {kinds.map((kind) => (
        <div key={kind}>
          <p className="group-label">{names[kind]}</p>
          <div className="shop-table" role="table" aria-label={names[kind]}>
            {ship.softwareOffer
              .filter((p) => p.kind === names[kind])
              .map((p) => (
                <SoftwareRow key={p.id} offer={p} onBuy={() => game.buyProgram(p.id)} />
              ))}
          </div>
        </div>
      ))}
    </DetailPage>
  );
}

function SoftwareRow({ offer, onBuy }: { readonly offer: SoftwareOfferRow; readonly onBuy: () => void }) {
  return (
    <button type="button" className="shop-row" disabled={offer.blocker !== undefined} title={offer.blocker} onClick={onBuy}>
      <span className="shop-name">
        <span>
          {offer.name} <span className="prog-space mono">{offer.space} Space</span>
        </span>
        <small>{offer.effect}</small>
      </span>
      <span className="val mono">{offer.blocker ?? price(offer.price)}</span>
    </button>
  );
}
