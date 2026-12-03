import { useState } from 'react';
import type { Ink, Writing } from '../../model';
import type { NoteItem } from '../../controller';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { CloseIcon, KeyboardHintIcon, PencilIcon } from '../icons';
import { InkPad, oneLine, paperLines, type InkLines } from '../InkPad';

/** Ein Feld der Detailseite: im Kopf- oder Körper-Modus, getippt oder als Schreibspur. */
interface Draft {
  mode: 'text' | 'ink';
  text: string;
  ink: Ink | undefined;
}

function draftOf(writing: Writing | undefined): Draft {
  return writing?.ink !== undefined ? { mode: 'ink', text: '', ink: writing.ink } : { mode: 'text', text: writing?.text ?? '', ink: undefined };
}

function ofDraft(draft: Draft | undefined): Writing | undefined {
  if (draft === undefined) return undefined;
  if (draft.mode === 'ink') return draft.ink === undefined ? undefined : { ink: draft.ink };
  return draft.text.trim() === '' ? undefined : { text: draft.text };
}

/**
 * Die Stift-Detailseite für eine Notiz oder Deutung (2026-12-03): oben der Kurztext (`Note.head`)
 * mit dem grauen Strich als Kennzeichen, darunter die Schreibfläche für den Körper – bleibt sie
 * leer, gibt es keinen Körper. Jedes Feld wird geschrieben oder getippt, nie beides. Oben ✕,
 * unten die eine Handlung; ein „Abbrechen“ gibt es hier nicht.
 */
export function NoteDetail({
  target,
  edit,
  onClose,
}: {
  target?: { readonly index: number; readonly head: string; readonly rest: string } | undefined;
  edit?: { readonly index: number; readonly text: string } | undefined;
  onClose: () => void;
}) {
  const game = useGame();
  const entry = edit === undefined ? undefined : game.snapshot().log[edit.index];
  const note: NoteItem | undefined = entry?.kind === 'note' ? entry : undefined;
  const [head, setHead] = useState<Draft>(() => draftOf(note?.head));
  const [body, setBody] = useState<Draft | undefined>(() => (note?.body === undefined ? undefined : draftOf(note.body)));
  const reading = target !== undefined;
  const headReady = ofDraft(head) !== undefined;
  const save = () => {
    const kurz = ofDraft(head);
    if (kurz === undefined) return;
    haptic('confirm');
    if (edit) game.editNoteWriting(edit.index, kurz, ofDraft(body));
    else game.writeNoteWriting(kurz, ofDraft(body), target?.index);
    onClose();
  };
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sheet note-detail" role="dialog" aria-modal="true" aria-labelledby="note-detail-title">
        <div className="sheet-head">
          <h2 id="note-detail-title">{reading ? 'Deutung' : 'Notiz'}{edit ? ' ändern' : ''}</h2>
          <span className="grow" />
          <button type="button" className="ghost" data-escape aria-label="Schließen" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {target && (
          <p className="target-line note-target">
            <span className="target-text">
              zu <b>{target.head}</b> · {target.rest}
            </span>
          </p>
        )}
        <div className="note-detail-body">
          <Field
            label={reading ? 'Was bedeutet das? (Kurztext)' : 'Was passiert? (Kurztext)'}
            mark
            draft={head}
            onChange={setHead}
            padHeight={72}
            lines={oneLine}
            textRows={1}
          />
          <Field
            label="Mehr dazu (optional)"
            draft={body ?? { mode: 'ink', text: '', ink: undefined }}
            onChange={(next) => setBody(next)}
            padHeight={240}
            lines={paperLines}
            textRows={4}
          />
        </div>
        <div className="sheet-foot">
          <button type="button" className="primary" disabled={!headReady} onClick={save}>
            {edit ? 'Speichern' : reading ? 'Deuten' : 'Notieren'}
          </button>
        </div>
      </section>
    </div>
  );
}

/** Ein Schriftfeld der Detailseite: kleiner grauer Strich als Kennzeichen, Knopf zum Umschalten. */
function Field({
  label,
  draft,
  onChange,
  padHeight,
  lines,
  textRows,
  mark = false,
}: {
  label: string;
  draft: Draft;
  onChange: (next: Draft) => void;
  padHeight: number;
  /** Die Hilfslinien der Schreibfläche: eine Zeile oder Schreibpapier. */
  lines: InkLines;
  textRows: number;
  mark?: boolean;
}) {
  return (
    <div className="note-field">
      <div className="note-field-head">
        {mark && <span className="pen-mark" aria-hidden>—</span>}
        <span className="note-field-label">{label}</span>
        <span className="grow" />
        <button
          type="button"
          className="ghost field-mode"
          aria-label={draft.mode === 'ink' ? 'Stattdessen tippen' : 'Stattdessen schreiben'}
          onClick={() => {
            haptic('pick');
            onChange({ ...draft, mode: draft.mode === 'ink' ? 'text' : 'ink' });
          }}
        >
          {draft.mode === 'ink' ? <KeyboardHintIcon /> : <PencilIcon />}
        </button>
      </div>
      {draft.mode === 'ink' ? (
        <InkPad
          ink={draft.ink}
          height={padHeight}
          lines={lines}
          label={label}
          onChange={(spur) => onChange({ ...draft, ink: spur })}
        />
      ) : (
        <textarea
          className="note-input field-text"
          rows={textRows}
          value={draft.text}
          placeholder={label}
          onChange={(e) => onChange({ ...draft, text: e.target.value })}
        />
      )}
    </div>
  );
}
