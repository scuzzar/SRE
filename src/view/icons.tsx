import type { ReactNode } from 'react';

// Icons aus dem UI-Entwurf, als Komponenten.

const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;

export function DiceIcon() {
  return (
    <svg {...base}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function CardIcon() {
  return (
    <svg {...base} strokeLinejoin="round">
      <rect x="6" y="3" width="13" height="17" rx="1.5" />
      <path d="M4 7v12.5A1.5 1.5 0 0 0 5.5 21H15" />
    </svg>
  );
}

export function OracleIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" />
    </svg>
  );
}

export function PersonIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinecap="round">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </svg>
  );
}

/** Eine Visitenkarte mit Person, für die NSC (Kontakte der Gruppe). */
export function PeopleIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="10.5" r="2.2" />
      <path d="M5.8 16c.5-1.7 1.7-2.6 3.2-2.6s2.7.9 3.2 2.6" />
      <path d="M14.5 10h3.5M14.5 13.5h3.5" />
    </svg>
  );
}

/** Eine Einkaufstasche, für den Shop. */
export function ShopIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinejoin="round" strokeLinecap="round">
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 10V6.5a3 3 0 0 1 6 0V10" />
    </svg>
  );
}

/** Ein Fadenkreuz, für den Kampf. */
export function CombatIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinecap="round">
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" />
    </svg>
  );
}

/** Zwei Gestalten, für die Begegnung. */
export function EncounterIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinecap="round">
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
      <circle cx="16.5" cy="9" r="2.4" />
      <path d="M16 14c2.4 0 4.1 1.5 4.6 4.2" />
    </svg>
  );
}

/** Ein Hexfeld mit einer Welt darin, für den Subsektor. */
/** Das Log: Zeilen wie in einem Verlauf. */
export function LogIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinecap="round">
      <path d="M8 6.5h12M8 12h12M8 17.5h8" />
      <circle cx="4" cy="6.5" r="1" fill="currentColor" />
      <circle cx="4" cy="12" r="1" fill="currentColor" />
      <circle cx="4" cy="17.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function SectorIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinejoin="round">
      <path d="M7.5 4h9l4.5 8-4.5 8h-9L3 12z" />
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
    </svg>
  );
}

export function InfoIcon() {
  return (
    <svg {...base} strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <circle cx="12" cy="7.5" r="0.6" fill="currentColor" />
    </svg>
  );
}

export function MenuIcon() {
  return (
    <svg {...base} strokeLinecap="round">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg {...base} strokeWidth={2} strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/** Ein Zickzack wie ↯ an der Karte: ausweichen. */
export function EvadeIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3l-6 8h7l-6 10" />
    </svg>
  );
}

/** Zwei Balken wie Pause: aussetzen. */
export function SkipIcon() {
  return (
    <svg {...base} strokeLinecap="round">
      <path d="M9 6v12M15 6v12" />
    </svg>
  );
}

/** Eine Kugel mit Gitter: der Globus einer Welt. */
export function GlobeIcon() {
  return (
    <svg {...base} strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18M4.5 7.2h15M4.5 16.8h15" />
    </svg>
  );
}

/** Ein Stern mit zwei Bahnen: die Systemkarte (Knopf der Zoomstufe, 2026-12-07). */
export function SystemIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinecap="round">
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      <ellipse cx="12" cy="12" rx="6" ry="6" opacity="0.8" />
      <ellipse cx="12" cy="12" rx="10" ry="10" opacity="0.55" />
      <circle cx="18" cy="12" r="1.4" fill="currentColor" />
      <circle cx="5" cy="17" r="1.2" fill="currentColor" />
    </svg>
  );
}

/** Zur Gruppe: ein Fadenkreuz wie der Knopf „Mein Standort“ im Navi. */
export function LocateIcon() {
  return (
    <svg {...base} strokeWidth={2} strokeLinecap="round">
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
    </svg>
  );
}

/** Eine gestrichelte Route vom Punkt zur Nadel: zum angetippten Feld fahren. */
export function RouteIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5.5" cy="18.5" r="2" />
      <path d="M8 18.5h5.5a3 3 0 0 0 0-6h-3a3 3 0 0 1 0-6H13" strokeDasharray="2 2.6" />
      <path d="M18 11c-2-2.1-3.2-3.7-3.2-5.1a3.2 3.2 0 0 1 6.4 0c0 1.4-1.2 3-3.2 5.1z" />
      <circle cx="18" cy="5.9" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Eine Kartennadel: die Gruppe auf das angetippte Feld setzen. */
