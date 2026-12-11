import { useEffect, useRef, useState } from 'react';
import type { EditorView, ItemChoice, SkillChoice } from '../../controller';
import type { ItemKind, Upp } from '../../model';
import { characteristicLabel, hex, kindNames, missionStateText, roleText } from '../format';
import { useGame, useSnapshot } from '../game-context';
import { haptic } from '../haptics';
import { CardIcon, CloseIcon, FlagIcon } from '../icons';
import { NameFromCard } from '../NameFromCard';
import { CardSheet } from '../oracle/CardSheet';
import { Form } from '../Form';
import { DetailPage } from '../DetailPage';

const uppFields = [
  ['str', 'STR'],
  ['dex', 'DEX'],
  ['end', 'END'],
  ['int', 'INT'],
  ['edu', 'EDU'],
  ['soc', 'SOC'],
] as const;


/**
 * Charakter anlegen oder bearbeiten. Die Eingaben während des Tippens hält die View; prüfen und
 * speichern tut der Controller.
 *
 * Neben dem Feld Notiz zieht „Karte ziehen“ die Inspirationskarte als eigenes Overlay über den
 * Editor; was man darauf auswählt, hängt sich beim Bestätigen an den Notiztext an (neue Zeile),
 * statt einen eigenen Logeintrag anzulegen (`card.forNote`, siehe `CardSheet`).
 */
