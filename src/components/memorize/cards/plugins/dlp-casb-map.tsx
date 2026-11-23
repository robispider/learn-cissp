/**
 * Plugin: dlp-casb-map — human-centered, animated spatial map of Endpoint DLP vs. Network DLP vs. CASB.
 *
 * Mental model: "Where is the security guard standing?"
 *   - Endpoint DLP = Bodyguard sitting ON the laptop (sees USB, print, clipboard, off-network)
 *   - Network DLP  = Customs checkpoint at the OFFICE PERIMETER GATE (sees egress email/web; blind to TLS without inspection)
 *   - CASB         = Bouncer at the CLOUD LOBBY (sees SaaS sharing, Shadow IT, and unmanaged BYOD devices)
 *
 * View:
 *   - Staged animation walking through 5 human data-escape stories + Defense-in-Depth summary.
 *   - Interactive sandbox: switch between escape stories AND toggle Endpoint DLP, Network DLP,
 *     TLS Inspection, and CASB ON/OFF to watch live whether the sensitive file gets BLOCKED or LEAKS!
 *
 * Recall (interactive practice):
 *   - "Stop the Leak!" — 8 human-centered CISSP scenarios with live animated escape paths.
 *     Pick the right guard to snap it onto the map and block the packet (or watch it slip past if wrong!).
 *
 * props (all optional):
 *   rounds?: number   number of practice scenarios (default 8)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Cloud,
  Coffee,
  Eye,
  EyeOff,
  FileWarning,
  Laptop,
  Lock,
  Network,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Sparkles,
  Usb,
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
  usePrefersReducedMotion,
  useShake,
  useStagger,
} from '../ui';

type ScenarioId = 'usb' | 'email' | 'https' | 'cloud_byod' | 'coffee';
type GuardChoice = 'endpoint' | 'network' | 'network_tls' | 'casb';

interface GuardState {
  endpoint: boolean;
  network: boolean;
  tlsInspect: boolean;
  casb: boolean;
}

interface EscapeScenario {
  id: ScenarioId;
  shortLabel: string;
  humanTitle: string;
  story: string;
  fileTag: string;
  encrypted?: boolean;
  offNetwork?: boolean;
  byod?: boolean;
  idealGuards: GuardState;
  takeaway: string;
}

const SCENARIOS: EscapeScenario[] = [
  {
    id: 'usb',
    shortLabel: 'USB Stick',
    humanTitle: '1. USB copy at the desk',
    story: 'Alex plugs a personal USB thumb drive into a work laptop to copy customer SSNs. The file never even touches the network!',
    fileTag: 'SSN.csv',
    idealGuards: { endpoint: true, network: false, tlsInspect: false, casb: false },
    takeaway: 'Only Endpoint DLP sees local device exits (USB, printing, clipboard). Network DLP and CASB never see it.',
  },
  {
    id: 'email',
    shortLabel: 'Office Email',
    humanTitle: '2. Outbound email from the office',
    story: 'A visiting contractor sends confidential specs out through the corporate mail gateway from an unmanaged workstation.',
    fileTag: 'SPECS.pdf',
    idealGuards: { endpoint: false, network: true, tlsInspect: false, casb: false },
    takeaway: 'Network DLP inspects outbound traffic at the office egress gate (SMTP, HTTP, FTP) with no endpoint agent required.',
  },
  {
    id: 'https',
    shortLabel: 'HTTPS Trap',
    humanTitle: '3. Encrypted HTTPS upload (classic exam trap!)',
    story: 'An insider uploads payroll files over an encrypted HTTPS tunnel across the office firewall. Without TLS inspection, Network DLP sees only scrambled ciphertext!',
    fileTag: '🔒 PAYROLL',
    encrypted: true,
    idealGuards: { endpoint: false, network: true, tlsInspect: false, casb: false },
    takeaway: 'Network DLP is BLIND to encrypted traffic unless paired with TLS inspection (try toggling TLS Inspect below!).',
  },
  {
    id: 'cloud_byod',
    shortLabel: 'BYOD & Cloud',
    humanTitle: '4. Personal phone (BYOD) + Shadow IT cloud',
    story: 'An employee logs into company SaaS from a personal phone at home and creates a public share link — or uploads to an unsanctioned Shadow IT app.',
    fileTag: 'M&A.docx',
    byod: true,
    idealGuards: { endpoint: false, network: false, tlsInspect: false, casb: true },
    takeaway: 'Traffic never enters the office network and the personal phone has no corporate agent — only a CASB governs the cloud lobby.',
  },
  {
    id: 'coffee',
    shortLabel: 'Coffee Shop',
    humanTitle: '5. Remote laptop off-network',
    story: 'Working from a coffee shop (no VPN), a traveler tries to print or copy sensitive pricing sheets locally.',
    fileTag: 'PRICE.xlsx',
    offNetwork: true,
    idealGuards: { endpoint: true, network: false, tlsInspect: false, casb: false },
    takeaway: 'Because the Endpoint DLP agent lives ON the laptop, policies keep working even completely off the corporate network.',
  },
];

const scenarioById = (id: ScenarioId) => SCENARIOS.find((s) => s.id === id)!;

interface EvalOutcome {
  blocked: boolean;
  stoppedBy: GuardChoice | null;
  verdict: string;
  blindReason?: string;
}

/** Pure rule evaluator: given the human escape path + active guards, does the file leak or get blocked? */
function evaluateLeak(scenarioId: ScenarioId, g: GuardState): EvalOutcome {
  if (scenarioId === 'usb') {
    if (g.endpoint) {
      return {
        blocked: true,
        stoppedBy: 'endpoint',
        verdict: 'BLOCKED by Endpoint DLP — USB write stopped right on the laptop.',
      };
    }
    return {
      blocked: false,
      stoppedBy: null,
      verdict: 'LEAKED to USB! Network DLP & CASB never saw this local copy.',
      blindReason: 'Never touched the network wire or cloud.',
    };
  }
  if (scenarioId === 'coffee') {
    if (g.endpoint) {
      return {
        blocked: true,
        stoppedBy: 'endpoint',
        verdict: 'BLOCKED by Endpoint DLP — the on-device agent still protects you off-network.',
      };
    }
    return {
      blocked: false,
      stoppedBy: null,
      verdict: 'LEAKED off-network! The office gate is miles away — you need Endpoint DLP.',
      blindReason: 'Laptop is off the corporate LAN.',
    };
  }
  if (scenarioId === 'email') {
    if (g.network) {
      return {
        blocked: true,
        stoppedBy: 'network',
        verdict: 'BLOCKED by Network DLP — caught at the office perimeter egress gate.',
      };
    }
    if (g.endpoint) {
      return {
        blocked: true,
        stoppedBy: 'endpoint',
        verdict: 'BLOCKED by Endpoint DLP on a managed laptop (Network DLP covers unmanaged LAN devices too).',
      };
    }
    return {
      blocked: false,
      stoppedBy: null,
      verdict: 'LEAKED out of the office! Enable Network DLP at the perimeter egress gate.',
      blindReason: 'No egress inspection at the office gate.',
    };
  }
  if (scenarioId === 'https') {
    if (g.endpoint) {
      return {
        blocked: true,
        stoppedBy: 'endpoint',
        verdict: 'BLOCKED by Endpoint DLP — caught on the laptop BEFORE the browser encrypted it!',
      };
    }
    if (g.network && g.tlsInspect) {
      return {
        blocked: true,
        stoppedBy: 'network_tls',
        verdict: 'BLOCKED by Network DLP + TLS Inspection — tunnel decrypted and inspected at egress!',
      };
    }
    if (g.network && !g.tlsInspect) {
      return {
        blocked: false,
        stoppedBy: null,
        verdict: 'SLIPPED PAST Network DLP! Encrypted HTTPS is a locked box without TLS Inspection.',
        blindReason: 'TLS Inspection is OFF — Network DLP is blind to encrypted content.',
      };
    }
    return {
      blocked: false,
      stoppedBy: null,
      verdict: 'LEAKED over HTTPS! Turn on TLS Inspection (+ Network DLP) or Endpoint DLP.',
      blindReason: 'Encrypted traffic left unchecked.',
    };
  }
  // cloud_byod
  if (g.casb) {
    return {
      blocked: true,
      stoppedBy: 'casb',
      verdict: 'BLOCKED by CASB — public share stopped & Shadow IT flagged right at the cloud lobby!',
    };
  }
  return {
    blocked: false,
    stoppedBy: null,
    verdict: 'LEAKED in the Cloud! Personal BYOD devices bypass both Endpoint DLP and the office network.',
    blindReason: 'No corporate agent on BYOD phone & never crossed the office LAN.',
  };
}