export function PinIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21.5c-4.2-4.4-6.3-7.7-6.3-10.5a6.3 6.3 0 0 1 12.6 0c0 2.8-2.1 6.1-6.3 10.5z" />
      <circle cx="12" cy="11" r="2.3" />
    </svg>
  );
}

/** Eine Person mit Kartennadel: einen NSC auf das angetippte Feld holen. */
export function NpcPinIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9.5" cy="7.5" r="3.2" />
      <path d="M3.5 20c.7-3.4 3.1-5.3 6-5.3 1.2 0 2.3.3 3.2.9" />
      <path d="M18 21.5c-2.1-2.2-3.2-3.9-3.2-5.3a3.2 3.2 0 0 1 6.4 0c0 1.4-1.1 3.1-3.2 5.3z" />
    </svg>
  );
}

/** Eine Pfote: Tierbegegnung. */
export function PawIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 12.5c-2.6 0-5 2.6-5 5 0 1.6 1.2 2.5 2.6 2.5 1 0 1.6-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.9 2.6-2.5 0-2.4-2.4-5-5-5z" />
      <ellipse cx="8" cy="7.5" rx="1.6" ry="2.2" />
      <ellipse cx="16" cy="7.5" rx="1.6" ry="2.2" />
      <ellipse cx="4.6" cy="11.5" rx="1.4" ry="1.9" />
      <ellipse cx="19.4" cy="11.5" rx="1.4" ry="1.9" />
    </svg>
  );
}

/** Eine Aktentasche: der Patron, ein Auftraggeber. */
export function BriefcaseIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="7.5" width="18" height="12" rx="2" />
      <path d="M9 7.5V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2M3 12.5h18" />
    </svg>
  );
}

/** Eine Fahne: eine Mission (Bereich, Ort auf der Karte, Handlungsfaden). */
export function FlagIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5.5 21V3.5" />
      <path d="M5.5 4h12l-2.6 4.2 2.6 4.3h-12" />
    </svg>
  );
}

/** Eine Fahne für die Navigationsleiste, so groß wie die anderen Symbole dort. */
export function MissionsIcon() {
  return (
    <svg {...base} width={22} height={22} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5.5 21V3.5" />
      <path d="M5.5 4h12l-2.6 4.2 2.6 4.3h-12" />
    </svg>
  );
}

/** Eine Sprechblase: ein Gerücht. */
export function RumorIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5.5h16v10H11l-4.5 3.5v-3.5H4z" />
      <path d="M8 9.5h8M8 12.5h5" />
    </svg>
  );
}

/** Ein Wappenschild mit Stern: die Polizei. */
export function BadgeIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z" />
      <path d="M12 8.5l1.1 2.2 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z" />
    </svg>
  );
}

/** Eine Uhr: Tage vergehen lassen. */
export function ClockIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

/** Ein Kalenderblatt: die Woche beenden. */
export function CalendarIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4M14.5 15.5l2 2 3.5-4" />
    </svg>
  );
}

/** Plus: eine zugeklappte Tafel der Karte aufklappen. */
export function PlusIcon() {
  return (
    <svg {...base} width={18} height={18} strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon() {
  return (
    <svg {...base} width={18} height={18} strokeLinecap="round">
      <path d="M5 12h14" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg {...base} width={30} height={30} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

const senses: Record<string, { label: string; path: ReactNode }> = {
  hear: {
    label: 'Hören',
    path: (
      <>
        <path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-5.5 1.6" />
        <path d="M10 9a2 2 0 0 1 4 0" />
      </>
    ),
  },
  see: {
    label: 'Sehen',
    path: (
      <>
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
        <circle cx="12" cy="12" r="2.8" />
      </>
    ),
  },
  feel: {
    label: 'Fühlen',
    path: (
      <>
        <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11" />
        <path d="M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6" />
        <path d="M14 10.5V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4 15.5a1.5 1.5 0 0 1 2.3-1.9L8 15.5" />
      </>
    ),
  },
  smell: {
    label: 'Riechen',
    path: (
      <>
        <path d="M12 3c-1 4-4 9-4 12a4 4 0 0 0 8 0" />
        <path d="M9 17.5c-1.5.5-3 .2-3-1.2" />
        <path d="M15 17.5c1.5.5 3 .2 3-1.2" />
      </>
    ),
  },
};

/** Die Felder mit Mythics Tabellen (Sounds, Smells) zeigen dieselben Icons wie Hören und Riechen. */
const senseAliases: Record<string, string> = { sounds: 'hear', smells: 'smell' };

/** Icon für einen Sinn; `sense` ist der letzte Teil der Feld-Id (hear, see, feel, smell, sounds, smells). */
export function LightbulbIcon() {
  return (
    <svg {...base} width={16} height={16} strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" />
    </svg>
  );
}

/** Das Schiff für die Navigationsleiste: ein Raumschiff von oben, wie im Mock gezeichnet. */
export function ShipIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2.5c2.8 2.8 4.2 6.8 4.2 11.2L12 19l-4.2-5.3C7.8 9.3 9.2 5.3 12 2.5z" />
      <path d="M8.1 10.7 4 14.2v3.3l4.3-2.4M15.9 10.7 20 14.2v3.3l-4.3-2.4" />
    </svg>
  );
}

/** Der Tropfen für Treibstoff. */
export function DropIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3s6 6.6 6 10.6a6 6 0 0 1-12 0C6 9.6 12 3 12 3z" />
    </svg>
  );
}

