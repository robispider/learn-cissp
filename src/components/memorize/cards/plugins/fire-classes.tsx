/**
 * Plugin: fire-classes — visual, animated & interactive US (NFPA 10) fire classes and suppression agents.
 *
 * View:
 *   - Staged animation walking through Classes A, B, C, D, K with official NFPA pictograms,
 *     animated fire scenes, live suppression agent discharge, and "Why not water?" hazard simulation.
 *   - Fire tetrahedron & CISSP exam-critical callouts (Clean agents vs. banned Halon, CO2 asphyxiation,
 *     Dry Powder vs. Dry Chemical).
 *
 * Recall (interactive practice):
 *   - Stage 1: Identify the US Fire Class (NFPA symbol) from animated facility fire scenarios.
 *   - Stage 2: Grab the safe extinguisher and discharge it on all 5 classes (A, B, C, D, K),
 *     with live suppression or hazard feedback animations.
 *
 * props (all optional):
 *   rounds?: number   total interactive practice rounds (default 8: 3 class IDs + 5 extinguisher drills)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Droplets,
  Flame,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react';
import { shuffle, type PluginViewProps, type RecallGameProps } from '../types';
import {
  choiceBtn,
  choiceDim,
  choiceIdle,
  choiceRight,
  choiceWrong,
  GameHeader,
  PlaybackBar,
  useShake,
  useStagger,
} from '../ui';

type FireClassId = 'A' | 'B' | 'C' | 'D' | 'K';
type SceneState = 'burning' | 'extinguished' | 'hazard';

interface FireClassSpec {
  id: FireClassId;
  name: string;
  mnemonicWord: string;
  shapeName: string;
  fuelShort: string;
  fuels: string;
  agents: string[];
  primaryAgent: string;
  mechanism: string;
  removesElement: 'Heat' | 'Oxygen' | 'Chemical Reaction' | 'Oxygen & Heat';
  extinguishSummary: string;
  waterHazard: string | null;
  waterHazardShort: string | null;
  neverUse: string;
  sprayColor: string;
  mistColor: string;
  accentText: string;
  softBox: string;
  activeRing: string;
  pillBg: string;
}

const FIRE_CLASSES: FireClassSpec[] = [
  {
    id: 'A',
    name: 'Common Combustibles',
    mnemonicWord: 'Ash',
    shapeName: 'Green triangle',
    fuelShort: 'Paper, wood, cloth, trash',
    fuels: 'Wood, paper, cardboard, textiles, ordinary office trash',
    agents: ['Water', 'Foam', 'Dry Chemical (ABC)'],
    primaryAgent: 'Water / Foam',
    mechanism: 'Cooling — removes Heat',
    removesElement: 'Heat',
    extinguishSummary: 'Water cools burning solid fuel below its ignition point.',
    waterHazard: null,
    waterHazardShort: null,
    neverUse: 'Safe with water (unless live electrical gear is nearby)',
    sprayColor: '#38bdf8',
    mistColor: '#bae6fd',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    softBox: 'border-emerald-500/35 bg-emerald-500/10',
    activeRing: 'ring-emerald-500',
    pillBg: 'bg-emerald-500',
  },
  {
    id: 'B',
    name: 'Flammable Liquids & Gases',
    mnemonicWord: 'Boil',
    shapeName: 'Red square',
    fuelShort: 'Gasoline, diesel, oil, solvents',
    fuels: 'Gasoline, diesel generator fuel, oil, paint, propane, solvents',
    agents: ['CO₂', 'Foam', 'Dry Chemical (BC/ABC)'],
    primaryAgent: 'CO₂ / Foam',
    mechanism: 'Smothering — removes Oxygen',
    removesElement: 'Oxygen',
    extinguishSummary: 'Foam or CO₂ blankets the liquid surface and starves oxygen.',
    waterHazard: 'Water is denser than oil/fuel — it sinks under burning liquid and spreads the fire across the floor!',
    waterHazardShort: 'SPREADS BURNING FUEL!',
    neverUse: 'Never use water (spreads burning liquid)',
    sprayColor: '#e2e8f0',
    mistColor: '#f1f5f9',
    accentText: 'text-rose-600 dark:text-rose-400',
    softBox: 'border-rose-500/35 bg-rose-500/10',
    activeRing: 'ring-rose-500',
    pillBg: 'bg-rose-500',
  },
  {
    id: 'C',
    name: 'Energized Electrical',
    mnemonicWord: 'Current',
    shapeName: 'Blue circle',
    fuelShort: 'Server racks, UPS, live wiring',
    fuels: 'Live server racks, PDUs, UPS battery cabinets, circuit breakers, transformers',
    agents: ['Clean Agents (FM-200, Novec 1230)', 'CO₂', 'Inergen'],
    primaryAgent: 'Clean Agent / CO₂',
    mechanism: 'Non-conductive cooling & chemical inhibition',
    removesElement: 'Chemical Reaction',
    extinguishSummary: 'Clean agents (FM-200, Novec 1230) suppress server fires with zero conductivity or residue.',
    waterHazard: 'Water conducts electricity — spraying live Class C equipment causes lethal electrocution!',
    waterHazardShort: 'ELECTROCUTION HAZARD!',
    neverUse: 'Never use water or foam (electrocution); Halon is banned',
    sprayColor: '#2dd4bf',
    mistColor: '#99f6e4',
    accentText: 'text-sky-600 dark:text-sky-400',
    softBox: 'border-sky-500/35 bg-sky-500/10',
    activeRing: 'ring-sky-500',
    pillBg: 'bg-sky-500',
  },
  {
    id: 'D',
    name: 'Combustible Metals',
    mnemonicWord: 'Dazzling metals',
    shapeName: 'Yellow star',
    fuelShort: 'Magnesium, titanium, sodium',
    fuels: 'Magnesium, titanium, sodium, potassium, lithium shavings',
    agents: ['Dry Powder (Class D)'],
    primaryAgent: 'Dry Powder',
    mechanism: 'Smothering crust — seals out Oxygen & absorbs Heat',
    removesElement: 'Oxygen & Heat',
    extinguishSummary: 'Dry powder melts into an airtight crust that smothers burning metal.',
    waterHazard: 'Water reacts violently with burning metals, releasing explosive hydrogen gas (H₂)!',
    waterHazardShort: 'EXPLOSIVE H₂ REACTION!',
    neverUse: 'Never use water, CO₂, or regular Dry Chemical',
    sprayColor: '#fbbf24',
    mistColor: '#fde68a',
    accentText: 'text-amber-600 dark:text-amber-400',
    softBox: 'border-amber-500/35 bg-amber-500/10',
    activeRing: 'ring-amber-500',
    pillBg: 'bg-amber-500',
  },
  {
    id: 'K',
    name: 'Kitchen Oils & Fats',
    mnemonicWord: 'Kitchen',
    shapeName: 'Black hexagon',
    fuelShort: 'Deep fryers, cooking grease',
    fuels: 'Commercial deep fryers, vegetable oils, animal cooking fats',
    agents: ['Wet Chemical'],
    primaryAgent: 'Wet Chemical',
    mechanism: 'Saponification — turns hot oil into soapy foam blanket',
    removesElement: 'Oxygen & Heat',
    extinguishSummary: 'Wet chemical mist saponifies grease into a cool, non-combustible foam cap.',
    waterHazard: 'Water flashes to steam beneath superheated oil and erupts into a violent grease fireball!',
    waterHazardShort: 'GREASE BOIL-OVER FIREBALL!',
    neverUse: 'Never use water (violent steam boil-over)',
    sprayColor: '#a78bfa',
    mistColor: '#ddd6fe',
    accentText: 'text-slate-700 dark:text-slate-200',
    softBox: 'border-slate-500/35 bg-slate-500/10',
    activeRing: 'ring-slate-500',
    pillBg: 'bg-slate-800 dark:bg-slate-600',
  },
];

const byId = (id: FireClassId): FireClassSpec => FIRE_CLASSES.find((f) => f.id === id)!;

/** Official US NFPA 10 geometric fire class symbol. */
function NfpaBadge({ id, size = 36 }: { id: FireClassId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className="shrink-0 drop-shadow-xs"
      role="img"
      aria-label={`Class ${id} (${byId(id).shapeName})`}
    >
      {id === 'A' && (
        <>
          <polygon points="20,4 36,34 4,34" fill="#10b981" stroke="#047857" strokeWidth="2" strokeLinejoin="round" />
          <text x="20" y="29" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="900">
            A
          </text>
        </>
      )}
      {id === 'B' && (
        <>
          <rect x="5" y="5" width="30" height="30" rx="4" fill="#ef4444" stroke="#b91c1c" strokeWidth="2" />
          <text x="20" y="26" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="900">
            B
          </text>
        </>
      )}
      {id === 'C' && (
        <>
          <circle cx="20" cy="20" r="16" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2" />
          <text x="20" y="26" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="900">
            C
          </text>
        </>
      )}
      {id === 'D' && (
        <>
          <polygon
            points="20,3 24.8,13.6 36.4,15 27.8,23 30.1,34.6 20,28.8 9.9,34.6 12.2,23 3.6,15 15.2,13.6"
            fill="#facc15"
            stroke="#ca8a04"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <text x="20" y="24.5" textAnchor="middle" fill="#1e293b" fontSize="13.5" fontWeight="900">
            D
          </text>
        </>
      )}
      {id === 'K' && (
        <>
          <polygon
            points="20,3 34,11 34,29 20,37 6,29 6,11"
            fill="#1e293b"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <text x="20" y="26" textAnchor="middle" fill="#ffffff" fontSize="15.5" fontWeight="900">
            K
          </text>
        </>
      )}
    </svg>
  );
}

