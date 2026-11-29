/** Eine Kachel im Reisedialog: Etikett, Wert und wahlweise eine Zeile darunter. */
export interface JourneyTile {
  readonly label: string;
  readonly text: string;
  readonly sub?: string | undefined;
  /** Wird es knapp (Treibstoff, Kasse), steht der Wert rot. */
  readonly negative?: boolean;
}

/**
 * Die Eckdaten einer Reise als Kacheln, zwei nebeneinander (GUI-Handbuch, *Karten, Kacheln und
 * Listen*; QoL 2026-11-29): Dauer und Ankunft, Kosten bzw. Treibstoff und Kabinen.
 */
export function JourneyTiles({ tiles, label }: { tiles: readonly JourneyTile[]; label: string }) {
  return (
    <div className="journey-tiles" role="group" aria-label={label}>
      {tiles.map((t) => (
        <div key={t.label} className="tile">
          <span className="tile-label">{t.label}</span>
          <span className={t.negative ? 'tile-text negative' : 'tile-text'}>{t.text}</span>
          {t.sub && <span className="tile-sub">{t.sub}</span>}
        </div>
      ))}
    </div>
  );
}