export function CharacterEditor({ editor, skills, items }: { editor: EditorView; skills: readonly SkillChoice[]; items: readonly ItemChoice[] }) {
  const game = useGame();
  const view = useSnapshot();
  const noteCard = view.card?.forNote ? view.card : undefined;
  const [form, setForm] = useState(() => ({
    ...editor.input,
    credits: String(editor.input.credits),
    skills: editor.input.skills.map((s) => ({ of: s.of, level: String(s.level) })),
    possessions: (editor.input.possessions ?? []).map((p) => ({ of: p.of, count: String(p.count) })),
    // Leer heißt: keine Heimatwelt.
    homeworld: editor.input.homeworld ?? '',
    // Leer heißt: keine. Die Waffe in der Hand bleibt, wie sie ist; leer heißt die Hände.
    primary: editor.input.primary ?? '',
    secondary: editor.input.secondary ?? '',
    wields: editor.input.wields ?? '',
    // Leer heißt: keine Rüstung.
    wears: editor.input.wears ?? '',
    // Nur bei NSC: leer heißt kein Ort (reist mit der Gruppe).
    place: editor.input.place ?? '',
    role: editor.input.role ?? 'other',
    // Psionik (2026-12-10b): geprüft, PSR, trainiert, je Talent die Stufe (leer: ohne) und der Text von Special.
    psi: {
      on: editor.input.psionics != null,
      rating: String(editor.input.psionics?.rating ?? 0),
      trained: editor.input.psionics?.trained !== undefined,
      talents: Object.fromEntries((editor.input.psionics?.talents ?? []).map((t) => [t.talent, String(t.level)])) as Record<string, string>,
      special: editor.input.psionics?.special ?? '',
    },
  }));
  const [confirmRemove, setConfirmRemove] = useState(false);
  const isNew = editor.id === undefined;
  // Die Notiz wächst mit ihrem Text, damit eine angehängte Kartenauswahl immer ganz zu sehen ist.
  const noteField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = noteField.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [form.note]);
  const unused = skills.filter((s) => !form.skills.some((f) => f.of === s.id));
  const unowned = items.filter((i) => !form.possessions.some((p) => p.of === i.id));

  // Primär- und Sekundärwaffe: die Waffen der Gegenstände im Besitz.
  const weaponChoices = form.possessions.flatMap((p) => {
    const item = items.find((it) => it.id === p.of);
    return item?.weapon ? [{ weapon: item.weapon, label: item.label }] : [];
  });

  const setUpp = (key: keyof Upp, value: number) => setForm({ ...form, upp: { ...form.upp, [key]: value } });

  // Eine für die Notiz gezogene Karte bricht mit dem Editor ab, sonst bliebe sie offen und
  // unerreichbar stehen: Die App zeigt sie, solange der Editor läuft, extra nicht im Vordergrund.
  const closeCard = () => {
    if (noteCard) game.discardCard();
  };
  const cancel = () => {
    closeCard();
    game.cancelEdit();
  };

  /** Speichert; der Knopf unten steht außerhalb des Formulars und ruft es direkt auf. */
  const save = () => {
    closeCard();
    const { homeworld, primary, secondary, wields, wears, place, role, psi, ...rest } = form;
    const before = editor.input.psionics ?? undefined;
    const talents = psi.trained ? editor.psiTalents.flatMap((t) => (psi.talents[t.id] ? [{ talent: t.id, level: Number(psi.talents[t.id]) }] : [])) : [];
    const psionics = psi.on
      ? {
          tested: before?.tested ?? editor.today,
          rating: Number(psi.rating),
          ...(psi.trained ? { trained: before?.trained ?? editor.today } : {}),
          talents,
          ...(psi.trained && psi.special.trim() && talents.some((t) => t.talent === 'special') ? { special: psi.special.trim() } : {}),
        }
      : before
        ? null
        : undefined;
    game.saveCharacter({
      ...rest,
      ...(psionics === undefined ? {} : { psionics }),
      ...(form.npc ? { role, ...(place ? { place } : {}) } : {}),
      credits: Number(form.credits === '' ? 0 : form.credits),
      skills: form.skills.map((s) => ({ of: s.of, level: Number(s.level) })),
      possessions: form.possessions.map((p) => ({ of: p.of, count: Number(p.count) })),
      ...(homeworld ? { homeworld } : {}),
      ...(primary ? { primary } : {}),
      ...(secondary ? { secondary } : {}),
      ...(wields ? { wields } : {}),
      ...(wears ? { wears } : {}),
      // Den Psi-Schild legt man in der Ausrüstung an und ab; der Editor behält ihn.
      ...(editor.input.shield ? { shield: editor.input.shield } : {}),
    });
  };

  // Eine Detailseite an der Stelle des Bereichs (2026-11-26), kein Dialog mehr: ✕ oder Esc bricht ab,
  // unten nur „Speichern“.
  const title = isNew ? (editor.input.npc ? 'Neuer NSC' : 'Neuer Charakter') : 'Charakter bearbeiten';
  return (
    <div className="screen" role="region" aria-label={title}>
      <DetailPage
        title={title}
        labelled={false}
        onClose={cancel}
        foot={
          <button type="button" className="action gold" onClick={save}>
            Speichern
          </button>
        }
      >
        <Form
          className="sheet-body form"
          id="character-form"
          onSend={save}
        >
          {editor.error && (
            <p className="error" role="alert">
              {editor.error}
            </p>
          )}
          <div className="inline-form">
            <label className="field">
              <span>Name</span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="off" />
            </label>
            <NameFromCard onPick={(name) => setForm((f) => ({ ...f, name }))} />
          </div>
          <label className="field">
            <span>Herkunft</span>
            <input
              value={form.background}
              onChange={(e) => setForm({ ...form, background: e.target.value })}
              placeholder="z. B. Ex-Scout · 4 Terms · 34 Jahre"
            />
          </label>
          <label className="field">
            <span>Heimatwelt</span>
            <select value={form.homeworld} onChange={(e) => setForm({ ...form, homeworld: e.target.value })}>
              <option value="">keine</option>
              {editor.worlds.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.id} · {w.uwp})
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>UPP</legend>
            <div className="upp-inputs">
              {uppFields.map(([key, characteristic]) => (
                <label key={key}>
                  {characteristicLabel[characteristic]}
                  <select value={form.upp[key]} onChange={(e) => setUpp(key, Number(e.target.value))}>
                    {Array.from({ length: 16 }, (_, v) => (
                      <option key={v} value={v}>
                        {hex(v)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Fertigkeiten</legend>
            {form.skills.map((skill, i) => {
              const choice = skills.find((s) => s.id === skill.of);
              const name = choice?.name ?? skill.of;
              return (
                <div key={skill.of} className="skill-row">
                  <span>{name}</span>
                  {choice?.leveled === false ? (
                    <span className="small-label">ohne Stufe</span>
                  ) : (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      aria-label={`Stufe ${name}`}
                      value={skill.level}
                      onChange={(e) => setForm({ ...form, skills: form.skills.map((s, j) => (j === i ? { ...s, level: e.target.value } : s)) })}
                    />
                  )}
                  <button
                    type="button"
                    className="ghost square"
                    aria-label={`${name} entfernen`}
                    onClick={() => setForm({ ...form, skills: form.skills.filter((_, j) => j !== i) })}
                  >
                    <CloseIcon />
                  </button>
                </div>
              );
            })}
            <select
              aria-label="Fertigkeit hinzufügen"
              value=""
              onChange={(e) => e.target.value && setForm({ ...form, skills: [...form.skills, { of: e.target.value, level: '0' }] })}
            >
              <option value="">+ Fertigkeit hinzufügen</option>
              {unused.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </fieldset>
          <fieldset className="psi-editor">
            <legend>Psionik</legend>
            <label className="toggle">
              <input type="checkbox" checked={form.psi.on} onChange={(e) => setForm({ ...form, psi: { ...form.psi, on: e.target.checked } })} />
              <span>Geprüft</span>
            </label>
            {form.psi.on && (
              <>
                <label className="field">
                  <span>PSR</span>
                  <select value={form.psi.rating} onChange={(e) => setForm({ ...form, psi: { ...form.psi, rating: e.target.value } })}>
                    {Array.from({ length: 16 }, (_, v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="toggle">
                  <input type="checkbox" checked={form.psi.trained} onChange={(e) => setForm({ ...form, psi: { ...form.psi, trained: e.target.checked } })} />
                  <span>Trainiert</span>
                </label>
              </>
            )}
            {form.psi.on &&
              form.psi.trained &&
              editor.psiTalents.map((t) => (
                <div key={t.id} className="skill-row">
                  <span>{t.name}</span>
                  <select aria-label={`Stufe ${t.name}`} value={form.psi.talents[t.id] ?? ''} onChange={(e) => setForm({ ...form, psi: { ...form.psi, talents: { ...form.psi.talents, [t.id]: e.target.value } } })}>
                    <option value="">–</option>
                    {Array.from({ length: 15 }, (_, v) => (
                      <option key={v + 1} value={v + 1}>
                        {v + 1}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            {form.psi.on && form.psi.trained && form.psi.talents.special && (
              <label className="field">
                <span>Special: was es kann und woran es gebunden ist</span>
                <textarea rows={2} value={form.psi.special} onChange={(e) => setForm({ ...form, psi: { ...form.psi, special: e.target.value } })} />
              </label>
            )}
          </fieldset>
          <fieldset>
            <legend>Besitz</legend>
            {form.possessions.map((possession, i) => {
              const item = items.find((it) => it.id === possession.of);
              const name = item?.label ?? possession.of;
              return (
                <div key={possession.of} className="skill-row">
                  <span>{name}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    aria-label={`Anzahl ${name}`}
                    disabled={item?.once}
                    value={possession.count}
                    onChange={(e) => setForm({ ...form, possessions: form.possessions.map((p, j) => (j === i ? { ...p, count: e.target.value } : p)) })}
                  />
                  <button
                    type="button"
                    className="ghost square"
                    aria-label={`${name} entfernen`}
                    onClick={() => setForm({ ...form, possessions: form.possessions.filter((_, j) => j !== i) })}
                  >
                    <CloseIcon />
                  </button>
                </div>
              );
            })}
            <select
              aria-label="Gegenstand hinzufügen"
              value=""
              onChange={(e) => e.target.value && setForm({ ...form, possessions: [...form.possessions, { of: e.target.value, count: '1' }] })}
            >
              <option value="">+ Gegenstand hinzufügen</option>
              {(Object.keys(kindNames) as ItemKind[]).map((kind) => (
                <optgroup key={kind} label={kindNames[kind]}>
                  {unowned
                    .filter((i) => i.kind === kind)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </fieldset>
          {(['primary', 'secondary'] as const).map((slot) => (
            <label key={slot} className="field">
              <span>{slot === 'primary' ? 'Primärwaffe' : 'Sekundärwaffe'}</span>
              <select
                value={form[slot]}
                onChange={(e) => {
                  const weapon = e.target.value;
                  // Wer bisher keine Primärwaffe hatte, nimmt die neue gleich in die Hand.
                  const wields = slot === 'primary' && form.primary === '' && form.wields === '' ? weapon : form.wields;
                  setForm({ ...form, [slot]: weapon, wields });
                }}
              >
                <option value="">keine</option>
                {weaponChoices.filter((w) => w.weapon !== form[slot === 'primary' ? 'secondary' : 'primary']).map((w) => (
                  <option key={w.weapon} value={w.weapon}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="field">
            <span>Getragene Rüstung</span>
            <select value={form.wears} onChange={(e) => setForm({ ...form, wears: e.target.value })}>
              <option value="">keine</option>
              {form.possessions.flatMap((p) => {
                const item = items.find((it) => it.id === p.of);
                return item?.armor
                  ? [
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>,
                    ]
                  : [];
              })}
            </select>
          </label>
          <label className="field">
            <span>Ausrüstung</span>
            <textarea value={form.equipment} onChange={(e) => setForm({ ...form, equipment: e.target.value })} />
          </label>
          <label className="field">
            <span>Credits</span>
            <input type="number" inputMode="numeric" step={1} value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} />
          </label>
          <label className="field">
            <span>Notiz</span>
            <textarea ref={noteField} className="note-grow" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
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
          <label className="toggle">
            <input type="checkbox" checked={form.npc ?? false} onChange={(e) => setForm({ ...form, npc: e.target.checked })} />
            <span>
              NSC
              <span className="small-label">Kein Spielercharakter: steht unter Charaktere › NSC, nicht in der Charakterleiste und nicht im Shop.</span>
            </span>
          </label>
          {form.npc && (
            <>
              <label className="field">
                <span>Rolle</span>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as typeof form.role })}>
                  {editor.roles.map((r) => (
                    <option key={r} value={r}>
                      {roleText[r]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Ort</span>
                <select value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })}>
                  <option value="">keiner (reist mit der Gruppe)</option>
                  {editor.worlds.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.id} · {w.uwp})
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {editor.missions.length > 0 && (
            <div className="field-missions">
              <span className="small-label">Missionen ({editor.missions.length})</span>
              <ul className="here-missions">
                {editor.missions.map((m) => (
                  <li key={m.id}>
                    <button type="button" aria-label={`Mission ${m.title} öffnen`} onClick={() => game.editMission(m.id)}>
                      <FlagIcon />
                      <span>
                        {m.title}
                        <small>
                          {m.as} · {missionStateText[m.state]}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!isNew && (
            <label className="toggle">
              <input type="checkbox" checked={form.dead ?? false} onChange={(e) => setForm({ ...form, dead: e.target.checked })} />
              <span>
                Tot
                <span className="small-label">Steht dann unter „Verstorben“ und ist für Proben nicht wählbar. Lässt sich zurücknehmen.</span>
              </span>
            </label>
          )}
          {!isNew && (
            <div className="remove-block">
              {confirmRemove ? (
                <button type="button" className="ghost danger" onClick={() => game.removeCharacter(editor.id!)}>
                  {editor.inLog ? 'Wirklich ausblenden?' : 'Wirklich löschen?'}
                </button>
              ) : (
                <button type="button" className="ghost danger" onClick={() => setConfirmRemove(true)}>
                  {editor.inLog ? 'Ausblenden' : 'Löschen'}
                </button>
              )}
              <span className="small-label">
                {editor.inLog
                  ? `Kommt im Log${editor.missions.length > 0 ? ' oder als Auftraggeber einer Mission' : ''} vor: wird ausgeblendet, nicht gelöscht, und lässt sich wieder einblenden.`
                  : 'Kommt nicht im Log vor: wird gelöscht.'}
              </span>
            </div>
          )}
        </Form>
      </DetailPage>
      {noteCard && (
        <CardSheet
          card={noteCard}
          onConfirm={(text) => {
            if (!text) return;
            setForm((f) => ({ ...f, note: f.note.trim() ? `${f.note}\n${text}` : text }));
          }}
        />
      )}
    </div>
  );
}