/** SVG path coordinates for each escape route (blocked stops at the guard; leaked goes all the way out!). */
function routePath(scenarioId: ScenarioId, outcome: EvalOutcome): { full: string; active: string; impactX: number; impactY: number } {
  if (scenarioId === 'usb') {
    return {
      full: 'M 86 118 L 56 178',
      active: outcome.blocked ? 'M 86 118 L 71 148' : 'M 86 118 L 56 178',
      impactX: outcome.blocked ? 71 : 56,
      impactY: outcome.blocked ? 148 : 178,
    };
  }
  if (scenarioId === 'coffee') {
    return {
      full: 'M 94 118 L 126 178',
      active: outcome.blocked ? 'M 94 118 L 110 148' : 'M 94 118 L 126 178',
      impactX: outcome.blocked ? 110 : 126,
      impactY: outcome.blocked ? 148 : 178,
    };
  }
  if (scenarioId === 'email' || scenarioId === 'https') {
    if (outcome.blocked && outcome.stoppedBy === 'endpoint') {
      return {
        full: 'M 134 98 L 352 98',
        active: 'M 134 98 L 154 98',
        impactX: 154,
        impactY: 98,
      };
    }
    return {
      full: 'M 134 98 L 352 98',
      active: outcome.blocked ? 'M 134 98 L 260 98' : 'M 134 98 L 352 98',
      impactX: outcome.blocked ? 260 : 352,
      impactY: 98,
    };
  }
  // cloud_byod
  return {
    full: 'M 424 176 L 478 86',
    active: outcome.blocked ? 'M 424 176 L 454 128' : 'M 424 176 L 478 86',
    impactX: outcome.blocked ? 454 : 478,
    impactY: outcome.blocked ? 128 : 86,
  };
}