/** Fuel illustration tailored to each US fire class. */
function FuelArtwork({ id, hazard }: { id: FireClassId; hazard: boolean }) {
  if (id === 'A') {
    // Wooden crate + stacked office paper
    return (
      <g>
        <rect x="92" y="122" width="76" height="36" rx="4" fill="#92400e" stroke="#b45309" strokeWidth="2" />
        <line x1="92" y1="134" x2="168" y2="134" stroke="#78350f" strokeWidth="2" />
        <line x1="92" y1="146" x2="168" y2="146" stroke="#78350f" strokeWidth="2" />
        <line x1="112" y1="122" x2="112" y2="158" stroke="#78350f" strokeWidth="2" />
        <line x1="148" y1="122" x2="148" y2="158" stroke="#78350f" strokeWidth="2" />
        {/* Burning paper stack */}
        <polygon points="104,122 146,114 156,122 114,128" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
        <polygon points="110,117 148,110 154,116 116,122" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
      </g>
    );
  }
  if (id === 'B') {
    // Tipped red fuel barrel + flammable liquid puddle (spreads wide in hazard mode!)
    return (
      <g>
        <ellipse
          cx="132"
          cy="154"
          rx={hazard ? 94 : 58}
          ry={hazard ? 12 : 8}
          fill="#fb7185"
          fillOpacity={hazard ? 0.55 : 0.35}
          stroke="#f43f5e"
          strokeWidth="1.5"
          className="transition-all duration-500"
        />
        <g transform="rotate(-18 112 136)">
          <rect x="86" y="118" width="52" height="30" rx="5" fill="#dc2626" stroke="#fca5a5" strokeWidth="1.5" />
          <line x1="100" y1="118" x2="100" y2="148" stroke="#991b1b" strokeWidth="2.5" />
          <line x1="124" y1="118" x2="124" y2="148" stroke="#991b1b" strokeWidth="2.5" />
          <text x="112" y="137" textAnchor="middle" fill="#fef2f2" fontSize="8" fontWeight="800">
            FUEL
          </text>
        </g>
      </g>
    );
  }
  if (id === 'C') {
    // Data center server rack + power cable + live current bolts
    return (
      <g>
        <rect x="96" y="92" width="68" height="68" rx="5" fill="#1e293b" stroke="#475569" strokeWidth="2" />
        {[100, 115, 130, 145].map((y, idx) => (
          <g key={y}>
            <rect x="103" y={y} width="54" height="10" rx="2" fill="#0f172a" stroke="#334155" strokeWidth="1" />
            <circle cx="110" cy={y + 5} r="2" fill={idx === 1 ? '#f43f5e' : '#22c55e'} />
            <circle cx="117" cy={y + 5} r="2" fill="#38bdf8" />
            <line x1="126" y1={y + 5} x2="150" y2={y + 5} stroke="#475569" strokeWidth="1.5" strokeDasharray="3 2" />
          </g>
        ))}
        <path d="M96 150 Q74 152 68 158" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
      </g>
    );
  }
  if (id === 'D') {
    // Combustible metal shavings / magnesium ingots in metal tray
    return (
      <g>
        <polygon points="86,144 174,144 166,158 94,158" fill="#475569" stroke="#94a3b8" strokeWidth="1.8" />
        <polygon points="100,144 114,126 128,144" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="1.2" />
        <polygon points="118,144 134,122 150,144" fill="#e2e8f0" stroke="#fef08a" strokeWidth="1.4" />
        <polygon points="136,144 150,128 164,144" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="1.2" />
        <text x="130" y="154" textAnchor="middle" fill="#e2e8f0" fontSize="7.5" fontWeight="800" letterSpacing="1">
          Mg / Ti
        </text>
      </g>
    );
  }
  // Class K: Commercial stainless-steel deep fryer with hot oil
  return (
    <g>
      <rect x="88" y="114" width="84" height="44" rx="5" fill="#64748b" stroke="#cbd5e1" strokeWidth="2" />
      <rect x="96" y="118" width="68" height="10" rx="2" fill="#f59e0b" />
      <circle cx="110" cy="123" r="2" fill="#fef3c7" />
      <circle cx="132" cy="122" r="2.5" fill="#fef3c7" />
      <circle cx="150" cy="124" r="1.8" fill="#fef3c7" />
      <line x1="172" y1="114" x2="188" y2="104" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
      <rect x="102" y="138" width="22" height="10" rx="2" fill="#334155" />
      <circle cx="144" cy="143" r="4" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
      <circle cx="156" cy="143" r="4" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
    </g>
  );
}

