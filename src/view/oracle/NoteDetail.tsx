import { useState } from 'react';
import type { Ink, Writing } from '../../model';
import type { NoteItem } from '../../controller';
import { useGame } from '../game-context';
import { haptic } from '../haptics';
import { CloseIcon, KeyboardHintIcon, PencilIcon } from '../icons';
import { InkPad, oneLine, paperLines, type InkLines } from '../InkPad';
import { PenToggle } from '../PenToggle';

/** Ein Feld der Detailseite: im Kopf- oder Körper-Modus, getippt oder als Schreibspur. */
interface Draft {
  mode: 'text' | 'ink';
  text: string;
  ink: Ink | undefined;
}

/**
 * Der Stand eines Feldes: nichts Geschriebenes ist im Stift-Betrieb als Handschrift gemeint
 * (2026-12-04), ohne Stift als getippter Text; Getipptes von früher bleibt getippt.
 */
function draftOf(writing: Writing | undefined, pen: boolean): Draft {
  if (writing?.ink !== undefined) return { mode: 'ink', text: '', ink: writing.ink };
  const text = writing?.text ?? '';
  return { mode: text.trim() === '' && pen ? 'ink' : 'text', text, ink: undefined };
}

function ofDraft(draft: Draft | undefined): Writing | undefined {
  if (draft === undefined) return undefined;
  if (draft.mode === 'ink') return draft.ink === undefined ? undefined : { ink: draft.ink };
  return draft.text.trim() === '' ? undefined : { text: draft.text };
}

/**
 * Die Stift-Detailseite für eine Notiz oder Deutung (2026-12-03): oben der Kurztext (`Note.head`)
 * mit dem grauen Strich als Kennzeichen, darunter die Schreibfläche für den Körper – bleibt sie
 * leer, gibt es keinen Körper. Jedes Feld wird geschrieben oder getippt, nie beides; leere Felder
 * stehen von vornherein auf Stift (2026-12-04). Oben ✕, unten die eine Handlung in der
 * Aktionsleiste wie auf jeder Detailseite; ein „Abbrechen“ gibt es hier nicht.
 *
 * Scrollen betrifft allein den **Fließtext** (2026-12-04): Titel, Kurztext und Aktionsleiste bleiben
 * stehen, nur das Körperfeld gehört in die scrollende Bauvorgabe.
 */
export function NoteDetail({
  target,
  edit,
  pen = true,
  carried,
  onClose,
  onPenToggle,
}: {
  target?: { readonly index: number; readonly head: string; readonly rest: string } | undefined;
  edit?: { readonly index: number; readonly text: string } | undefined;
  /** Stift-Betrieb: leere Felder stehen auf Handschrift, sonst auf Tippen. */
  pen?: boolean;
  /** Was im Tippdialog schon getippt war, bevor auf den Stift umgeschaltet wurde: wird der Kurztext. */
  carried?: string | undefined;
  onClose: () => void;
  /**
   * Vor dem Wechsel am Stift-Schalter: der getippte Kurztext, der mitgehen soll, und ob die Seite
   * offen bleiben muss, weil Handschrift oder ein Körper darauf steht.
   */
  onPenToggle?: (text: string | undefined, keep: boolean) => void;
}) {
  const game = useGame();
  const entry = edit === undefined ? undefined : game.snapshot().log[edit.index];
  const note: NoteItem | undefined = entry?.kind === 'note' ? entry : undefined;
  const [head, setHead] = useState<Draft>(() =>
    carried !== undefined && carried.trim() !== '' ? { mode: 'text', text: carried, ink: undefined } : draftOf(note?.head, pen),
  );
  const [body, setBody] = useState<Draft | undefined>(() => (note?.body === undefined ? undefined : draftOf(note.body, pen)));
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
          {onPenToggle && (
            <PenToggle
              onToggle={(on) => {
                // Leere Felder folgen dem neuen Betrieb; Geschriebenes bleibt, wie es ist.
                const follow = (d: Draft): Draft =>
                  ofDraft(d) === undefined ? { mode: on ? 'ink' : 'text', text: '', ink: undefined } : d;
                setHead(follow(head));
                setBody(body === undefined ? undefined : follow(body));
                const keep = head.mode === 'ink' && head.ink !== undefined ? true : ofDraft(body) !== undefined;
                onPenToggle(head.mode === 'text' ? head.text : undefined, keep);
              }}
            />
          )}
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
          draft={body ?? draftOf(undefined, pen)}
          onChange={(next) => setBody(next)}
          padHeight={200}
          lines={paperLines}
          textRows={4}
          fill
          scroll
        />
        <div className="dock">
          <div className="actions">
            <button type="button" className="action draw" disabled={!headReady} onClick={save}>
              <PencilIcon />
              {edit ? 'Speichern' : reading ? 'Deuten' : 'Notieren'}
            </button>
          </div>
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
  fill = false,
  scroll = false,
}: {
  label: string;
  draft: Draft;
  onChange: (next: Draft) => void;
  padHeight: number;
  /** Die Hilfslinien der Schreibfläche: eine Zeile oder Schreibpapier. */
  lines: InkLines;
  textRows: number;
  mark?: boolean;
  /** Füllt das Feld den Raum nach unten; die Schreibfläche wächst mit dem Geschriebenen. */
  fill?: boolean;
  /** Steht der Inhalt in der scrollenden Bauvorgabe – hier allein wird gescrollt (2026-12-04). */
  scroll?: boolean;
}) {
  const content =
    draft.mode === 'ink' ? (
      <InkPad
        ink={draft.ink}
        height={padHeight}
        lines={lines}
        fill={fill}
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
    );
  return (
    <div className={`note-field${fill ? ' fill' : ''}`}>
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
      {scroll ? <div className="note-detail-body">{content}</div> : content}
    </div>
  );
}
