import { useEffect, useRef, useState } from 'react';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { usePenMode } from '../pen-mode';
import { NoteDetail } from './NoteDetail';

/**
 * Das Blatt für eine Notiz oder eine Deutung. Mit `target` (Stelle eines Ergebnisses im Log und seine
 * Zeile) wird der Text eine Deutung zu diesem Ergebnis, sonst eine Notiz. Mit `edit` (Stelle der
 * Notiz oder Deutung und ihr Text) ändert es deren Text. Der Text während des Tippens ist reine
 * Darstellung; übergeben wird beim Absenden.
 *
 * Im Stift-Betrieb ist hier die Detailseite (2026-12-03): Kurztext und Körper, je getippt oder
 * geschrieben; ohne Stift bleibt es der Kurzdialog mit Tippfeld – außer beim Ändern einer Notiz, die
 * Handschrift oder einen Körper hat: die bekommt auch ohne Stift die Detailseite.
 */
export function NoteSheet({
  target,
  edit,
  onClose,
}: {
  target?: { readonly index: number; readonly head: string; readonly rest: string } | undefined;
  edit?: { readonly index: number; readonly text: string } | undefined;
  onClose: () => void;
}) {
  const pen = usePenMode();
  const game = useGame();
  // Eine Notiz mit Handschrift oder Körper ändert auch ohne Stift die Detailseite: der Tippdialog
  // kennt nur einen Text und überschriebe die Spur oder verschwiege den Körper.
  const edited = edit === undefined ? undefined : game.snapshot().log[edit.index];
  const detailed = edited?.kind === 'note' && (edited.head.ink !== undefined || edited.body !== undefined);
  if (pen || detailed) return <NoteDetail target={target} edit={edit} pen={pen} onClose={onClose} />;
  return <NoteKeyboard target={target} edit={edit} onClose={onClose} />;
}

/** Der bisherige Kurzdialog zum Tippen. */
function NoteKeyboard({
  target,
  edit,
  onClose,
}: {
  target?: { readonly index: number; readonly head: string; readonly rest: string } | undefined;
  edit?: { readonly index: number; readonly text: string } | undefined;
  onClose: () => void;
}) {
  const game = useGame();
  const [text, setText] = useState(edit?.text ?? '');
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);
  const reading = target !== undefined;
  const save = () => {
    if (!text.trim()) return;
    haptic('pick');
    if (edit) game.editNote(edit.index, text);
    else game.writeNote(text, target?.index);
    onClose();
  };
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sheet note-sheet" role="dialog" aria-modal="true" aria-labelledby="note-sheet-title">
        <div className="sheet-head">
          <h2 id="note-sheet-title">{reading ? 'Deutung' : 'Notiz'}{edit ? ' ändern' : ''}</h2>
        </div>
        {target && (
          <p className="target-line note-target">
            <span className="target-text">
              zu <b>{target.head}</b> · {target.rest}
            </span>
          </p>
        )}
        <label htmlFor="note-text" className="visually-hidden">
          {reading ? 'Was bedeutet das für die Geschichte?' : 'Was passiert?'}
        </label>
        <textarea
          id="note-text"
          ref={field}
          className="note-input"
          value={text}
          placeholder={reading ? 'Was bedeutet das für die Geschichte?' : 'Was passiert?'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Strg/Cmd+Enter schickt ab; Enter allein macht eine neue Zeile.
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
          }}
        />
        <div className="sheet-foot">
          <button type="button" className="ghost" data-escape onClick={onClose}>
            Abbrechen
          </button>
          <span className="grow" />
          <button type="button" className="primary" disabled={!text.trim()} onClick={save}>
            {edit ? 'Speichern' : reading ? 'Deuten' : 'Notieren'}
          </button>
        </div>
      </section>
    </div>
  );
}