/** Animated live fire + suppression theater SVG. */
function FireSceneSvg({
  fireClass,
  sceneState,
  agentLabel,
  hazardBanner,
  hideBadge = false,
}: {
  fireClass: FireClassId;
  sceneState: SceneState;
  agentLabel?: string;
  hazardBanner?: string;
  hideBadge?: boolean;
}) {
  const spec = byId(fireClass);
  const isBurning = sceneState === 'burning';
  const isExtinguished = sceneState === 'extinguished';
  const isHazard = sceneState === 'hazard';
  const flameScale = isHazard ? 1.24 : isExtinguished ? 0.01 : 1;
  const isMetal = fireClass === 'D';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-2 transition-colors duration-300 ${
        isHazard
          ? 'mem-shake border-rose-500/80 shadow-lg shadow-rose-500/15'
          : isExtinguished
            ? 'border-emerald-500/60 shadow-lg shadow-emerald-500/10'
            : 'border-slate-700/80'
      }`}
    >
      <svg
        viewBox="0 0 320 182"
        className="mx-auto block h-auto w-full max-w-md"
        role="img"
        aria-label={`Animated Class ${fireClass} fire scene (${sceneState})`}
      >
        <defs>
          <radialGradient id={`glow-${fireClass}`} cx="50%" cy="55%" r="50%">
            <stop
              offset="0%"
              stopColor={isHazard ? '#ef4444' : isExtinguished ? '#10b981' : isMetal ? '#fef08a' : '#f97316'}
              stopOpacity={isExtinguished ? 0.16 : isHazard ? 0.42 : 0.28}
            />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient stage light */}
        <rect x="0" y="0" width="320" height="182" fill={`url(#glow-${fireClass})`} />

        {/* Subtle room grid + floor */}
        <line x1="16" y1="158" x2="304" y2="158" stroke="#334155" strokeWidth="2" />
        <rect x="16" y="159" width="288" height="18" fill="#020617" fillOpacity="0.45" />

        {/* Top-left NFPA badge indicator (hidden during Class-ID recall rounds!) */}
        {!hideBadge && (
          <g transform="translate(12, 10)">
            <rect x="0" y="0" width="92" height="24" rx="12" fill="#0f172a" fillOpacity="0.85" stroke="#334155" />
            <text x="46" y="15.5" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="800">
              CLASS {fireClass} · {spec.mnemonicWord.split(' ')[0].toUpperCase()}
            </text>
          </g>
        )}

        {/* Fuel illustration */}
        <FuelArtwork id={fireClass} hazard={isHazard} />

        {/* Animated multi-layer flames */}
        <g
          style={{
            transformBox: 'fill-box',
            transformOrigin: '50% 100%',
            transform: `scale(${flameScale})`,
            opacity: isExtinguished ? 0 : 1,
            transition: 'transform 480ms ease-out, opacity 420ms ease-out',
          }}
        >
          {/* Outer flame */}
          <path
            d="M95 124 C92 92, 114 78, 128 48 C136 70, 149 74, 152 56 C164 78, 174 96, 165 124 Z"
            fill={isMetal ? '#facc15' : '#ea580c'}
            className="mem-flame"
          />
          {/* Middle flame */}
          <path
            d="M105 124 C104 98, 120 86, 130 62 C138 80, 148 86, 156 124 Z"
            fill={isMetal ? '#fef08a' : '#f59e0b'}
            className="mem-flame"
            style={{ animationDelay: '-0.25s' }}
          />
          {/* Core flame */}
          <path
            d="M116 124 C117 106, 125 96, 131 80 C137 94, 144 104, 146 124 Z"
            fill={isMetal ? '#ffffff' : '#fef08a'}
            className="mem-flame"
            style={{ animationDelay: '-0.5s' }}
          />
        </g>

        {/* Rising sparks / embers when burning or hazard */}
        {(isBurning || isHazard) && (
          <g>
            {[
              { cx: 112, cy: 74, d: '0s', r: 2.2 },
              { cx: 134, cy: 56, d: '-0.45s', r: 2.6 },
              { cx: 152, cy: 70, d: '-0.9s', r: 2 },
              { cx: 124, cy: 64, d: '-1.15s', r: 1.8 },
            ].map((e, idx) => (
              <circle
                key={idx}
                cx={e.cx}
                cy={e.cy}
                r={isMetal ? e.r + 0.8 : e.r}
                fill={isMetal ? '#ffffff' : '#fde047'}
                className="mem-ember"
                style={{ animationDelay: e.d }}
              />
            ))}
          </g>
        )}

        {/* Class C live electrical arcs */}
        {fireClass === 'C' && (isBurning || isHazard) && (
          <g className="mem-zap" stroke="#38bdf8" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="92,108 82,116 89,122 77,132" />
            <polyline points="168,104 178,112 171,119 183,128" />
            {isHazard && <polyline points="164,120 198,108 214,116 244,102" stroke="#fde047" strokeWidth="3.2" />}
          </g>
        )}

        {/* Hazard extra visual effects */}
        {isHazard && fireClass === 'D' && (
          <g className="mem-zap">
            <circle cx="130" cy="96" r="36" fill="#fef08a" fillOpacity="0.35" />
            <line x1="92" y1="74" x2="168" y2="118" stroke="#ffffff" strokeWidth="2.5" />
            <line x1="168" y1="74" x2="92" y2="118" stroke="#ffffff" strokeWidth="2.5" />
            <line x1="130" y1="50" x2="130" y2="134" stroke="#fde047" strokeWidth="2.5" />
          </g>
        )}
        {isHazard && fireClass === 'K' && (
          <ellipse cx="130" cy="56" rx="44" ry="30" fill="#f97316" fillOpacity="0.45" className="mem-flame" />
        )}

        {/* Extinguisher canister + discharge nozzle on the right */}
        <g transform="translate(248, 92)">
          <rect
            x="14"
            y="18"
            width="28"
            height="48"
            rx="8"
            fill={isHazard ? '#38bdf8' : '#dc2626'}
            stroke="#f8fafc"
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
          <rect x="19" y="31" width="18" height="14" rx="2" fill="#f8fafc" fillOpacity="0.9" />
          <text x="28" y="41" textAnchor="middle" fill="#0f172a" fontSize="7" fontWeight="900">
            {isHazard ? 'H₂O' : fireClass}
          </text>
          {/* Valve + hose */}
          <rect x="23" y="10" width="10" height="8" rx="2" fill="#94a3b8" />
          <path d="M23 14 Q8 14 4 24" fill="none" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="4,24 -6,20 -6,28" fill="#64748b" />
        </g>

        {/* Animated discharge stream when extinguishing (or bad water stream on hazard) */}
        {(isExtinguished || isHazard) && (
          <g>
            {[0, 1, 2, 3].map((k) => (
              <ellipse
                key={k}
                cx={224 - k * 14}
                cy={115 + (k % 2 === 0 ? -4 : 5)}
                rx={11 - k}
                ry={4.5}
                fill={isHazard ? '#38bdf8' : spec.sprayColor}
                fillOpacity="0.85"
                className="mem-spray"
                style={{ animationDelay: `${k * -0.16}s` }}
              />
            ))}
          </g>
        )}

        {/* Suppression result overlay: steam / foam blanket / clean gas mist / powder crust */}
        {isExtinguished && (
          <g className="mem-mist">
            {fireClass === 'D' ? (
              <path d="M90 144 Q130 116 170 144 Z" fill="#fde68a" fillOpacity="0.88" stroke="#f59e0b" strokeWidth="1.5" />
            ) : fireClass === 'K' ? (
              <rect x="92" y="109" width="76" height="14" rx="7" fill="#ddd6fe" fillOpacity="0.92" stroke="#a78bfa" strokeWidth="1.5" />
            ) : fireClass === 'C' ? (
              <>
                <ellipse cx="130" cy="112" rx="56" ry="34" fill="#99f6e4" fillOpacity="0.28" stroke="#2dd4bf" strokeDasharray="4 3" />
                <text x="130" y="76" textAnchor="middle" fill="#5eead4" fontSize="8.5" fontWeight="800">
                  ZERO RESIDUE · NON-CONDUCTIVE
                </text>
              </>
            ) : (
              <>
                <ellipse cx="116" cy="112" rx="28" ry="16" fill={spec.mistColor} fillOpacity="0.45" />
                <ellipse cx="144" cy="108" rx="30" ry="18" fill={spec.mistColor} fillOpacity="0.45" />
                <ellipse cx="130" cy="96" rx="22" ry="13" fill={spec.mistColor} fillOpacity="0.35" />
              </>
            )}
          </g>
        )}

        {/* Status stamp pill */}
        {isExtinguished && (
          <g className="mem-pop" transform="translate(160, 26)">
            <rect x="-108" y="-13" width="216" height="24" rx="12" fill="#059669" />
            <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="900">
              ✓ EXTINGUISHED · {(agentLabel ?? spec.primaryAgent).toUpperCase()}
            </text>
          </g>
        )}
        {isHazard && (
          <g className="mem-pop" transform="translate(160, 26)">
            <rect x="-118" y="-13" width="236" height="24" rx="12" fill="#e11d48" />
            <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="900">
              ⚠ {hazardBanner ?? spec.waterHazardShort ?? 'WRONG AGENT!'}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

/* ========================================================================== */
/* LEARN / REVIEW VIEW                                                        */
/* ========================================================================== */

export function FireClassesView({ mode }: PluginViewProps) {
  // Steps 1..5 = Classes A, B, C, D, K; Step 6 = Fire Tetrahedron + CISSP exam traps
  const ctl = useStagger(6, 2100, mode === 'learn');
  const [selected, setSelected] = useState<FireClassId>('A');
  const [simState, setSimState] = useState<SceneState>('burning');
  const timerRef = useRef<number | null>(null);

  const activeId: FireClassId =
    !ctl.done && ctl.shown >= 1 && ctl.shown <= 5 ? FIRE_CLASSES[ctl.shown - 1].id : selected;
  const spec = byId(activeId);

  // During Learn autoplay, show flames briefly then animate suppression for each class!
  useEffect(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (!ctl.done && mode === 'learn') {
      setSimState('burning');
      timerRef.current = window.setTimeout(() => setSimState('extinguished'), 850);
    } else {
      setSimState('burning');
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [activeId, ctl.done, mode]);

  const selectClass = (id: FireClassId) => {
    if (!ctl.done) ctl.showAll();
    setSelected(id);
    setSimState('burning');
  };

  return (
    <div className="space-y-3">
      {mode === 'learn' && <PlaybackBar ctl={ctl} total={6} label="Walk through US fire classes A → K" />}

      {/* Live visual stage + active class details */}
      <div className="grid gap-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-2">
          <FireSceneSvg fireClass={activeId} sceneState={simState} />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSimState((s) => (s === 'extinguished' ? 'burning' : 'extinguished'))}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                simState === 'extinguished'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-violet-600 text-white hover:bg-violet-500'
              }`}
            >
              {simState === 'extinguished' ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" /> Re-ignite fire
                </>
              ) : (
                <>
                  <Wind className="h-3.5 w-3.5" /> Discharge {spec.primaryAgent}
                </>
              )}
            </button>
            {spec.waterHazard && (
              <button
                type="button"
                onClick={() => setSimState((s) => (s === 'hazard' ? 'burning' : 'hazard'))}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  simState === 'hazard'
                    ? 'border-rose-500 bg-rose-600 text-white'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300'
                }`}
              >
                <Droplets className="h-3.5 w-3.5" /> Why not water?
              </button>
            )}
          </div>
        </div>

        {/* Active class spec card */}
        <div key={activeId} className={`mem-fade-up flex flex-col justify-between rounded-2xl border p-3.5 ${spec.softBox}`}>
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <NfpaBadge id={activeId} size={42} />
              <div className="min-w-0">
                <div className={`text-sm font-extrabold ${spec.accentText}`}>
                  Class {spec.id} — {spec.name}
                </div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {spec.shapeName} · Remember: <strong>{spec.id} = {spec.mnemonicWord}</strong>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="rounded-xl bg-white/80 px-2.5 py-2 dark:bg-slate-950/60">
                <span className="font-bold text-slate-500 dark:text-slate-400">Fuel: </span>
                <span className="text-slate-800 dark:text-slate-100">{spec.fuels}</span>
              </div>
              <div className="rounded-xl bg-white/80 px-2.5 py-2 dark:bg-slate-950/60">
                <span className="font-bold text-slate-500 dark:text-slate-400">Use: </span>
                <span className="inline-flex flex-wrap gap-1 align-middle">
                  {spec.agents.map((a) => (
                    <span
                      key={a}
                      className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-800 dark:text-emerald-300"
                    >
                      {a}
                    </span>
                  ))}
                </span>
              </div>
              <div className="rounded-xl bg-white/80 px-2.5 py-2 dark:bg-slate-950/60">
                <span className="font-bold text-slate-500 dark:text-slate-400">How it works: </span>
                <span className="text-slate-800 dark:text-slate-100">{spec.mechanism}</span>
              </div>
            </div>
          </div>

          {simState === 'hazard' && spec.waterHazard ? (
            <div className="mem-pop mt-2.5 flex items-start gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 p-2.5 text-xs font-medium text-rose-900 dark:text-rose-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>{spec.waterHazard}</span>
            </div>
          ) : (
            <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-slate-900/5 px-2.5 py-2 text-[11px] text-slate-600 dark:bg-white/5 dark:text-slate-300">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span>{spec.neverUse}</span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive 5-class selector strip */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {FIRE_CLASSES.map((fc, idx) => {
          const revealed = ctl.done || ctl.shown > idx;
          const isCurrent = activeId === fc.id;
          return (
            <button
              key={fc.id}
              type="button"
              onClick={() => selectClass(fc.id)}
              className={`flex flex-col items-center rounded-xl border p-2 text-center transition-all ${
                isCurrent
                  ? `${fc.softBox} ring-2 ${fc.activeRing} scale-[1.02]`
                  : revealed
                    ? 'border-slate-200/80 bg-white hover:border-violet-400/50 dark:border-slate-800 dark:bg-slate-900'
                    : 'border-dashed border-slate-200/70 opacity-40 dark:border-slate-800'
              }`}
            >
              <NfpaBadge id={fc.id} size={30} />
              <div className={`mt-1 text-xs font-extrabold ${fc.accentText}`}>
                {fc.id} · {fc.mnemonicWord.split(' ')[0]}
              </div>
              <div className="mt-0.5 line-clamp-1 text-[10px] text-slate-500 dark:text-slate-400">
                {fc.primaryAgent}
              </div>
            </button>
          );
        })}
      </div>

      {/* Step 6 / Review: Fire Tetrahedron & CISSP exam callouts */}
      {(ctl.shown >= 6 || ctl.done) && (
        <div className="mem-fade-up grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" /> Clean Agents vs. Halon
            </div>
            <strong>Halon</strong> is banned from new production (ozone depletion). Data centers use{' '}
            <strong>FM-200</strong>, <strong>Novec 1230</strong>, or <strong>Inergen</strong>.
          </div>
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" /> Life Safety &amp; CO₂
            </div>
            <strong>CO₂</strong> displaces oxygen (asphyxiation risk). Occupied rooms require pre-discharge alarms and
            evacuation delay — human life always comes first.
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
              <Flame className="h-3.5 w-3.5" /> Dry Powder ≠ Dry Chemical
            </div>
            <strong>Dry Powder</strong> = Class <strong>D</strong> combustible metals. <strong>Dry Chemical</strong> =
            Class A/B/C (leaves corrosive residue on servers).
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* INTERACTIVE PRACTICE / RECALL GAME                                         */
/* ========================================================================== */

interface ClassIdScenario {
  kind: 'identify';
  fireClass: FireClassId;
  scenario: string;
  explanation: string;
}

interface AgentOption {
  label: string;
  sub: string;
  isRight: boolean;
  isWaterHazard?: boolean;
  hazardTitle?: string;
  feedback: string;
}

interface ExtinguishScenario {
  kind: 'extinguish';
  fireClass: FireClassId;
  scenario: string;
  options: AgentOption[];
  correctFeedback: string;
}

type PracticeRound = ClassIdScenario | ExtinguishScenario;

const IDENTIFY_POOL: ClassIdScenario[] = [
  {
    kind: 'identify',
    fireClass: 'A',
    scenario: 'Archived cardboard boxes and wooden pallets ignite inside the records room.',
    explanation: 'Wood, paper and cardboard are Class A (Common Combustibles — Green ▲).',
  },
  {
    kind: 'identify',
    fireClass: 'B',
    scenario: 'A ruptured diesel line spills burning fuel next to the backup generator.',
    explanation: 'Flammable liquids and gases are Class B (Boil — Red ■).',
  },
  {
    kind: 'identify',
    fireClass: 'C',
    scenario: 'An energized core switch and PDU catch fire inside an active server rack.',
    explanation: 'Energized electrical equipment is Class C (Current — Blue ●).',
  },
  {
    kind: 'identify',
    fireClass: 'D',
    scenario: 'Magnesium and titanium shavings flare white-hot on a fabrication workbench.',
    explanation: 'Combustible metals are Class D (Dazzling metals — Yellow ★).',
  },
  {
    kind: 'identify',
    fireClass: 'K',
    scenario: 'Overheated vegetable oil bursts into flames in the corporate cafeteria deep fryer.',
    explanation: 'Commercial cooking oils and fats are Class K (Kitchen — Black ⬡).',
  },
];

const EXTINGUISH_POOL: ExtinguishScenario[] = [
  {
    kind: 'extinguish',
    fireClass: 'A',
    scenario: 'Class A fire: Paper records and wooden shelving are burning (no live electrical gear nearby). Pick the best suppression agent:',
    correctFeedback: 'Water or foam cools Class A common combustibles below ignition temperature.',
    options: [
      {
        label: 'Water / Foam',
        sub: 'Cools heat',
        isRight: true,
        feedback: 'Water cools ordinary combustibles effectively and safely when no power is present.',
      },
      {
        label: 'Dry Powder (Class D)',
        sub: 'Metal crust',
        isRight: false,
        hazardTitle: 'FOR CLASS D METALS ONLY',
        feedback: 'Dry powder is specialized for Class D combustible metals, not Class A paper/wood.',
      },
      {
        label: 'Wet Chemical',
        sub: 'Saponification',
        isRight: false,
        hazardTitle: 'DESIGNED FOR CLASS K OILS',
        feedback: 'Wet chemical is engineered to saponify Class K cooking grease, not general Class A trash.',
      },
      {
        label: 'Halon 1301',
        sub: 'Banned ozone-depleter',
        isRight: false,
        hazardTitle: 'HALON IS BANNED',
        feedback: 'Halon is banned from new production under the Montreal Protocol and is unnecessary for Class A.',
      },
    ],
  },
  {
    kind: 'extinguish',
    fireClass: 'B',
    scenario: 'Class B fire: Flammable solvent and diesel fuel are burning on the generator room floor. Grab the safe extinguisher:',
    correctFeedback: 'Foam or CO₂ smothers Class B flammable liquids without spreading the fuel.',
    options: [
      {
        label: 'Foam / CO₂',
        sub: 'Smothers oxygen',
        isRight: true,
        feedback: 'Foam or CO₂ blankets the fuel surface and cuts off oxygen safely.',
      },
      {
        label: 'Water',
        sub: 'Cooling stream',
        isRight: false,
        isWaterHazard: true,
        hazardTitle: 'SPREADS BURNING FUEL!',
        feedback: 'Water sinks beneath flammable liquids and spreads the burning fuel across the room!',
      },
      {
        label: 'Dry Powder (Class D)',
        sub: 'Metal crust',
        isRight: false,
        hazardTitle: 'WRONG AGENT (CLASS D ONLY)',
        feedback: 'Dry Powder is for Class D combustible metals; use CO₂, Foam, or Dry Chemical for Class B.',
      },
      {
        label: 'Wet Chemical',
        sub: 'Kitchen grease',
        isRight: false,
        hazardTitle: 'FOR CLASS K COOKING OILS',
        feedback: 'Wet chemical targets Class K kitchen fats/oils, not industrial Class B fuels.',
      },
    ],
  },
  {
    kind: 'extinguish',
    fireClass: 'C',
    scenario: 'Class C fire: Sparks and flames erupt inside an energized data center server rack. Choose the safe, modern CISSP agent:',
    correctFeedback: 'Clean agents (FM-200 / Novec 1230) are non-conductive, leave zero residue, and replace banned Halon.',
    options: [
      {
        label: 'Clean Agent (FM-200 / Novec 1230)',
        sub: 'Non-conductive gas',
        isRight: true,
        feedback: 'Clean agents extinguish live electrical fires safely without harming hardware or violating the Halon ban.',
      },
      {
        label: 'Water',
        sub: 'Cooling stream',
        isRight: false,
        isWaterHazard: true,
        hazardTitle: 'ELECTROCUTION HAZARD!',
        feedback: 'Never use water on energized Class C equipment — water conducts electricity and risks electrocution!',
      },
      {
        label: 'Halon 1301',
        sub: 'Legacy gas',
        isRight: false,
        hazardTitle: 'HALON BANNED (MONTREAL PROTOCOL)',
        feedback: 'Halon is banned from new production due to ozone depletion. Use FM-200, Novec 1230, or Inergen.',
      },
      {
        label: 'Foam',
        sub: 'Water-based blanket',
        isRight: false,
        isWaterHazard: true,
        hazardTitle: 'CONDUCTIVE FOAM HAZARD!',
        feedback: 'Standard foam contains water, creating an electrical shock hazard on live Class C gear.',
      },
    ],
  },
  {
    kind: 'extinguish',
    fireClass: 'D',
    scenario: 'Class D fire: Combustible magnesium shavings are blazing intensely. Select the ONLY safe agent:',
    correctFeedback: 'Class D combustible metals require specialized Dry Powder to form an oxygen-sealing crust.',
    options: [
      {
        label: 'Dry Powder (Class D)',
        sub: 'Smothering crust',
        isRight: true,
        feedback: 'Specialized Dry Powder smothers burning metals and absorbs extreme heat safely.',
      },
      {
        label: 'Water',
        sub: 'Cooling stream',
        isRight: false,
        isWaterHazard: true,
        hazardTitle: 'EXPLOSIVE H₂ REACTION!',
        feedback: 'Water reacts violently with burning metals, generating explosive hydrogen gas!',
      },
      {
        label: 'Dry Chemical (ABC)',
        sub: 'Multi-purpose powder',
        isRight: false,
        hazardTitle: 'DRY CHEMICAL ≠ DRY POWDER',
        feedback: 'Exam trap! Dry Chemical is for Class A/B/C. Class D metals require specialized Dry POWDER.',
      },
      {
        label: 'CO₂',
        sub: 'Oxygen displacement',
        isRight: false,
        hazardTitle: 'INEFFECTIVE / REACTIVE ON METALS',
        feedback: 'Burning magnesium can actually strip oxygen from CO₂ and keep burning — use Class D Dry Powder.',
      },
    ],
  },
  {
    kind: 'extinguish',
    fireClass: 'K',
    scenario: 'Class K fire: Superheated cooking oil is burning inside a commercial kitchen fryer. Pick the right agent:',
    correctFeedback: 'Wet Chemical turns hot cooking oil into a soapy foam blanket via saponification.',
    options: [
      {
        label: 'Wet Chemical',
        sub: 'Saponification mist',
        isRight: true,
        feedback: 'Wet Chemical cools the oil and chemically converts grease into a non-combustible soapy blanket.',
      },
      {
        label: 'Water',
        sub: 'Cooling stream',
        isRight: false,
        isWaterHazard: true,
        hazardTitle: 'GREASE BOIL-OVER FIREBALL!',
        feedback: 'Water flashes to steam beneath hot oil, launching a deadly grease fireball!',
      },
      {
        label: 'Dry Powder (Class D)',
        sub: 'Metal crust',
        isRight: false,
        hazardTitle: 'FOR CLASS D METALS ONLY',
        feedback: 'Dry Powder is for Class D metals; kitchen oils require Wet Chemical (Class K).',
      },
      {
        label: 'CO₂',
        sub: 'Oxygen displacement',
        isRight: false,
        hazardTitle: 'OIL RE-IGNITES!',
        feedback: 'CO₂ can splash hot grease and does not cool the oil enough to prevent immediate re-ignition.',
      },
    ],
  },
];

function buildRounds(totalTarget: number): PracticeRound[] {
  const clamped = Math.max(5, Math.min(10, totalTarget));
  const idCount = Math.max(1, clamped - 5);
  const idRounds = shuffle(IDENTIFY_POOL).slice(0, idCount);
  const extRounds = shuffle(EXTINGUISH_POOL).map((r) => ({
    ...r,
    options: shuffle(r.options),
  }));
  return [...idRounds, ...extRounds];
}

export function FireClassesRecall({ props, onComplete }: RecallGameProps) {
  const targetRounds = typeof props.rounds === 'number' ? props.rounds : 8;
  const rounds = useMemo(() => buildRounds(targetRounds), [targetRounds]);

  const [idx, setIdx] = useState(0);
  const [chosenId, setChosenId] = useState<FireClassId | null>(null);
  const [chosenOpt, setChosenOpt] = useState<AgentOption | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [misses, setMisses] = useState<string[]>([]);
  const [start] = useState(() => Date.now());
  const autoTimer = useRef<number | null>(null);
  const { shake, isShaking } = useShake();

  useEffect(
    () => () => {
      if (autoTimer.current) window.clearTimeout(autoTimer.current);
    },
    []
  );

  const round = rounds[idx];
  const answered = round.kind === 'identify' ? chosenId !== null : chosenOpt !== null;
  const isRight =
    round.kind === 'identify'
      ? chosenId === round.fireClass
      : Boolean(chosenOpt?.isRight);

  const advance = (nextResults: boolean[], nextMisses: string[]) => {
    if (autoTimer.current) {
      window.clearTimeout(autoTimer.current);
      autoTimer.current = null;
    }
    if (idx + 1 >= rounds.length) {
      onComplete({
        correct: nextResults.filter(Boolean).length,
        total: rounds.length,
        hintsUsed: 0,
        durationMs: Date.now() - start,
        misses: nextMisses,
      });
    } else {
      setIdx(idx + 1);
      setChosenId(null);
      setChosenOpt(null);
    }
  };

  const pickClass = (id: FireClassId) => {
    if (answered || round.kind !== 'identify') return;
    setChosenId(id);
    const ok = id === round.fireClass;
    if (!ok) shake(`cls-${id}`);
    const nextRes = [...results, ok];
    const nextMisses = ok
      ? misses
      : [...misses, `Class ${round.fireClass} (${byId(round.fireClass).name}): ${round.explanation}`];
    setResults(nextRes);
    setMisses(nextMisses);
    if (ok) {
      autoTimer.current = window.setTimeout(() => advance(nextRes, nextMisses), 1150);
    }
  };

  const pickAgent = (opt: AgentOption) => {
    if (answered || round.kind !== 'extinguish') return;
    setChosenOpt(opt);
    const ok = opt.isRight;
    if (!ok) shake(`opt-${opt.label}`);
    const nextRes = [...results, ok];
    const nextMisses = ok
      ? misses
      : [
          ...misses,
          `Class ${round.fireClass}: picked "${opt.label}" — ${opt.feedback}`,
        ];
    setResults(nextRes);
    setMisses(nextMisses);
    if (ok) {
      autoTimer.current = window.setTimeout(() => advance(nextRes, nextMisses), 1300);
    }
  };

  const sceneState: SceneState = !answered
    ? 'burning'
    : isRight
      ? 'extinguished'
      : 'hazard';

  const hazardBanner =
    round.kind === 'extinguish' && chosenOpt && !chosenOpt.isRight
      ? chosenOpt.hazardTitle
      : round.kind === 'identify' && chosenId && chosenId !== round.fireClass
        ? `IT IS CLASS ${round.fireClass} (${byId(round.fireClass).mnemonicWord.toUpperCase()})`
        : undefined;

  return (
    <div>
      <GameHeader
        title={round.kind === 'identify' ? 'Stage 1 · Spot the Fire Class' : 'Stage 2 · Extinguish the Fire'}
        instructions={
          round.kind === 'identify'
            ? 'Inspect the animated fire and tap the matching US NFPA class symbol.'
            : 'Select the safe suppression agent to discharge onto the fire — avoid CISSP exam traps!'
        }
        round={idx}
        rounds={rounds.length}
        results={results}
      />

      <div key={idx} className="mem-fade-up space-y-3">
        {/* Live animated fire stage */}
        <FireSceneSvg
          fireClass={round.fireClass}
          sceneState={sceneState}
          hideBadge={round.kind === 'identify' && !answered}
          agentLabel={round.kind === 'extinguish' && chosenOpt?.isRight ? chosenOpt.label : undefined}
          hazardBanner={hazardBanner}
        />

        {/* Scenario prompt */}
        <p className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
          {round.scenario}
        </p>

        {/* Stage 1 controls: 5 NFPA pictogram buttons */}
        {round.kind === 'identify' && (
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {FIRE_CLASSES.map((fc) => {
              const rightBtn = answered && fc.id === round.fireClass;
              const wrongBtn = chosenId === fc.id && fc.id !== round.fireClass;
              return (
                <button
                  key={fc.id}
                  type="button"
                  disabled={answered}
                  onClick={() => pickClass(fc.id)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-1.5 py-2.5 text-center transition active:scale-[0.98] disabled:cursor-default ${
                    rightBtn
                      ? 'border-emerald-500 bg-emerald-500/15'
                      : wrongBtn
                        ? 'border-rose-500 bg-rose-500/15'
                        : answered
                          ? 'border-slate-200/60 opacity-45 dark:border-slate-800'
                          : 'border-slate-200/80 bg-white hover:border-violet-400/70 hover:bg-violet-500/5 dark:border-slate-800 dark:bg-slate-900'
                  } ${isShaking(`cls-${fc.id}`) ? 'mem-shake' : ''}`}
                >
                  <NfpaBadge id={fc.id} size={36} />
                  <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">Class {fc.id}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Stage 2 controls: 4 extinguisher options */}
        {round.kind === 'extinguish' && (
          <div className="grid gap-2 sm:grid-cols-2">
            {round.options.map((opt) => {
              const st = !answered
                ? choiceIdle
                : opt.isRight
                  ? choiceRight
                  : opt === chosenOpt
                    ? choiceWrong
                    : choiceDim;
              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={answered}
                  onClick={() => pickAgent(opt)}
                  className={`${choiceBtn} ${st} flex items-center justify-between gap-2 ${
                    isShaking(`opt-${opt.label}`) ? 'mem-shake' : ''
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">{opt.label}</span>
                    <span className="block text-[11px] opacity-75">{opt.sub}</span>
                  </span>
                  {answered && opt.isRight && <Check className="h-4 w-4 shrink-0 text-emerald-500" />}
                  {answered && opt === chosenOpt && !opt.isRight && (
                    <Zap className="h-4 w-4 shrink-0 text-rose-500" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Immediate corrective feedback + Next button */}
        {answered && (
          <div
            className={`mem-fade-up flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
              isRight
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-100'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2">
              {isRight ? (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              )}
              <span>
                <strong>{isRight ? 'Safe & effective!' : 'Hazard / trap!'} </strong>
                {round.kind === 'identify'
                  ? round.explanation
                  : isRight
                    ? round.correctFeedback
                    : `${chosenOpt?.feedback} ${round.correctFeedback}`}
              </span>
            </div>
            <button
              type="button"
              autoFocus={!isRight}
              onClick={() => advance(results, misses)}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-violet-500"
            >
              {idx + 1 >= rounds.length ? 'Finish' : 'Next'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