/** Spatial 3-zone animated SVG map: Device -> Office Gate -> Cloud Lobby. */
function DlpJourneySvg({
  scenarioId,
  guards,
  hideGuards = false,
  forceOutcome,
  replayKey,
}: {
  scenarioId: ScenarioId;
  guards: GuardState;
  hideGuards?: boolean;
  forceOutcome?: EvalOutcome;
  replayKey: string | number;
}) {
  const reduced = usePrefersReducedMotion();
  const sc = scenarioById(scenarioId);
  const outcome = forceOutcome ?? evaluateLeak(scenarioId, guards);
  const path = routePath(scenarioId, outcome);

  const wireColor = hideGuards
    ? '#f59e0b'
    : outcome.blocked
      ? '#10b981'
      : '#f43f5e';

  const activePath = hideGuards ? path.full : path.active;
  const endX = hideGuards ? (scenarioId === 'usb' ? 56 : scenarioId === 'coffee' ? 126 : scenarioId === 'cloud_byod' ? 478 : 352) : path.impactX;
  const endY = hideGuards ? (scenarioId === 'usb' || scenarioId === 'coffee' ? 178 : scenarioId === 'cloud_byod' ? 86 : 98) : path.impactY;

  const isEndpointZone = scenarioId === 'usb' || scenarioId === 'coffee';
  const isNetworkZone = scenarioId === 'email' || scenarioId === 'https';
  const isCloudZone = scenarioId === 'cloud_byod';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-2 transition-colors duration-300 ${
        hideGuards
          ? 'border-amber-500/40'
          : outcome.blocked
            ? 'border-emerald-500/50 shadow-md shadow-emerald-500/10'
            : 'border-rose-500/60 shadow-md shadow-rose-500/15'
      }`}
    >
      <svg
        viewBox="0 0 560 248"
        className="mx-auto block h-auto w-full"
        role="img"
        aria-label={`Animated data journey diagram for ${sc.humanTitle}`}
      >
        {/* ================= ZONE 1: ON THE DEVICE ================= */}
        <rect
          x="10"
          y="10"
          width="166"
          height="196"
          rx="14"
          fill={isEndpointZone ? '#10b981' : '#1e293b'}
          fillOpacity={isEndpointZone ? 0.1 : 0.35}
          stroke={isEndpointZone ? '#10b981' : '#334155'}
          strokeOpacity={isEndpointZone ? 0.7 : 0.6}
          strokeWidth={isEndpointZone ? 1.8 : 1.2}
        />
        <text x="93" y="27" textAnchor="middle" fill="#6ee7b7" fontSize="9.5" fontWeight="800" letterSpacing="0.8">
          1. ON THE DEVICE
        </text>
        <text x="93" y="38" textAnchor="middle" fill="#94a3b8" fontSize="8">
          Bodyguard on the laptop
        </text>

        {/* Off-network badge when coffee shop scenario is active */}
        {sc.offNetwork && (
          <g transform="translate(22, 44)">
            <rect x="0" y="0" width="142" height="17" rx="8.5" fill="#f59e0b" fillOpacity="0.2" stroke="#f59e0b" strokeOpacity="0.7" />
            <text x="71" y="11.5" textAnchor="middle" fill="#fde68a" fontSize="8" fontWeight="800">
              ☕ COFFEE SHOP · OFF-NETWORK
            </text>
          </g>
        )}

        {/* Laptop illustration */}
        <g transform="translate(46, 68)">
          <rect x="6" y="0" width="76" height="44" rx="5" fill="#0f172a" stroke="#64748b" strokeWidth="1.8" />
          <rect x="11" y="5" width="66" height="34" rx="2" fill="#1e293b" />
          <rect x="18" y="11" width="38" height="14" rx="3" fill="#f59e0b" fillOpacity="0.25" stroke="#f59e0b" strokeWidth="1" />
          <text x="37" y="21" textAnchor="middle" fill="#fef3c7" fontSize="7.5" fontWeight="800">
            CONFID
          </text>
          <path d="M0 44 L88 44 L82 50 L6 50 Z" fill="#475569" />
        </g>

        {/* Endpoint DLP shield badge */}
        <g transform="translate(116, 60)">
          <rect
            x="0"
            y="0"
            width="54"
            height="28"
            rx="8"
            fill={hideGuards ? '#1e293b' : guards.endpoint ? '#059669' : '#1e293b'}
            stroke={hideGuards ? '#64748b' : guards.endpoint ? '#6ee7b7' : '#475569'}
            strokeWidth="1.5"
            strokeDasharray={hideGuards ? '3 2' : undefined}
          />
          <text x="27" y="12" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontWeight="900">
            {hideGuards ? '? GUARD' : 'ENDPOINT'}
          </text>
          <text x="27" y="22" textAnchor="middle" fill={guards.endpoint && !hideGuards ? '#d1fae5' : '#94a3b8'} fontSize="7" fontWeight="700">
            {hideGuards ? 'Device' : guards.endpoint ? 'DLP ON' : 'OFF'}
          </text>
        </g>

        {/* Local Exits: Handcrafted USB Thumb Drive & Office Printer */}
        <g transform="translate(26, 158)">
          {/* USB connector tip + body */}
          <rect x="20" y="0" width="16" height="8" rx="1.5" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="0.9" />
          <rect x="23" y="2.5" width="3" height="2.5" fill="#1e293b" />
          <rect x="30" y="2.5" width="3" height="2.5" fill="#1e293b" />
          <rect
            x="16"
            y="8"
            width="24"
            height="19"
            rx="4"
            fill={scenarioId === 'usb' && !hideGuards && !outcome.blocked ? '#881337' : '#1e293b'}
            stroke={scenarioId === 'usb' ? '#f59e0b' : '#475569'}
            strokeWidth="1.4"
          />
          <circle cx="28" cy="17" r="2.2" fill={scenarioId === 'usb' ? '#f59e0b' : '#38bdf8'} />
          <text x="28" y="38" textAnchor="middle" fill="#e2e8f0" fontSize="7.8" fontWeight="800">
            USB STICK
          </text>
        </g>
        <g transform="translate(102, 158)">
          {/* Printer top paper tray, body & printed sheet */}
          <rect x="14" y="0" width="24" height="7" rx="1" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
          <rect
            x="6"
            y="7"
            width="40"
            height="16"
            rx="3.5"
            fill={scenarioId === 'coffee' && !hideGuards && !outcome.blocked ? '#881337' : '#1e293b'}
            stroke={scenarioId === 'coffee' ? '#f59e0b' : '#475569'}
            strokeWidth="1.4"
          />
          <circle cx="40" cy="12" r="1.6" fill="#22c55e" />
          <rect x="15" y="18" width="22" height="9" rx="1" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
          <line x1="18" y1="22" x2="34" y2="22" stroke="#64748b" strokeWidth="1" />
          <text x="26" y="38" textAnchor="middle" fill="#e2e8f0" fontSize="7.8" fontWeight="800">
            PRINTER
          </text>
        </g>

        {/* ================= ZONE 2: OFFICE PERIMETER GATE ================= */}
        <rect
          x="190"
          y="10"
          width="174"
          height="196"
          rx="14"
          fill={isNetworkZone ? '#0ea5e9' : '#1e293b'}
          fillOpacity={isNetworkZone ? 0.1 : 0.35}
          stroke={isNetworkZone ? '#0ea5e9' : '#334155'}
          strokeOpacity={isNetworkZone ? 0.7 : 0.6}
          strokeWidth={isNetworkZone ? 1.8 : 1.2}
        />
        <text x="277" y="27" textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontWeight="800" letterSpacing="0.8">
          2. OFFICE EGRESS GATE
        </text>
        <text x="277" y="38" textAnchor="middle" fill="#94a3b8" fontSize="8">
          Customs checkpoint on the wire
        </text>

        {/* Perimeter wall */}
        <line x1="277" y1="48" x2="277" y2="196" stroke="#334155" strokeWidth="3" strokeDasharray="5 4" />

        {/* Network DLP checkpoint box */}
        <g transform="translate(237, 68)">
          <rect
            x="0"
            y="0"
            width="80"
            height="58"
            rx="10"
            fill={hideGuards ? '#1e293b' : guards.network ? '#0369a1' : '#1e293b'}
            fillOpacity={hideGuards ? 0.9 : guards.network ? 0.85 : 0.9}
            stroke={hideGuards ? '#64748b' : guards.network ? '#38bdf8' : '#475569'}
            strokeWidth="1.6"
            strokeDasharray={hideGuards ? '3 2' : undefined}
          />
          <text x="40" y="18" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="900">
            {hideGuards ? '? GATE' : 'NETWORK'}
          </text>
          <text x="40" y="29" textAnchor="middle" fill={guards.network && !hideGuards ? '#bae6fd' : '#94a3b8'} fontSize="7.5" fontWeight="800">
            {hideGuards ? 'Egress' : guards.network ? 'DLP ON' : 'DLP OFF'}
          </text>
          {/* Animated scanner beam when Network DLP is active */}
          {!hideGuards && guards.network && (
            <line
              x1="10"
              y1="42"
              x2="70"
              y2="42"
              stroke={guards.tlsInspect ? '#2dd4bf' : '#7dd3fc'}
              strokeWidth="2"
              className="mem-scan"
            />
          )}
          <text x="40" y="51" textAnchor="middle" fill="#cbd5e1" fontSize="6.8">
            SMTP · HTTP · FTP
          </text>
        </g>

        {/* TLS inspection lens chip */}
        <g transform="translate(221, 138)">
          <rect
            x="0"
            y="0"
            width="112"
            height="26"
            rx="8"
            fill={
              hideGuards
                ? '#0f172a'
                : guards.network && guards.tlsInspect
                  ? '#115e59'
                  : scenarioId === 'https' && !hideGuards
                    ? '#4c0519'
                    : '#0f172a'
            }
            stroke={
              hideGuards
                ? '#475569'
                : guards.network && guards.tlsInspect
                  ? '#2dd4bf'
                  : scenarioId === 'https'
                    ? '#fb7185'
                    : '#334155'
            }
            strokeWidth="1.3"
          />
          <text x="56" y="11" textAnchor="middle" fill="#f8fafc" fontSize="7.5" fontWeight="800">
            {hideGuards
              ? '🔒 TLS INSPECT?'
              : guards.network && guards.tlsInspect
                ? '🔓 TLS INSPECT: ON'
                : '🔒 TLS INSPECT: OFF'}
          </text>
          <text x="56" y="21" textAnchor="middle" fill="#cbd5e1" fontSize="6.5">
            {hideGuards
              ? 'Needed for HTTPS'
              : guards.network && guards.tlsInspect
                ? 'Can see inside HTTPS'
                : 'Blind to encrypted HTTPS'}
          </text>
        </g>

        {/* External Internet Globe marker */}
        <g transform="translate(328, 82)">
          <circle
            cx="18"
            cy="16"
            r="14"
            fill={isNetworkZone && !hideGuards && !outcome.blocked ? '#881337' : '#0f172a'}
            stroke={isNetworkZone ? '#f59e0b' : '#475569'}
            strokeWidth="1.5"
          />
          <ellipse cx="18" cy="16" rx="6.5" ry="14" fill="none" stroke={isNetworkZone ? '#fbbf24' : '#475569'} strokeWidth="1" />
          <line x1="4.5" y1="16" x2="31.5" y2="16" stroke={isNetworkZone ? '#fbbf24' : '#475569'} strokeWidth="1" />
          <line x1="7" y1="10" x2="29" y2="10" stroke={isNetworkZone ? '#fbbf24' : '#334155'} strokeWidth="0.8" />
          <line x1="7" y1="22" x2="29" y2="22" stroke={isNetworkZone ? '#fbbf24' : '#334155'} strokeWidth="0.8" />
          <text x="18" y="39" textAnchor="middle" fill="#94a3b8" fontSize="6.8" fontWeight="800">
            INTERNET
          </text>
        </g>

        {/* ================= ZONE 3: CLOUD & SAAS LOBBY ================= */}
        <rect
          x="378"
          y="10"
          width="172"
          height="196"
          rx="14"
          fill={isCloudZone ? '#8b5cf6' : '#1e293b'}
          fillOpacity={isCloudZone ? 0.12 : 0.35}
          stroke={isCloudZone ? '#8b5cf6' : '#334155'}
          strokeOpacity={isCloudZone ? 0.75 : 0.6}
          strokeWidth={isCloudZone ? 1.8 : 1.2}
        />
        <text x="464" y="27" textAnchor="middle" fill="#c4b5fd" fontSize="9.5" fontWeight="800" letterSpacing="0.8">
          3. CLOUD &amp; SAAS LOBBY
        </text>
        <text x="464" y="38" textAnchor="middle" fill="#94a3b8" fontSize="8">
          Bouncer for SaaS &amp; Shadow IT
        </text>

        {/* Handcrafted Cloud / SaaS silhouette */}
        <g transform="translate(404, 46)">
          <path
            d="M28 46 L108 46 C120 46 128 38 128 28 C128 19 121 12 112 11 C109 3 100 -2 90 -2 C79 -2 70 4 66 12 C62 8 56 6 50 6 C38 6 29 14 28 24 C19 25 13 31 13 38 C13 43 19 46 28 46 Z"
            fill={isCloudZone && !hideGuards && !outcome.blocked ? '#4c0519' : '#0f172a'}
            stroke={isCloudZone ? '#a78bfa' : '#475569'}
            strokeWidth="1.6"
          />
          <text x="72" y="24" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontWeight="900">
            CLOUD / SAAS
          </text>
          <text x="72" y="36" textAnchor="middle" fill="#cbd5e1" fontSize="6.9">
            M365 · Drive · Shadow IT
          </text>
        </g>

        {/* CASB Bouncer shield */}
        <g transform="translate(414, 108)">
          <rect
            x="0"
            y="0"
            width="92"
            height="32"
            rx="9"
            fill={hideGuards ? '#1e293b' : guards.casb ? '#6d28d9' : '#1e293b'}
            stroke={hideGuards ? '#64748b' : guards.casb ? '#c4b5fd' : '#475569'}
            strokeWidth="1.6"
            strokeDasharray={hideGuards ? '3 2' : undefined}
          />
          <text x="46" y="14" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="900">
            {hideGuards ? '? CLOUD GUARD' : guards.casb ? 'CASB ON' : 'CASB OFF'}
          </text>
          <text x="46" y="25" textAnchor="middle" fill={guards.casb && !hideGuards ? '#ede9fe' : '#94a3b8'} fontSize="6.8">
            API + Inline Proxy
          </text>
        </g>

        {/* Handcrafted BYOD Personal Smartphone */}
        <g transform="translate(394, 152)">
          {/* Phone bezel */}
          <rect
            x="0"
            y="0"
            width="24"
            height="42"
            rx="5"
            fill="#0f172a"
            stroke={isCloudZone ? '#f59e0b' : '#475569'}
            strokeWidth="1.6"
          />
          <rect x="3" y="5" width="18" height="30" rx="2" fill="#1e293b" />
          <line x1="9" y1="2.8" x2="15" y2="2.8" stroke="#64748b" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="8" y1="38.2" x2="16" y2="38.2" stroke="#64748b" strokeWidth="1.3" strokeLinecap="round" />
          {/* Phone screen file dot */}
          <rect x="6" y="11" width="12" height="8" rx="1.5" fill="#f59e0b" fillOpacity="0.3" stroke="#f59e0b" strokeWidth="0.8" />
          <text x="32" y="17" fill="#f8fafc" fontSize="8.2" fontWeight="900">
            PERSONAL BYOD
          </text>
          <text x="32" y="28" fill="#94a3b8" fontSize="6.9" fontWeight="600">
            No corporate agent
          </text>
          <text x="32" y="38" fill="#94a3b8" fontSize="6.7">
            Direct to Cloud SaaS
          </text>
        </g>

        {/* ================= ANIMATED DATA ROUTE + PACKET ================= */}
        {/* Ghost full route */}
        <path
          d={path.full}
          fill="none"
          stroke={wireColor}
          strokeOpacity="0.22"
          strokeWidth="3"
          strokeDasharray="4 4"
        />
        {/* Active animated stream */}
        <path
          d={activePath}
          fill="none"
          stroke={wireColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          className="mem-dash-flow"
        />

        {/* Animated Sensitive File Packet moving calmly along the active route */}
        <g key={`${scenarioId}-${replayKey}-${outcome.blocked}-${outcome.stoppedBy ?? 'none'}`}>
          <g transform={reduced ? `translate(${endX}, ${endY})` : undefined}>
            {!reduced && (
              <animateMotion
                dur={outcome.blocked ? '3.8s' : '4.4s'}
                repeatCount="indefinite"
                calcMode="spline"
                keyPoints="0;0;1;1"
                keyTimes="0;0.1;0.88;1"
                keySplines="0 0 1 1;0.42 0 0.58 1;0 0 1 1"
                path={activePath}
              />
            )}
            <rect
              x="-29"
              y="-11"
              width="58"
              height="22"
              rx="6"
              fill={sc.encrypted ? '#0284c7' : '#f59e0b'}
              stroke="#ffffff"
              strokeWidth="1.4"
            />
            <text x="0" y="3.5" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="900">
              {sc.fileTag}
            </text>
          </g>
        </g>

        {/* Impact indicator: Green Shield Stop vs Red Leak Alert */}
        {!hideGuards && (
          <g transform={`translate(${endX}, ${endY})`} className="mem-pop">
            <circle
              cx="0"
              cy="0"
              r="11"
              fill={outcome.blocked ? '#10b981' : '#e11d48'}
              stroke="#ffffff"
              strokeWidth="1.8"
            />
            <text x="0" y="3.5" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">
              {outcome.blocked ? '✓' : '!'}
            </text>
          </g>
        )}

        {/* ================= BOTTOM STATUS VERDICT BAR ================= */}
        <g transform="translate(10, 214)">
          <rect
            x="0"
            y="0"
            width="540"
            height="26"
            rx="10"
            fill={hideGuards ? '#1e293b' : outcome.blocked ? '#064e3b' : '#4c0519'}
            stroke={hideGuards ? '#475569' : outcome.blocked ? '#10b981' : '#f43f5e'}
            strokeWidth="1.2"
          />
          <text
            x="270"
            y="16.5"
            textAnchor="middle"
            fill={hideGuards ? '#fde68a' : outcome.blocked ? '#d1fae5' : '#ffe4e6'}
            fontSize="9.5"
            fontWeight="800"
          >
            {hideGuards
              ? '⚡ SENSITIVE DATA IN MOTION — PICK THE GUARD THAT STANDS ON THIS PATH!'
              : outcome.blocked
                ? `✓ ${outcome.verdict}`
                : `⚠ ${outcome.verdict}`}
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ========================================================================== */
/* LEARN / REVIEW VIEW                                                        */
/* ========================================================================== */

export function DlpCasbView({ mode }: PluginViewProps) {
  // Steps 1..5 walk through the 5 human escape stories; Step 6 shows all 3 guards + CASB pillars & DLP detection.
  const ctl = useStagger(6, 3800, mode === 'learn');
  const [selectedId, setSelectedId] = useState<ScenarioId>('usb');
  const [guards, setGuards] = useState<GuardState>({
    endpoint: true,
    network: true,
    tlsInspect: false,
    casb: true,
  });

  const isAutoPlaying = mode === 'learn' && !ctl.done;
  const activeScenarioId: ScenarioId =
    isAutoPlaying && ctl.shown >= 1 && ctl.shown <= 5
      ? SCENARIOS[ctl.shown - 1].id
      : selectedId;

  const activeScenario = scenarioById(activeScenarioId);

  // Sync guard state cleanly to each guided story during Learn playback so the learner sees each exact contrast!
  useEffect(() => {
    if (isAutoPlaying && ctl.shown >= 1 && ctl.shown <= 5) {
      setGuards(SCENARIOS[ctl.shown - 1].idealGuards);
    } else if (ctl.done && mode === 'learn') {
      // On Step 6 completion, show full defense-in-depth!
      setGuards({ endpoint: true, network: true, tlsInspect: true, casb: true });
    }
  }, [isAutoPlaying, ctl.shown, ctl.done, mode]);

  const chooseStory = (id: ScenarioId) => {
    if (!ctl.done) ctl.showAll();
    setSelectedId(id);
    // Start with the educational default for that story (e.g. HTTPS starts with TLS off so you can feel the trap!)
    setGuards(scenarioById(id).idealGuards);
  };

  const toggleGuard = (key: keyof GuardState) => {
    if (!ctl.done) ctl.showAll();
    setGuards((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Enabling TLS inspection automatically ensures Network DLP is on
      if (key === 'tlsInspect' && next.tlsInspect) next.network = true;
      if (key === 'network' && !next.network) next.tlsInspect = false;
      return next;
    });
  };

  const outcome = evaluateLeak(activeScenarioId, guards);

  return (
    <div className="space-y-3">
      {mode === 'learn' && (
        <PlaybackBar ctl={ctl} total={6} label="Follow the file — see which guard stands on its path" />
      )}

      {/* Scenario story pills (clickable anytime to jump right into interactive sandbox!) */}
      <div className="flex flex-wrap gap-1.5">
        {SCENARIOS.map((sc, i) => {
          const active = activeScenarioId === sc.id;
          const Icon =
            sc.id === 'usb'
              ? Usb
              : sc.id === 'email'
                ? Network
                : sc.id === 'https'
                  ? Lock
                  : sc.id === 'cloud_byod'
                    ? Smartphone
                    : Coffee;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => chooseStory(sc.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                active
                  ? 'border-violet-500 bg-violet-600 text-white shadow-xs'
                  : ctl.done || ctl.shown > i
                    ? 'border-slate-200/80 bg-white text-slate-700 hover:border-violet-400/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                    : 'border-dashed border-slate-200/70 text-slate-400 opacity-50 dark:border-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {sc.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Live animated 3-zone spatial map */}
      <DlpJourneySvg
        scenarioId={activeScenarioId}
        guards={guards}
        replayKey={`${activeScenarioId}-${Number(guards.endpoint)}${Number(guards.network)}${Number(guards.tlsInspect)}${Number(guards.casb)}`}
      />

      {/* Human story caption + quick TLS button when on HTTPS trap */}
      <div
        key={activeScenarioId}
        className={`mem-fade-up flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-xs leading-relaxed ${
          outcome.blocked
            ? 'border-emerald-500/30 bg-emerald-500/5 text-slate-800 dark:text-slate-100'
            : 'border-rose-500/35 bg-rose-500/10 text-slate-800 dark:text-slate-100'
        }`}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-bold text-slate-900 dark:text-white">{activeScenario.humanTitle}</div>
          <p className="text-slate-600 dark:text-slate-300">{activeScenario.story}</p>
          <p className="font-semibold text-violet-700 dark:text-violet-300">{activeScenario.takeaway}</p>
        </div>
        {activeScenarioId === 'https' && (
          <button
            type="button"
            onClick={() => toggleGuard('tlsInspect')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition ${
              guards.tlsInspect ? 'bg-teal-600 hover:bg-teal-500' : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            {guards.tlsInspect ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {guards.tlsInspect ? 'TLS Inspect: ON' : 'Turn ON TLS Inspect'}
          </button>
        )}
      </div>

      {/* Meet the 3 Guards — interactive ON/OFF toggle cards */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span>Tap any guard to toggle it ON / OFF and test if the file leaks:</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {/* Guard 1: Endpoint DLP */}
          <button
            type="button"
            onClick={() => toggleGuard('endpoint')}
            aria-pressed={guards.endpoint}
            className={`flex flex-col rounded-2xl border p-3 text-left transition ${
              guards.endpoint
                ? 'border-emerald-500/50 bg-emerald-500/10 ring-1 ring-emerald-500/30'
                : 'border-slate-200/80 bg-white opacity-75 hover:opacity-100 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                <Laptop className="h-4 w-4" /> Endpoint DLP
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  guards.endpoint ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {guards.endpoint ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="mt-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              “Bodyguard on the laptop”
            </div>
            <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              <li>• Stops USB, print, clipboard, screenshots</li>
              <li>• Works offline / coffee shop</li>
              <li className="text-amber-700 dark:text-amber-300">• Blind spot: unmanaged BYOD devices</li>
            </ul>
          </button>

          {/* Guard 2: Network DLP (+ TLS Inspect sub-toggle) */}
          <div
            className={`flex flex-col rounded-2xl border p-3 text-left transition ${
              guards.network
                ? 'border-sky-500/50 bg-sky-500/10 ring-1 ring-sky-500/30'
                : 'border-slate-200/80 bg-white opacity-75 hover:opacity-100 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleGuard('network')}
              aria-pressed={guards.network}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-700 dark:text-sky-300">
                <Network className="h-4 w-4" /> Network DLP
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  guards.network ? 'bg-sky-600 text-white' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {guards.network ? 'ON' : 'OFF'}
              </span>
            </button>
            <div className="mt-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              “Customs gate at office egress”
            </div>
            <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              <li>• Scans SMTP, HTTP, FTP (no agent needed)</li>
              <li className="text-amber-700 dark:text-amber-300">• Blind to USB, off-LAN &amp; uninspected TLS</li>
            </ul>
            <button
              type="button"
              onClick={() => toggleGuard('tlsInspect')}
              aria-pressed={guards.tlsInspect}
              className={`mt-2 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                guards.tlsInspect
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-200/80 text-slate-700 hover:bg-slate-300/80 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Lock className="h-3 w-3" /> TLS Inspection: {guards.tlsInspect ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Guard 3: CASB */}
          <button
            type="button"
            onClick={() => toggleGuard('casb')}
            aria-pressed={guards.casb}
            className={`flex flex-col rounded-2xl border p-3 text-left transition ${
              guards.casb
                ? 'border-violet-500/50 bg-violet-500/10 ring-1 ring-violet-500/30'
                : 'border-slate-200/80 bg-white opacity-75 hover:opacity-100 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-violet-700 dark:text-violet-300">
                <Cloud className="h-4 w-4" /> CASB
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  guards.casb ? 'bg-violet-600 text-white' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {guards.casb ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="mt-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              “Bouncer at the cloud lobby”
            </div>
            <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              <li>• Finds Shadow IT &amp; governs SaaS apps</li>
              <li>• Blocks BYOD downloads &amp; public links</li>
              <li className="text-amber-700 dark:text-amber-300">• Blind spot: local USB / printing</li>
            </ul>
          </button>
        </div>
      </div>

      {/* Step 6 / Review: Extra CISSP high-yield clarity (CASB 4 Pillars + Modes + DLP Detection) */}
      {(ctl.shown >= 6 || ctl.done) && (
        <div className="mem-fade-up grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-violet-700 dark:text-violet-300">
              <Sparkles className="h-3.5 w-3.5" /> CASB’s 4 CISSP Pillars
            </div>
            <strong>1. Visibility</strong> (Shadow IT) · <strong>2. Data Security</strong> (Cloud DLP) ·{' '}
            <strong>3. Threat Protection</strong> (anomalies) · <strong>4. Compliance</strong> (HIPAA/GDPR/PCI).
          </div>
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-sky-700 dark:text-sky-300">
              <Cloud className="h-3.5 w-3.5" /> CASB API vs. Inline Proxy
            </div>
            <strong>API mode</strong> scans files already sitting in SaaS (data at rest).{' '}
            <strong>Inline proxy</strong> blocks risky uploads/downloads in real time — even on BYOD.
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
              <FileWarning className="h-3.5 w-3.5" /> How DLP Spots Secrets
            </div>
            <strong>Regex / patterns</strong> (SSNs, cards), <strong>Exact Data Matching / Fingerprinting</strong>{' '}
            (hashes of real records, low false positives), and <strong>Classification labels</strong>.
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* INTERACTIVE PRACTICE / RECALL GAME — "STOP THE LEAK!"                      */
/* ========================================================================== */

interface PracticeCase {
  scenarioId: ScenarioId;
  story: string;
  answer: GuardChoice;
  whyRight: string;
  whyWrong: Partial<Record<GuardChoice, string>>;
}

const CHOICE_META: Record<GuardChoice, { label: string; sub: string; guards: GuardState }> = {
  endpoint: {
    label: 'Endpoint DLP',
    sub: 'Agent on the laptop / device',
    guards: { endpoint: true, network: false, tlsInspect: false, casb: false },
  },
  network: {
    label: 'Network DLP',
    sub: 'Sensor at the office egress gate',
    guards: { endpoint: false, network: true, tlsInspect: false, casb: false },
  },
  network_tls: {
    label: 'Network DLP + TLS Inspect',
    sub: 'Decrypts & scans HTTPS at egress',
    guards: { endpoint: false, network: true, tlsInspect: true, casb: false },
  },
  casb: {
    label: 'CASB',
    sub: 'Cloud / SaaS & Shadow IT broker',
    guards: { endpoint: false, network: false, tlsInspect: false, casb: true },
  },
};

const PRACTICE_POOL: PracticeCase[] = [
  {
    scenarioId: 'usb',
    story: 'An employee plugs a personal USB thumb drive into a corporate laptop to copy a customer database export.',
    answer: 'endpoint',
    whyRight: 'USB copies happen locally on the device and never touch the network — only Endpoint DLP can block them.',
    whyWrong: {
      network: 'Network DLP sits at the office perimeter and never sees local USB ports.',
      network_tls: 'TLS inspection only decrypts network traffic; a USB copy never crosses the network.',
      casb: 'CASB governs cloud SaaS apps, not physical USB ports on a laptop.',
    },
  },
  {
    scenarioId: 'email',
    story: 'You must catch unencrypted outbound SMTP emails and FTP transfers containing credit card numbers across the corporate LAN without installing agents on contractor devices.',
    answer: 'network',
    whyRight: 'Network DLP inspects egress protocols (SMTP, HTTP, FTP) at the corporate boundary with zero endpoint agents required.',
    whyWrong: {
      endpoint: 'The requirement explicitly covers unmanaged contractor devices with no corporate agent installed.',
      network_tls: 'The traffic here is already unencrypted SMTP/FTP — standard Network DLP handles it directly.',
      casb: 'CASB focuses on cloud SaaS services, not general on-prem SMTP/FTP egress.',
    },
  },
  {
    scenarioId: 'https',
    story: 'Your perimeter Network DLP is missing sensitive files uploaded from an unmanaged on-prem workstation over encrypted HTTPS. What control upgrade closes this blind spot at the gateway?',
    answer: 'network_tls',
    whyRight: 'Network DLP is blind to encrypted traffic until paired with TLS inspection to decrypt and scan inside the HTTPS tunnel.',
    whyWrong: {
      network: 'Plain Network DLP without TLS inspection sees only unreadable ciphertext on HTTPS.',
      endpoint: 'The workstation is unmanaged (no agent) and the question asks how to fix the gateway blind spot.',
      casb: 'CASB governs SaaS apps, not arbitrary encrypted outbound HTTPS sites from the corporate LAN.',
    },
  },
  {
    scenarioId: 'cloud_byod',
    story: 'Employees are signing up for unsanctioned file-sharing sites ("Shadow IT") using corporate emails and uploading internal decks.',
    answer: 'casb',
    whyRight: 'Discovering Shadow IT and enforcing cloud usage policies is a core pillar of a CASB (Cloud Access Security Broker).',
    whyWrong: {
      endpoint: 'Endpoint DLP does not provide SaaS Shadow IT discovery or cloud-app governance across unmanaged devices.',
      network: 'Network DLP only checks corporate LAN egress and cannot govern cloud tenants or off-network SaaS use.',
      network_tls: 'Decrypting office web traffic alone does not govern cloud app permissions or off-network Shadow IT.',
    },
  },
  {
    scenarioId: 'coffee',
    story: 'A sales director working offline at an airport lounge tries to print confidential merger slides and copy tables to a local drive.',
    answer: 'endpoint',
    whyRight: 'Endpoint DLP runs directly on the laptop OS, so print/clipboard/USB restrictions still enforce completely off-network.',
    whyWrong: {
      network: 'The laptop is offline at an airport — traffic is not crossing the corporate perimeter.',
      network_tls: 'There is no corporate network egress or HTTPS tunnel involved in local printing.',
      casb: 'CASB sits in the cloud and cannot stop local printing or offline file copies on a laptop.',
    },
  },
  {
    scenarioId: 'cloud_byod',
    story: 'An executive logs into corporate Microsoft 365 from an unmanaged personal iPad at home and tries to share a "Confidential" folder with "Anyone on the Internet".',
    answer: 'casb',
    whyRight: 'CASB enforces cloud DLP policies via API/proxy directly on SaaS tenants — even when accessed from unmanaged BYOD devices at home.',
    whyWrong: {
      endpoint: 'You cannot rely on a corporate Endpoint DLP agent on an unmanaged personal iPad.',
      network: 'The executive is at home going straight to M365, never passing through the corporate office network.',
      network_tls: 'The corporate perimeter firewall is not even in the path between a home iPad and Microsoft 365.',
    },
  },
  {
    scenarioId: 'https',
    story: 'An attacker compromises an unmonitored Linux appliance inside the data center and exfiltrates database dumps via encrypted TLS POST requests across the corporate firewall.',
    answer: 'network_tls',
    whyRight: 'With no endpoint agent on the appliance, Network DLP + TLS Inspection at the egress firewall is needed to see inside the encrypted exfiltration stream.',
    whyWrong: {
      network: 'Without TLS inspection, Network DLP cannot read the payload inside encrypted TLS POST requests.',
      endpoint: 'The compromised appliance has no Endpoint DLP agent.',
      casb: 'Exfiltration to an attacker web server over HTTPS is not a sanctioned SaaS tenant managed by a CASB.',
    },
  },
  {
    scenarioId: 'usb',
    story: 'Finance staff keep copying customer PII out of spreadsheets onto their clipboard and pasting it into local unapproved apps and removable drives.',
    answer: 'endpoint',
    whyRight: 'Clipboard monitoring, local app restrictions, and removable media control all happen inside the OS via Endpoint DLP.',
    whyWrong: {
      network: 'Clipboard copy-paste and removable drives never cross a network interface.',
      network_tls: 'Network TLS inspection cannot observe local OS clipboard or USB actions.',
      casb: 'CASB operates in the cloud layer and cannot block local clipboard or USB transfers.',
    },
  },
];

const CHOICES: GuardChoice[] = ['endpoint', 'network', 'network_tls', 'casb'];

export function DlpCasbRecall({ props, onComplete }: RecallGameProps) {
  const count = typeof props.rounds === 'number' ? Math.max(4, Math.min(PRACTICE_POOL.length, props.rounds)) : 8;
  const rounds = useMemo(() => shuffle(PRACTICE_POOL).slice(0, count), [count]);

  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<GuardChoice | null>(null);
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
  const answered = picked !== null;
  const isRight = picked === round.answer;

  const advance = (nextRes: boolean[], nextMisses: string[]) => {
    if (autoTimer.current) {
      window.clearTimeout(autoTimer.current);
      autoTimer.current = null;
    }
    if (idx + 1 >= rounds.length) {
      onComplete({
        correct: nextRes.filter(Boolean).length,
        total: rounds.length,
        hintsUsed: 0,
        durationMs: Date.now() - start,
        misses: nextMisses,
      });
    } else {
      setIdx(idx + 1);
      setPicked(null);
    }
  };

  const choose = (choice: GuardChoice) => {
    if (answered) return;
    setPicked(choice);
    const ok = choice === round.answer;
    if (!ok) shake(choice);
    const nextRes = [...results, ok];
    const nextMisses = ok
      ? misses
      : [
          ...misses,
          `Picked ${CHOICE_META[choice].label} instead of ${CHOICE_META[round.answer].label}: ${round.whyRight}`,
        ];
    setResults(nextRes);
    setMisses(nextMisses);
    if (ok) {
      autoTimer.current = window.setTimeout(() => advance(nextRes, nextMisses), 1400);
    }
  };

  // Visual guards shown on the SVG: hidden before choosing; once chosen, show ONLY the guard the learner picked so they SEE it block or let the file leak!
  const previewGuards: GuardState = picked
    ? CHOICE_META[picked].guards
    : { endpoint: false, network: false, tlsInspect: false, casb: false };

  const recallOutcome: EvalOutcome | undefined = picked
    ? picked === round.answer
      ? {
          blocked: true,
          stoppedBy: picked,
          verdict: `STOPPED by ${CHOICE_META[picked].label} — right guard on this escape path!`,
        }
      : {
          blocked: false,
          stoppedBy: null,
          verdict: `SLIPPED PAST ${CHOICE_META[picked].label}! Needed ${CHOICE_META[round.answer].label}.`,
        }
    : undefined;

  return (
    <div>
      <GameHeader
        title="Stop the Leak!"
        instructions="Watch where the sensitive file is trying to escape, then deploy the ONE guard that stands on its path."
        round={idx}
        rounds={rounds.length}
        results={results}
      />

      <div key={idx} className="mem-fade-up space-y-3">
        <DlpJourneySvg
          scenarioId={round.scenarioId}
          guards={previewGuards}
          hideGuards={!answered}
          forceOutcome={recallOutcome}
          replayKey={`${idx}-${picked ?? 'idle'}`}
        />

        <p className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
          {round.story}
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          {CHOICES.map((c) => {
            const meta = CHOICE_META[c];
            const tone = !answered
              ? choiceIdle
              : c === round.answer
                ? choiceRight
                : c === picked
                  ? choiceWrong
                  : choiceDim;
            return (
              <button
                key={c}
                type="button"
                disabled={answered}
                onClick={() => choose(c)}
                className={`${choiceBtn} ${tone} flex items-center justify-between gap-2 ${
                  isShaking(c) ? 'mem-shake' : ''
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{meta.label}</span>
                  <span className="block text-[11px] opacity-75">{meta.sub}</span>
                </span>
                {answered && c === round.answer && <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />}
                {answered && c === picked && c !== round.answer && <ShieldOff className="h-4 w-4 shrink-0 text-rose-500" />}
              </button>
            );
          })}
        </div>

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
                <strong>{isRight ? 'Leak stopped!' : 'It slipped past!'} </strong>
                {isRight
                  ? round.whyRight
                  : `${round.whyWrong[picked!] ?? ''} Right answer: ${CHOICE_META[round.answer].label} — ${round.whyRight}`}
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