export function PencilIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5 4 20z" />
      <path d="M13.5 7l3 3" />
    </svg>
  );
}

/** Eine kleine Tastatur: der Umschalter von Schreibfläche auf Tippfeld (2026-12-03). */
export function KeyboardHintIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="7" width="18" height="11" rx="2" />
      <path d="M7 11h.01M11 11h.01M15 11h.01M8 14.5h8" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
    </svg>
  );
}

export function DownloadIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />
    </svg>
  );
}

export function UploadIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15.5V4.5M7.5 9L12 4.5 16.5 9M5 19.5h14" />
    </svg>
  );
}

export function ChevronDownIcon() {
  return (
    <svg {...base} width={16} height={16} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9.5l6 6 6-6" />
    </svg>
  );
}

export function SenseIcon({ sense }: { sense: string }) {
  const icon = senses[senseAliases[sense] ?? sense];
  if (!icon) return null;
  return (
    <svg {...base} width={18} height={18} strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={icon.label} aria-hidden={undefined}>
      {icon.path}
    </svg>
  );
}

export function ExpandIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}

export function ShrinkIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    </svg>
  );
}

export function ExternalIcon() {
  return (
    <svg {...base} width={16} height={16} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

/** Ecken eines Sechsecks mit Spitze oben, als `points` für `<polygon>`. */
function hexPoints(r: number): string {
  return [-90, -30, 30, 90, 150, 210]
    .map((deg) => `${(60 + r * Math.cos((deg * Math.PI) / 180)).toFixed(2)},${(60 + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`)
    .join(' ');
}

/**
 * Das Emblem der App: roter Balken und Würfel mit zwei Augen in einem Sechseck wie auf einer
 * Traveller-Sektorkarte, umkreist von einer Kursanzeige und einer Umlaufbahn. Steht auf dem Rücken der
 * Inspirationskarte und ist das App-Icon (public/icon.svg; vereinfacht als public/favicon.svg).
 */
export function Emblem({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <polygon points={hexPoints(54)} fill="var(--emblem-feld)" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points={hexPoints(47)} stroke="var(--accent)" strokeOpacity="0.35" />
      <circle cx="60" cy="60" r="35" stroke="var(--text)" strokeOpacity="0.18" />
      {Array.from({ length: 24 }, (_, i) => (
        <line
          key={i}
          x1="60"
          y1={i % 6 === 0 ? 21 : 23}
          x2="60"
          y2="27"
          stroke="var(--text)"
          strokeOpacity={i % 6 === 0 ? 0.7 : 0.3}
          strokeWidth={i % 6 === 0 ? 1.6 : 1}
          transform={`rotate(${i * 15} 60 60)`}
        />
      ))}
      <g transform="rotate(-24 60 60)">
        <ellipse cx="60" cy="60" rx="44" ry="13" stroke="var(--accent)" strokeOpacity="0.85" strokeWidth="1.4" />
        <circle cx="18.7" cy="55.2" r="3" fill="var(--text)" />
      </g>
      <rect x="39" y="40" width="7" height="40" fill="var(--accent)" />
      <rect x="51" y="45" width="30" height="30" rx="5" fill="var(--emblem-feld)" stroke="var(--text)" strokeWidth="3.2" />
      <circle cx="58.5" cy="52.5" r="2.7" fill="var(--text)" />
      <circle cx="73.5" cy="67.5" r="2.7" fill="var(--text)" />
    </svg>
  );
}

/** Psionik (2026-12-10b): ein Ψ, für „PI suchen“, Prüfen und Training. */
export function PsiIcon() {
  return (
    <svg {...base} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3.5v17" />
      <path d="M8.5 20.5h7" />
      <path d="M5.5 6.5v2.5a6.5 6.5 0 0 0 13 0V6.5" />
    </svg>
  );
}
