import { useState } from 'react';
import type { HoldView } from '../../controller';
import { useGame } from '../game-context';
import { haptic } from '../haptics';

/**
 * Detailseite Laderaum im Bereich Schiff (Tipp auf die Kachel Fracht, 2026-11-27): die Ladungen an Bord
 * mit Herkunft und Ziel und der Postvertrag. „Über Bord“ geht erst beim zweiten Tippen, wie Löschen sonst auch.
 */
export function HoldTab({ hold, error }: { hold: HoldView | undefined; error: string | undefined }) {
  const game = useGame();
  const [arming, setArming] = useState<string | undefined>(undefined);
  if (hold === undefined) return null;
  return (
    <div className="trade-hold">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className={hold.used > hold.capacity ? 'trade-hold-sum mono over' : 'trade-hold-sum mono'}>
        {hold.used.toLocaleString('de-DE')} / {hold.capacity.toLocaleString('de-DE')} t belegt{hold.used > hold.capacity ? ' · überladen' : ''}
      </p>
      <h2 className="section-title">Ladungen</h2>
      {hold.lots.length === 0 && <p className="log-empty">Der Laderaum ist leer. Ware gibt es am Markt einer Stadt, Fracht und Botschaften an einer Welt im Subsektor.</p>}
      <ul className="trade-list">
        {hold.lots.map((lot) => (
          <li key={lot.id} className="trade-row">
            <span className="trade-row-main">
              <b>{lot.label}</b>
              <span className="muted">{lot.detail}</span>
            </span>
            <button
              type="button"
              className="ghost compact danger"
              onClick={() => {
                if (arming !== lot.id) return setArming(lot.id);
                haptic('pick');
                setArming(undefined);
                game.jettisonCargo(lot.id);
              }}
            >
              {arming === lot.id ? 'Wirklich?' : 'Über Bord'}
            </button>
          </li>
        ))}
      </ul>
      <h2 className="section-title">Gepäck und Zurückgelassenes</h2>
      <p className="muted trade-note">
        {hold.stowage.toLocaleString('de-DE')} t im Laderaum; 0,5 t kommen in die Kabine.{hold.groupAboard ? ' Das Gepäck der Gruppe zählt mit, solange sie beim Schiff ist.' : ''}
      </p>
      {hold.stowed.length > 0 && (
        <ul className="trade-list">
          {hold.stowed.map((s) => (
            <li key={s.key} className="trade-row">
              <span className="trade-row-main">
                <b>
                  {s.count > 1 ? `${s.count} × ` : ''}
                  {s.label}
                </b>
                <span className="muted">zurückgelassen im Schiff</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <h2 className="section-title">Postvertrag</h2>
      <p className="muted trade-note">5 t Laderaum fest reserviert; je Sprung Cr 25.000, wenn das Schiff bewaffnet ist und ein Gunner auf Posten steht.</p>
      <button type="button" className={hold.mailContract ? 'ghost' : 'primary'} disabled={hold.mailBlocker !== undefined} title={hold.mailBlocker} onClick={() => game.toggleMailContract()}>
        {hold.mailContract ? 'Postvertrag kündigen' : 'Postvertrag schließen'}
      </button>
      {/* Der Sperr-Grund steht sichtbar unter dem Knopf (QoL 2026-12-01): im Titel ist er auf dem Smartphone unsichtbar. */}
      {hold.mailBlocker !== undefined && <p className="combat-hint">{hold.mailBlocker}</p>}
    </div>
  );
}

/**
 * Detailseite Kabinen (Tipp auf die Kachel Kabinen, 2026-11-27): wer in den Kabinen und Niedrigbetten
 * ist – die Gruppe und die Fahrgäste je Ziel und Klasse.
 */
export function CabinsList({ hold }: { hold: HoldView | undefined }) {
  if (hold === undefined) return null;
  const c = hold.cabins;
  return (
    <div className="trade-hold">
      <p className="trade-hold-sum mono">
        Kabinen {c.used} / {c.staterooms} · Niedrigbetten {c.usedLow} / {c.lowBerths}
      </p>
      <h2 className="section-title">Gruppe</h2>
      <ul className="trade-list">
        <li className="trade-row">
          <span className="trade-row-main">
            <b>{c.group.join(', ') || 'niemand'}</b>
            <span className="muted">
              {c.groupCabins} {c.groupCabins === 1 ? 'Kabine' : 'Kabinen'}
              {c.group.length > c.groupCabins ? ', zur Not zu zweit' : ''}
            </span>
          </span>
        </li>
      </ul>
      <h2 className="section-title">Fahrgäste</h2>
      {hold.fares.length === 0 && <p className="log-empty">Keine Fahrgäste an Bord. Passagiere gibt es an einer Welt im Subsektor.</p>}
      <ul className="trade-list">
        {hold.fares.map((f) => (
          <li key={f.id} className="trade-row">
            <span className="trade-row-main">
              <b>{f.label}</b>
              <span className="muted">{f.detail} · zahlen bei Ankunft</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
