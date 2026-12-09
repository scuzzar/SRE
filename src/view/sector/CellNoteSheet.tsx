import { useEffect, useRef, useState } from 'react';
import { useGame, useSnapshot } from '../game-context';
import { haptic } from '../haptics';
import { CardIcon } from '../icons';
import { CardSheet } from '../oracle/CardSheet';

/**
 * Die Notiz zum Feld (2026-12-09, siehe modell/oberflaeche.md, *Notiz zum Feld*) als Kurzdialog: das
 * Textfeld, darunter „Karte ziehen“ wie im Charakter-Editor und bei Missionen. Die Karte kommt als
 * Kurzdialog darüber; was man dort wählt, hängt „Bestätigen“ als neue Zeile an den Text an, statt
 * einen Logeintrag anzulegen (`card.forNote`). Erst „Speichern“ legt die Notiz ab; ein leerer Text
 * nimmt sie weg. „Abbrechen“ verwirft alles, auch was von der Karte kam. Der getippte Text ist reine
 * Darstellung.
 */
export function CellNoteSheet({ cell, place, note, onClose }: { cell: number; place: string; note: string | undefined; onClose: () => void }) {
  const game = useGame();
  const view = useSnapshot();
  const noteCard = view.card?.forNote ? view.card : undefined;
  const [text, setText] = useState(note ?? '');
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);
  // Der Text wächst mit, damit eine angehängte Kartenauswahl ganz zu sehen ist.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  const close = () => {
    if (noteCard) game.discardCard();
    onClose();
  };
  const save = () => {
    haptic('pick');
    game.writeCellNote(cell, text);
    close();
  };
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && !noteCard && close()}>
      <section className="sheet note-sheet" role="dialog" aria-modal="true" aria-labelledby="cell-note-title">
        <div className="sheet-head centered">
          <h2 id="cell-note-title">Notiz zum Feld</h2>
        </div>
        <p className="target-line note-target">
          <span className="target-text">{place}</span>
        </p>
        <label htmlFor="cell-note-text" className="visually-hidden">
          Notiz zum Feld
        </label>
        <textarea
          id="cell-note-text"
          ref={field}
          className="note-input note-grow"
          value={text}
          placeholder="Was es hier gibt, wer hier lebt, was man gehört hat …"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Strg/Cmd+Enter speichert; Enter allein macht eine neue Zeile.
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
          }}
        />
        <button
          type="button"
          className="ghost name-from-card note-card-draw"
          onClick={() => {
            haptic('draw');
            game.drawCard(undefined, true);
          }}
        >
          <CardIcon />
          Karte ziehen
        </button>
        <div className="sheet-foot">
          <button type="button" className="ghost" data-escape onClick={close}>
            Abbrechen
          </button>
          <span className="grow" />
          <button type="button" className="primary" disabled={text.trim() === (note ?? '')} onClick={save}>
            Speichern
          </button>
        </div>
      </section>
      {noteCard && (
        <CardSheet
          card={noteCard}
          onConfirm={(picked) => {
            if (!picked) return;
            setText((t) => (t.trim() ? `${t.trimEnd()}\n${picked}` : picked));
          }}
        />
      )}
    </div>
  );
}
