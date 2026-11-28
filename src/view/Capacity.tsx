import type { CapacityTile } from '../controller';

/**
 * Der **Kapazitätskopf** (GUI-Handbuch *Handel: Markt und Aufträge*): die Reihe Kacheln oben auf einer
 * Detailseite mit dem, was gerade frei ist – im Handel rechnet sie vorher → nachher, was anzunehmen
 * ist, in der Werft steht nur der Stand (2026-11-28: ein Kauf gilt dort sofort). Wird es knapp, steht
 * die Zahl rot (`short`). Zwei Kacheln nebeneinander wie sonst auch; eine allein bleibt links stehen.
 */
export function Capacity({ tiles }: { tiles: readonly CapacityTile[] }) {
  return (
    <div className="card-grid cols-2 trade-capacity" role="group" aria-label="Kapazität">
      {tiles.map((t) => (
        <div key={t.label} className="tile">
          <span className="tile-label">{t.label}</span>
          <span className={`tile-text mono${t.short ? ' negative' : ''}`}>
            {t.after === undefined ? (
              t.before
            ) : (
              <>
                <span className="muted">{t.before} →</span> {t.after}
              </>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
