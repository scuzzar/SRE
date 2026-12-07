import { useEffect } from 'react';
import type { LiftoffView } from '../../controller';
import { useGame } from '../game-context';
import { worldImageUrl } from '../sector/world-icon';

/** So lange zeigt die Startbühne den Abflug, in ms (GUI-Handbuch: Animationen unter zwei Sekunden). */
const LIFTOFF_MS = 1800;

/**
 * Die Startbühne (Owner, 7. Dezember 2026, 2026-12-07j; GUI-Handbuch *Startbühne*): Verlässt die Gruppe
 * den Planeten, steigt ihr Schiff vor der Kugel der Welt auf und verschwindet nach oben. Ein Tipp oder Esc
 * überspringt sie, nach 1,8 Sekunden schließt sie von selbst; mit „Bewegung reduzieren“ erscheint sie nicht.
 */
export function LiftoffStage({ liftoff }: { liftoff: LiftoffView }) {
  const game = useGame();
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      game.closeLiftoff();
      return;
    }
    const timer = window.setTimeout(() => game.closeLiftoff(), LIFTOFF_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') game.closeLiftoff();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [game, liftoff.id]);
  return (
    <div className="liftoff-stage" role="status" aria-label={`${liftoff.title} · ${liftoff.sub}`} onPointerDown={() => game.closeLiftoff()}>
      {liftoff.look && <img className="liftoff-world" src={worldImageUrl(liftoff.look, 512, { orbits: false })} alt="" />}
      <svg className="liftoff-ship" viewBox="-20 -34 40 76" aria-hidden="true">
        <path className="liftoff-flame" d="M-6 14 L0 40 L6 14 Z" />
        <path className="liftoff-hull" d="M0 -32 L12 14 L0 8 L-12 14 Z" />
      </svg>
      <div className="liftoff-text">
        <strong>{liftoff.title}</strong>
        <span>{liftoff.sub}</span>
      </div>
    </div>
  );
}
