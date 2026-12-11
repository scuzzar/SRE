import { useState } from 'react';
import type { CharacterView, Snapshot, TaskView } from '../../controller';
import { SkillChips, UppRow } from '../characters/CharacterCard';
import { DetailPage } from '../DetailPage';
import { hex, woundStateText } from '../format';
import { useGame } from '../game-context';
import { PencilIcon } from '../icons';
import { UppLine } from './CharacterStrip';

/**
 * Die Detailseite **Probe** (2026-11-27): Sie tritt an die Stelle des Logs bzw. des offenen Bereichs.
 * Alle lebenden Charaktere stehen untereinander, kompakt wie früher die Charakterleiste. Eine
 * Fertigkeit antippen beginnt die Probe (bei einem anderen Charakter holt es ihn nach oben), danach
 * lassen sich Attribute dazuwählen. Gewürfelt wird unten in der Aktionsleiste (`OracleDock`): 2W6
 * oder eine der drei Stufen; danach schließt sich die Seite.
 */
export function TaskPage({ view }: { view: Snapshot }) {
  const game = useGame();
  const characters = view.characters;
  return (
    <DetailPage title="Probe" onClose={() => game.closeTaskPage()}>
      {characters.length === 0 ? (
        <div className="strip-empty task-empty">
          <button type="button" className="add-character" onClick={() => game.newCharacter()}>
            + Charakter anlegen
          </button>
          <button type="button" className="add-character" onClick={() => game.openGeneration()}>
            {view.generationRunning ? 'Erschaffung fortsetzen' : '+ Nach Regeln erschaffen'}
          </button>
        </div>
      ) : (
        <div className="task-cards strip">
          {characters.map((character) => {
            const chosen = character.focus && (character.unskilled?.chosen === true || character.skills.some((s) => s.chosen));
            return (
              <article key={character.id} className={['strip-card', chosen ? 'chosen' : ''].filter(Boolean).join(' ')} aria-label={character.name}>
                <div className="strip-head">
                  <span className="strip-title">
                    <span className="strip-name">{character.name}</span>
                    {character.background && <span className="pc-sub">{character.background}</span>}
                  </span>
                  <button type="button" className="icon-button" aria-label={`${character.name} bearbeiten`} onClick={() => game.editCharacter(character.id)}>
                    <PencilIcon />
                  </button>
                </div>
                {character.state !== 'unhurt' && (
                  <p className={`strip-state state-${character.state}`}>
                    {woundStateText[character.state]} · STR {hex(Math.max(0, character.current.str))} · DEX {hex(Math.max(0, character.current.dex))} · END {hex(Math.max(0, character.current.end))}
                  </p>
                )}
                {/* Die Attribute als Zeile; Kästchen zum Dazuwählen erst, wenn für die Probe eine Fertigkeit gewählt ist. */}
                {chosen ? <UppRow character={character} interactive /> : <UppLine character={character} />}
                <SkillChips character={character} interactive />
                {character.psi && character.psi.points !== undefined && <PsiChips character={character} task={character.focus ? view.task?.psi : undefined} />}
              </article>
            );
          })}
        </div>
      )}
    </DetailPage>
  );
}

/**
 * Psionik in der Probe (2026-12-10b): die Zeile mit den Punkten von heute und den Tätigkeiten als Chips;
 * was Stufe oder Psi-Stärke nicht erlauben, ist ausgegraut, ein Tipp nennt den Grund. Erst mit einer
 * gewählten Tätigkeit folgen die Reichweiten mit ihren Kosten, bei Punkten je Punkt die Zahl.
 */
function PsiChips({ character, task }: { character: CharacterView; task: TaskView['psi'] }) {
  const game = useGame();
  const psi = character.psi!;
  const [reason, setReason] = useState<string | undefined>(undefined);
  return (
    <div className="psi-probe">
      <p className="psi-head">
        Psionik · <span className="psi-points">{psi.points}</span> von {psi.strength} Punkten
      </p>
      {reason && <p className="combat-hint">{reason}</p>}
      <div className="chips" role="group" aria-label="Psionische Tätigkeit">
        {psi.abilities.map((a) => (
          <button
            key={a.id}
            type="button"
            className={a.blocker ? 'blocked' : undefined}
            aria-pressed={a.chosen}
            aria-disabled={a.blocker !== undefined}
            onClick={() => {
              if (a.blocker) return setReason(a.blocker);
              setReason(undefined);
              if (character.focus) game.choosePsiAbility(a.id);
              else game.choosePsiAbilityOf(character.id, a.id);
            }}
          >
            {a.name}
          </button>
        ))}
      </div>
      {task && task.ranges.length > 0 && (
        <>
          <p className="psi-head">Reichweite</p>
          <div className="chips" role="radiogroup" aria-label="Reichweite">
            {task.ranges.map((r) => (
              <button key={r.range} type="button" role="radio" aria-checked={r.chosen} onClick={() => game.choosePsiRange(r.range)}>
                {r.label} <span className="mono">{r.cost}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {task?.pointChoice && (
        <>
          <p className="psi-head">Punkte</p>
          <div className="chips" role="radiogroup" aria-label="Punkte">
            {Array.from({ length: task.pointChoice.max }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={task.pointChoice!.value === n} onClick={() => game.setPsiPoints(n)}>
                {n}
              </button>
            ))}
          </div>
        </>
      )}
      {task?.throwable && (
        <div className="chips" role="group" aria-label="Wurfkraft">
          <button type="button" aria-pressed={task.thrown} onClick={() => game.togglePsiThrow()}>
            werfen (doppelt)
          </button>
        </div>
      )}
    </div>
  );
}
