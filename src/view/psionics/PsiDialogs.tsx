import { useState } from 'react';
import type { PsiTalentId } from '../../model';
import type { PsiView } from '../../controller';
import { useGame } from '../game-context';
import { CloseIcon } from '../icons';
import { haptic } from '../haptics';

/**
 * Psionik (2026-12-10b): der Kurzdialog am Feld der Zweigstelle (wen prüfen, wer trainiert) und der
 * Trainingsdialog. Was die Knöpfe bewirken, entscheidet der Controller; die Wahl im Dialog ist Darstellung.
 */
export function PsiDialogs({ psi, covered }: { psi: PsiView; /** Die Würfelbühne steht darüber: Der Dialog bleibt stehen, ist aber still. */ covered: boolean }) {
  if (psi.training) return <TrainingDialog training={psi.training} covered={covered} />;
  if (covered) return null;
  if (psi.choose) return <ChooseSheet choose={psi.choose} />;
  return null;
}

function ChooseSheet({ choose }: { choose: NonNullable<PsiView['choose']> }) {
  const game = useGame();
  const [pick, setPick] = useState(choose.choices[0]?.id);
  const [age, setAge] = useState('');
  const chosen = choose.choices.find((c) => c.id === pick);
  const ageNumber = Number(age);
  const ageMissing = chosen?.needsAge === true && (age.trim() === '' || !Number.isInteger(ageNumber));
  const go = () => {
    if (!chosen) return;
    haptic('shake');
    if (choose.kind === 'test') game.testPsi(chosen.id, chosen.needsAge ? ageNumber : undefined);
    else game.openPsiTraining(chosen.id);
  };
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && game.closePsi()}>
      <section className="sheet note-sheet psi-choose" role="dialog" aria-modal="true" aria-labelledby="psi-choose-title">
        <div className="sheet-head centered">
          <h2 id="psi-choose-title">{choose.title}</h2>
        </div>
        <div className="sheet-body">
          <p className="muted psi-note">{choose.note}</p>
          <div className="psi-choices" role="radiogroup" aria-label={choose.title}>
            {choose.choices.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={c.id === pick} className={c.id === pick ? 'psi-choice chosen' : 'psi-choice'} onClick={() => setPick(c.id)}>
                <span>{c.name}</span>
                <span className="muted">{c.detail}</span>
              </button>
            ))}
          </div>
          {chosen?.needsAge && (
            <label className="field">
              <span>Alter von {chosen.name} (Terms = (Alter − 18) ÷ 4)</span>
              <input inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} />
            </label>
          )}
          {choose.error && <p className="combat-hint">{choose.error}</p>}
        </div>
        <div className="sheet-foot">
          <button type="button" className="ghost" data-escape onClick={() => game.closePsi()}>
            Abbrechen
          </button>
          <span className="grow" />
          <button type="button" className="primary" disabled={!chosen || ageMissing} onClick={go}>
            {choose.kind === 'test' ? 'Prüfen' : 'Weiter'}
          </button>
        </div>
      </section>
    </div>
  );
}

const signed = (x: number) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '±0');

function TrainingDialog({ training, covered }: { training: NonNullable<PsiView['training']>; covered: boolean }) {
  const game = useGame();
  const missing = training.talents.filter((t) => t.done === undefined);
  const [pick, setPick] = useState<PsiTalentId | undefined>(undefined);
  const chosen = missing.find((t) => t.id === pick);
  const done = training.talents.filter((t) => t.done !== undefined);
  return (
    <div className="overlay" inert={covered}>
      <section className="sheet psi-training" role="dialog" aria-modal={!covered} aria-labelledby="psi-training-title">
        <div className="sheet-head centered">
          <h2 id="psi-training-title">Training · {training.name}</h2>
          <span className="header-right">
            <button data-escape type="button" className="icon-button" aria-label={training.booked && !training.finished ? 'Später weiter' : 'Schließen'} onClick={() => game.closePsi()}>
              <CloseIcon />
            </button>
          </span>
        </div>
        <div className="sheet-body">
          {!training.booked && (
            <>
              <p className="muted psi-note">Psi-Stärke {training.strength} · vier Monate am Institut, dann je Talent ein Wurf: der erste mit DM −1, der sechste mit −6. Wer Teleportation will, nimmt sie zuerst.</p>
              <ul className="psi-talents">
                {training.talents.map((t) => (
                  <li key={t.id} className="psi-talent">
                    <span>{t.name}</span>
                    <span className="mono">{t.target}+</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {training.booked && done.length > 0 && (
            <ul className="psi-talents">
              {done.map((t) => (
                <li key={t.id} className={t.done!.won ? 'psi-talent won' : 'psi-talent lost'}>
                  <span>{t.name}</span>
                  <span className="mono">
                    {t.target}+ · {t.done!.thrown}
                  </span>
                  <strong>{t.done!.won ? 'gewonnen' : 'nicht'}</strong>
                </li>
              ))}
            </ul>
          )}
          {training.booked && !training.finished && (
            <>
              <h4 className="section-title">Nächster Wurf · DM {signed(training.nextDm)}</h4>
              <div className="psi-choices" role="radiogroup" aria-label="Talent wählen">
                {missing.map((t) => (
                  <button key={t.id} type="button" role="radio" aria-checked={t.id === pick} className={t.id === pick ? 'psi-choice chosen' : 'psi-choice'} onClick={() => setPick(t.id)}>
                    <span>{t.name}</span>
                    <span className="mono muted">
                      {t.target}+ · DM {signed(training.nextDm)}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {training.finished && <p className="psi-summary">{training.won.length > 0 ? `Gewonnen: ${training.won.join(', ')}` : 'Kein Talent gewonnen.'}</p>}
          {training.error && <p className="combat-hint">{training.error}</p>}
          {!training.booked && training.bookBlocker && <p className="combat-hint">{training.bookBlocker}</p>}
        </div>
        <div className="sheet-foot">
          <span className="grow" />
          {!training.booked && (
            <button type="button" className="primary" disabled={training.bookBlocker !== undefined} onClick={() => game.bookPsiTraining()}>
              {training.bookLabel}
            </button>
          )}
          {training.booked && !training.finished && (
            <button
              type="button"
              className="primary"
              disabled={!chosen}
              onClick={() => {
                if (!chosen) return;
                haptic('shake');
                game.rollPsiTalent(chosen.id);
                setPick(undefined);
              }}
            >
              {chosen ? `Würfeln · ${chosen.name} ${chosen.target}+ DM ${signed(training.nextDm)}` : 'Erst ein Talent wählen'}
            </button>
          )}
          {training.finished && (
            <button type="button" className="primary" onClick={() => game.closePsi()}>
              Fertig
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
