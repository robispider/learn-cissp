/**
 * Plugin: ieee-802-1 — Visual, animated & interactive guide to High-Yield IEEE 802.1 Standards for CISSP.
 *
 * Unifying mental model:
 *   All IEEE 802.1 standards live at Layer 2 (Data Link) — they are the port locks, VLAN tags,
 *   wire encryptors, loop-stoppers, neighbor beacons, and VIP priority lanes of your LAN.
 *
 *   - 802.1X      (X = eXclude)         Port-Based NAC (Supplicant -> Authenticator -> RADIUS)
 *   - 802.1Q      (Q = Quarantine tag)  4-byte VLAN Tagging across trunks
 *   - 802.1AE     (AE = Auth Encrypt)   MACsec hop-by-hop L2 AES-GCM encryption
 *   - 802.1D / 1w (D = Don't loop)      STP / Rapid RSTP prevents broadcast storms
 *   - 802.1AB     (AB = About neighbors) LLDP neighbor discovery (recon risk on edge ports)
 *   - 802.1p      (p = Priority lane)   Layer 2 CoS / QoS priority bits inside 802.1Q
 *
 * props (all optional):
 *   rounds?: number   total interactive practice rounds (default 8: 4 visual IDs + 4 CISSP scenarios)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Gauge,
  GitBranch,
  KeyRound,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tags,
  X,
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

type StdId = '802.1X' | '802.1Q' | '802.1AE' | '802.1D' | '802.1AB' | '802.1p';

interface StdSpec {
  id: StdId;
  displayCode: string;
  name: string;
  letterHook: string;
  hookDetail: string;
  ciaPillar: 'Access Control' | 'Segmentation' | 'Confidentiality & Integrity' | 'Availability' | 'Recon Risk' | 'Availability (QoS)';
  summary: string;
  examTrap: string;
  toggleOnLabel: string;
  toggleOffLabel: string;
  onStatus: string;
  offStatus: string;
  accentText: string;
  softBox: string;
  ringCls: string;
  pillBg: string;
  strokeHex: string;
}

const STANDARDS: StdSpec[] = [
  {
    id: '802.1X',
    displayCode: '802.1X',
    name: 'Port-Based Network Access Control (PNAC)',
    letterHook: 'X = eXclude until authenticated',
    hookDetail: 'Locks switch ports & Wi-Fi APs until RADIUS approves EAP credentials',
    ciaPillar: 'Access Control',
    summary: 'Three roles: Supplicant (laptop) → Authenticator (switch/AP) → Authentication Server (RADIUS). Strongest common EAP method: EAP-TLS (mutual certificates).',
    examTrap: 'The switch or wireless AP is the Authenticator (gatekeeper), NOT the Authentication Server (RADIUS).',
    toggleOnLabel: 'Valid EAP-TLS Cert',
    toggleOffLabel: 'Rogue Laptop (Reject)',
    onStatus: 'RADIUS ACCEPT → Switch port unlocked & traffic flows!',
    offStatus: 'RADIUS REJECT → Port stays locked (802.1X blocks rogue device)!',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    softBox: 'border-emerald-500/35 bg-emerald-500/10',
    ringCls: 'ring-emerald-500',
    pillBg: 'bg-emerald-600',
    strokeHex: '#10b981',
  },
  {
    id: '802.1Q',
    displayCode: '802.1Q',
    name: 'VLAN Tagging (Virtual LANs)',
    letterHook: 'Q = Quarantine tag',
    hookDetail: 'Stamps a 4-byte VLAN ID tag onto Ethernet frames over switch trunks',
    ciaPillar: 'Segmentation',
    summary: 'Carries multiple isolated logical networks (Finance, HR, Guest) across a single trunk cable by inserting a 4-byte 802.1Q header.',
    examTrap: 'VLANs alone are vulnerable to VLAN hopping (Switch Spoofing & Double Tagging). Disable DTP and move off default Native VLAN 1.',
    toggleOnLabel: 'Hardened Trunk',
    toggleOffLabel: 'Double-Tag Attack',
    onStatus: '4-byte 802.1Q tags isolate Finance (VLAN 10) & Guest (VLAN 30).',
    offStatus: 'DOUBLE-TAGGING RISK! Misconfigured Native VLAN 1 leaks into Victim VLAN!',
    accentText: 'text-violet-600 dark:text-violet-400',
    softBox: 'border-violet-500/35 bg-violet-500/10',
    ringCls: 'ring-violet-500',
    pillBg: 'bg-violet-600',
    strokeHex: '#8b5cf6',
  },
  {
    id: '802.1AE',
    displayCode: '802.1AE',
    name: 'MACsec (Layer 2 Encryption)',
    letterHook: 'AE = Authenticated Encryption',
    hookDetail: 'Hop-by-hop AES-GCM encryption + integrity directly on Ethernet wires',
    ciaPillar: 'Confidentiality & Integrity',
    summary: 'Encrypts and authenticates almost the entire Ethernet frame hop-by-hop between LAN neighbors — protecting ARP, DHCP, and payloads from wiretaps.',
    examTrap: 'MACsec (802.1AE) = Layer 2 hop-by-hop LAN security. Do not confuse with IPsec (Layer 3 end-to-end) or TLS (Layer 4/7).',
    toggleOnLabel: 'MACsec ON (AES-GCM)',
    toggleOffLabel: 'MACsec OFF (Plain L2)',
    onStatus: 'AES-GCM + ICV shields frames — wiretapper sees only ciphertext!',
    offStatus: 'UNENCRYPTED LAN! Wiretapper sniffs plaintext ARP & frame payloads!',
    accentText: 'text-cyan-600 dark:text-cyan-400',
    softBox: 'border-cyan-500/35 bg-cyan-500/10',
    ringCls: 'ring-cyan-500',
    pillBg: 'bg-cyan-600',
    strokeHex: '#06b6d4',
  },
  {
    id: '802.1D',
    displayCode: '802.1D / 1w',
    name: 'Spanning Tree Protocol (STP / RSTP)',
    letterHook: 'D = Don’t loop (w = Rapid)',
    hookDetail: 'Blocks redundant switch links to prevent Layer 2 broadcast storms',
    ciaPillar: 'Availability',
    summary: 'Elects a Root Bridge and puts redundant switch paths in Blocking state so broadcast frames cannot loop endlessly. 802.1w (RSTP) converges in seconds.',
    examTrap: 'Attackers send spoofed high-priority BPDUs to hijack the Root Bridge and MitM traffic — defend with BPDU Guard & Root Guard.',
    toggleOnLabel: 'STP Active (Loop Safe)',
    toggleOffLabel: 'STP Disabled (Storm!)',
    onStatus: 'Redundant link logically BLOCKED — zero loop, failover stays ready!',
    offStatus: 'BROADCAST STORM! Frames loop endlessly and crash LAN availability!',
    accentText: 'text-amber-600 dark:text-amber-400',
    softBox: 'border-amber-500/35 bg-amber-500/10',
    ringCls: 'ring-amber-500',
    pillBg: 'bg-amber-600',
    strokeHex: '#f59e0b',
  },
  {
    id: '802.1AB',
    displayCode: '802.1AB',
    name: 'LLDP (Link Layer Discovery Protocol)',
    letterHook: 'AB = About neighbors',
    hookDetail: 'Vendor-neutral Layer 2 neighbor advertisement (open alternative to Cisco CDP)',
    ciaPillar: 'Recon Risk',
    summary: 'Switches, VoIP phones, and routers advertise device model, firmware, port ID, and VLAN info to directly connected neighbors.',
    examTrap: 'Information disclosure risk! Disable LLDP (and CDP) on untrusted user-facing access ports so attackers cannot fingerprint your switches.',
    toggleOnLabel: 'Edge LLDP Disabled (Safe)',
    toggleOffLabel: 'Edge LLDP Exposed (Recon)',
    onStatus: 'Hardened: VoIP port works, attacker wall jack receives zero switch info.',
    offStatus: 'RECON LEAK! Attacker harvests Switch Model, OS version & Voice VLAN!',
    accentText: 'text-rose-600 dark:text-rose-400',
    softBox: 'border-rose-500/35 bg-rose-500/10',
    ringCls: 'ring-rose-500',
    pillBg: 'bg-rose-600',
    strokeHex: '#f43f5e',
  },
  {
    id: '802.1p',
    displayCode: '802.1p',
    name: 'Class of Service (Layer 2 QoS)',
    letterHook: 'p = Priority lane',
    hookDetail: '3-bit priority tag (8 levels, 0–7) riding INSIDE the 802.1Q header',
    ciaPillar: 'Availability (QoS)',
    summary: 'Prioritizes real-time traffic like VoIP voice, video, and critical security alerts ahead of bulk file downloads during switch congestion.',
    examTrap: '802.1p has no standalone header of its own — its 3-bit Priority Code Point (PCP) lives inside the 4-byte 802.1Q VLAN tag!',
    toggleOnLabel: '802.1p Priority ON',
    toggleOffLabel: 'No Priority (FIFO Queue)',
    onStatus: 'VoIP (PCP 6) takes the VIP express lane — crystal-clear audio under load!',
    offStatus: 'CONGESTION! VoIP voice packets stall behind massive bulk downloads!',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    softBox: 'border-indigo-500/35 bg-indigo-500/10',
    ringCls: 'ring-indigo-500',
    pillBg: 'bg-indigo-600',
    strokeHex: '#6366f1',
  },
];

const stdById = (id: StdId) => STANDARDS.find((s) => s.id === id)!;

const STD_ICON: Record<StdId, typeof KeyRound> = {
  '802.1X': KeyRound,
  '802.1Q': Tags,
  '802.1AE': Lock,
  '802.1D': GitBranch,
  '802.1AB': Radio,
  '802.1p': Gauge,
};

/* ========================================================================== */
/* HANDCRAFTED VECTOR NETWORK HARDWARE ILLUSTRATIONS                          */
/* ========================================================================== */

/** Realistic 1U Ethernet Switch with RJ-45 ports, link LEDs & optional lock/crown indicator. */
function SwitchDevice({
  x,
  y,
  label,
  sub,
  accent = '#38bdf8',
  status = 'ok',
  crown = false,
  compact = false,
}: {
  x: number;
  y: number;
  label: string;
  sub?: string;
  accent?: string;
  status?: 'ok' | 'blocked' | 'danger';
  crown?: boolean;
  compact?: boolean;
}) {
  const w = compact ? 88 : 108;
  const h = compact ? 34 : 40;
  const ports = compact ? 5 : 6;
  const ledColor = status === 'danger' ? '#f43f5e' : status === 'blocked' ? '#f59e0b' : '#22c55e';
  return (
    <g transform={`translate(${x - w / 2}, ${y - h / 2})`}>
      {/* Subtle 3D top bevel */}
      <polygon
        points={`4,0 ${w - 4},0 ${w},6 0,6`}
        fill="#334155"
        stroke={accent}
        strokeOpacity="0.45"
        strokeWidth="0.8"
      />
      {/* Main 1U chassis */}
      <rect
        x="0"
        y="5"
        width={w}
        height={h - 5}
        rx="4"
        fill="#1e293b"
        stroke={status === 'danger' ? '#f43f5e' : accent}
        strokeWidth="1.5"
      />
      {/* Left status LED column */}
      <circle cx="8" cy="14" r="2" fill={ledColor} />
      <circle cx="8" cy="21" r="2" fill={accent} />
      <circle cx="8" cy="28" r="1.8" fill="#64748b" />
      {/* RJ-45 Ethernet port bank */}
      {Array.from({ length: ports }, (_, i) => {
        const px = 17 + i * (compact ? 12.5 : 13.5);
        return (
          <g key={i} transform={`translate(${px}, 13)`}>
            <rect x="0" y="0" width="9.5" height="9" rx="1.5" fill="#020617" stroke="#475569" strokeWidth="0.9" />
            <rect x="2.5" y="1" width="4.5" height="2" fill="#334155" />
            <circle cx="4.75" cy="13" r="1.4" fill={i % 2 === 0 ? ledColor : '#38bdf8'} />
          </g>
        );
      })}
      {/* Optional Root Bridge crown badge */}
      {crown && (
        <g transform={`translate(${w / 2 - 11}, -14)`}>
          <polygon
            points="2,12 0,3 6,7 11,1 16,7 22,3 20,12"
            fill="#facc15"
            stroke="#ca8a04"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </g>
      )}
      {/* Labels below chassis */}
      <text x={w / 2} y={h + 13} textAnchor="middle" fill="#f8fafc" fontSize="8.8" fontWeight="900">
        {label}
      </text>
      {sub && (
        <text x={w / 2} y={h + 23.5} textAnchor="middle" fill="#94a3b8" fontSize="7.4" fontWeight="600">
          {sub}
        </text>
      )}
    </g>
  );
}

/** Realistic Laptop / Workstation silhouette with screen, keyboard deck & status badge. */
function LaptopDevice({
  x,
  y,
  label,
  sub,
  accent = '#10b981',
  screenText,
  danger = false,
  compact = false,
}: {
  x: number;
  y: number;
  label: string;
  sub?: string;
  accent?: string;
  screenText?: string;
  danger?: boolean;
  compact?: boolean;
}) {
  const s = compact ? 0.8 : 1;
  const stroke = danger ? '#f43f5e' : accent;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform={`scale(${s}) translate(-34, -26)`}>
        {/* Display bezel */}
        <rect x="6" y="0" width="56" height="36" rx="4" fill="#0f172a" stroke={stroke} strokeWidth="1.6" />
        <rect x="10" y="4" width="48" height="28" rx="2" fill={danger ? '#3b0712' : '#1e293b'} />
        {/* Screen UI hints */}
        <line x1="14" y1="10" x2="34" y2="10" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        <line x1="14" y1="15" x2="46" y2="15" stroke="#475569" strokeWidth="1.3" strokeLinecap="round" />
        {screenText && (
          <text x="34" y="27" textAnchor="middle" fill={danger ? '#fda4af' : '#e2e8f0'} fontSize="7.2" fontWeight="800">
            {screenText}
          </text>
        )}
        {/* Hinged base deck */}
        <polygon points="0,37 68,37 63,43 5,43" fill="#475569" stroke="#94a3b8" strokeWidth="0.7" />
        <rect x="27" y="38.5" width="14" height="2" rx="1" fill="#1e293b" />
      </g>
      <text x="0" y={compact ? 25 : 30} textAnchor="middle" fill="#f8fafc" fontSize="8.6" fontWeight="900">
        {label}
      </text>
      {sub && (
        <text x="0" y={compact ? 34.5 : 40} textAnchor="middle" fill={danger ? '#fda4af' : '#94a3b8'} fontSize="7.2" fontWeight="700">
          {sub}
        </text>
      )}
    </g>
  );
}

/** Realistic 3-bay Server Tower (RADIUS / Finance Server). */
function ServerTowerDevice({
  x,
  y,
  label,
  sub,
  accent = '#a78bfa',
  statusColor = '#22c55e',
  compact = false,
}: {
  x: number;
  y: number;
  label: string;
  sub?: string;
  accent?: string;
  statusColor?: string;
  compact?: boolean;
}) {
  const s = compact ? 0.78 : 1;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform={`scale(${s}) translate(-25, -30)`}>
        <rect x="0" y="0" width="50" height="58" rx="5" fill="#1e293b" stroke={accent} strokeWidth="1.6" />
        {[6, 22, 38].map((by, idx) => (
          <g key={by} transform={`translate(5, ${by})`}>
            <rect x="0" y="0" width="40" height="12" rx="2" fill="#0f172a" stroke="#334155" strokeWidth="0.9" />
            <circle cx="6" cy="6" r="1.8" fill={idx === 0 ? statusColor : accent} />
            <line x1="12" y1="4.5" x2="35" y2="4.5" stroke="#475569" strokeWidth="1.2" />
            <line x1="12" y1="8" x2="29" y2="8" stroke="#334155" strokeWidth="1.1" />
          </g>
        ))}
      </g>
      <text x="0" y={compact ? 32 : 40} textAnchor="middle" fill="#f8fafc" fontSize="8.6" fontWeight="900">
        {label}
      </text>
      {sub && (
        <text x="0" y={compact ? 41.5 : 50} textAnchor="middle" fill={statusColor} fontSize="7.4" fontWeight="800">
          {sub}
        </text>
      )}
    </g>
  );
}

/** Realistic VoIP Desk Phone with handset cradle, LCD screen, and keypad. */
function VoipPhoneDevice({ x, y, label, sub }: { x: number; y: number; label: string; sub: string }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform="translate(-32, -21)">
        {/* Phone body */}
        <rect x="4" y="4" width="58" height="36" rx="6" fill="#1e293b" stroke="#10b981" strokeWidth="1.5" />
        {/* Handset on left */}
        <rect x="0" y="2" width="14" height="40" rx="6" fill="#334155" stroke="#6ee7b7" strokeWidth="1.2" />
        {/* LCD screen */}
        <rect x="19" y="9" width="38" height="13" rx="2" fill="#064e3b" stroke="#10b981" strokeWidth="0.8" />
        <text x="38" y="18" textAnchor="middle" fill="#a7f3d0" fontSize="6.5" fontWeight="800">
          SIP · V50
        </text>
        {/* Dial keypad dots */}
        {[27, 35, 43, 51].map((kx) =>
          [27, 33].map((ky) => <circle key={`${kx}-${ky}`} cx={kx} cy={ky} r="1.5" fill="#64748b" />)
        )}
      </g>
      <text x="0" y="30" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontWeight="900">
        {label}
      </text>
      <text x="0" y="40" textAnchor="middle" fill="#6ee7b7" fontSize="7.2" fontWeight="700">
        {sub}
      </text>
    </g>
  );
}

/** RJ-45 Ethernet Wall Jack faceplate (for untrusted lobby port / recon). */
function WallJackDevice({ x, y, label, sub, exposed }: { x: number; y: number; label: string; sub: string; exposed: boolean }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform="translate(-22, -22)">
        <rect
          x="0"
          y="0"
          width="44"
          height="42"
          rx="5"
          fill={exposed ? '#3b0712' : '#1e293b'}
          stroke={exposed ? '#f43f5e' : '#64748b'}
          strokeWidth="1.6"
        />
        {/* Mounting screws */}
        <circle cx="22" cy="5.5" r="1.4" fill="#64748b" />
        <circle cx="22" cy="36.5" r="1.4" fill="#64748b" />
        {/* RJ-45 socket */}
        <rect x="13" y="13" width="18" height="16" rx="2" fill="#020617" stroke={exposed ? '#fb7185' : '#94a3b8'} strokeWidth="1.1" />
        <rect x="18" y="13" width="8" height="4" fill="#334155" />
      </g>
      <text x="0" y="30" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontWeight="900">
        {label}
      </text>
      <text x="0" y="40" textAnchor="middle" fill={exposed ? '#fda4af' : '#6ee7b7'} fontSize="7.2" fontWeight="700">
        {sub}
      </text>
    </g>
  );
}

/** Inline cable wiretap clamp + sniffer console (for 802.1AE MACsec). */
function SnifferDevice({ x, y, encrypted }: { x: number; y: number; encrypted: boolean }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Tap collar on wire above */}
      <rect x="-8" y="-44" width="16" height="10" rx="3" fill={encrypted ? '#334155' : '#e11d48'} stroke="#f8fafc" strokeWidth="1" />
      <line x1="0" y1="-34" x2="0" y2="-16" stroke={encrypted ? '#475569' : '#f43f5e'} strokeWidth="2" strokeDasharray="3 3" />
      {/* Sniffer terminal chassis */}
      <rect
        x="-74"
        y="-16"
        width="148"
        height="40"
        rx="8"
        fill={encrypted ? '#0f172a' : '#3b0712'}
        stroke={encrypted ? '#475569' : '#f43f5e'}
        strokeWidth="1.5"
      />
      <circle cx="-62" cy="-5" r="2.2" fill={encrypted ? '#64748b' : '#f43f5e'} />
      <text x="-53" y="-2" fill={encrypted ? '#94a3b8' : '#fda4af'} fontSize="7.8" fontWeight="900">
        WIRETAP SNIFFER
      </text>
      <text x="0" y="15" textAnchor="middle" fill={encrypted ? '#67e8f9' : '#fef08a'} fontSize="7.6" fontWeight="800" fontFamily="monospace">
        {encrypted ? '0x9F 4C A8 ... (LOCKED)' : 'ARP + PLAINTEXT READ!'}
      </text>
    </g>
  );
}

/** Reusable smoothly-eased, slow & readable animated packet pill. */
function CalmPacket({
  path,
  dur = '4.4s',
  begin = '0s',
  staticX,
  staticY,
  label,
  fill,
  width = 66,
  reduced,
}: {
  path: string;
  dur?: string;
  begin?: string;
  staticX: number;
  staticY: number;
  label: string;
  fill: string;
  width?: number;
  reduced: boolean;
}) {
  return (
    <g transform={reduced ? `translate(${staticX}, ${staticY})` : undefined}>
      {!reduced && (
        <animateMotion
          dur={dur}
          begin={begin}
          repeatCount="indefinite"
          calcMode="spline"
          keyPoints="0;0;1;1"
          keyTimes="0;0.1;0.88;1"
          keySplines="0 0 1 1;0.42 0 0.58 1;0 0 1 1"
          path={path}
        />
      )}
      <rect
        x={-width / 2}
        y="-10.5"
        width={width}
        height="21"
        rx="6"
        fill={fill}
        stroke="#ffffff"
        strokeWidth="1.3"
      />
      <text x="0" y="3.2" textAnchor="middle" fill="#ffffff" fontSize="7.6" fontWeight="900">
        {label}
      </text>
    </g>
  );
}

/** Animated Layer 2 Switch Fabric Theater SVG tailored to each of the 6 IEEE 802.1 standards. */
function StandardSceneSvg({
  stdId,
  secureMode,
  hideCode = false,
  replayKey,
}: {
  stdId: StdId;
  secureMode: boolean;
  hideCode?: boolean;
  replayKey: string | number;
}) {
  const reduced = usePrefersReducedMotion();
  const spec = stdById(stdId);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-2 transition-colors duration-300 ${
        hideCode
          ? 'border-violet-500/45'
          : secureMode
            ? 'border-emerald-500/45 shadow-md shadow-emerald-500/10'
            : 'border-rose-500/60 shadow-md shadow-rose-500/15'
      }`}
    >
      <svg
        viewBox="0 0 540 234"
        className="mx-auto block h-auto w-full"
        role="img"
        aria-label={`Animated Layer 2 diagram for ${hideCode ? 'mystery 802.1 standard' : spec.displayCode}`}
      >
        {/* Top bar badge */}
        <g transform="translate(14, 10)">
          <rect
            x="0"
            y="0"
            width={hideCode ? 148 : 224}
            height="22"
            rx="11"
            fill="#0f172a"
            stroke={hideCode ? '#8b5cf6' : spec.strokeHex}
            strokeWidth="1.2"
          />
          <text
            x={hideCode ? 74 : 112}
            y="14.5"
            textAnchor="middle"
            fill="#f8fafc"
            fontSize="9.2"
            fontWeight="900"
          >
            {hideCode ? 'OSI LAYER 2 · IEEE 802.1?' : `${spec.displayCode} · ${spec.letterHook.toUpperCase()}`}
          </text>
        </g>

        <text x="526" y="24" textAnchor="end" fill="#64748b" fontSize="8.5" fontWeight="700">
          DATA LINK LAYER (L2)
        </text>

        {/* ================= 802.1X: PORT-BASED NAC ================= */}
        {stdId === '802.1X' && (
          <g key={`x-${secureMode}-${replayKey}`}>
            {/* Wires first so devices sit cleanly on top */}
            <line x1="106" y1="108" x2="216" y2="108" stroke={secureMode ? '#10b981' : '#f43f5e'} strokeWidth="2.6" className="mem-dash-flow" />
            <line x1="324" y1="108" x2="432" y2="108" stroke="#a78bfa" strokeWidth="2.6" className="mem-dash-flow" />

            {/* Port Gate indicator above Switch */}
            <g transform="translate(216, 56)">
              <rect
                x="0"
                y="0"
                width="108"
                height="20"
                rx="10"
                fill={secureMode ? '#064e3b' : '#4c0519'}
                stroke={secureMode ? '#10b981' : '#f43f5e'}
                strokeWidth="1.3"
              />
              <text x="54" y="13" textAnchor="middle" fill="#ffffff" fontSize="7.8" fontWeight="900">
                {secureMode ? 'PORT OPEN' : 'PORT LOCKED (X)'}
              </text>
            </g>

            {/* Devices */}
            <LaptopDevice
              x={72}
              y={108}
              label="SUPPLICANT"
              sub={secureMode ? 'Corp Laptop (Cert)' : 'Rogue Laptop'}
              screenText={secureMode ? 'EAP-TLS' : 'NO CERT'}
              accent="#10b981"
              danger={!secureMode}
            />
            <SwitchDevice
              x={270}
              y={108}
              label="AUTHENTICATOR"
              sub="Switch Port / Wi-Fi AP"
              accent="#38bdf8"
              status={secureMode ? 'ok' : 'danger'}
            />
            <ServerTowerDevice
              x={462}
              y={106}
              label="AUTH SERVER"
              sub={secureMode ? 'RADIUS: ACCEPT' : 'RADIUS: REJECT'}
              accent="#a78bfa"
              statusColor={secureMode ? '#22c55e' : '#f43f5e'}
            />

            {/* Calm, readable EAP packet */}
            <CalmPacket
              path={secureMode ? 'M 110 108 L 430 108' : 'M 110 108 L 208 108'}
              dur={secureMode ? '4.6s' : '3.6s'}
              staticX={secureMode ? 270 : 168}
              staticY={108}
              label={secureMode ? 'EAP-TLS' : 'BLOCKED'}
              fill={secureMode ? '#059669' : '#e11d48'}
              width={62}
              reduced={reduced}
            />
          </g>
        )}

        {/* ================= 802.1Q: VLAN TAGGING ================= */}
        {stdId === '802.1Q' && (
          <g key={`q-${secureMode}-${replayKey}`}>
            {/* Wires + central trunk */}
            <line x1="88" y1="74" x2="178" y2="108" stroke="#10b981" strokeWidth="2.2" />
            <line x1="88" y1="146" x2="178" y2="118" stroke={secureMode ? '#f59e0b' : '#f43f5e'} strokeWidth="2.2" />
            <line x1="222" y1="112" x2="318" y2="112" stroke="#8b5cf6" strokeWidth="8" strokeOpacity="0.24" />
            <line x1="222" y1="112" x2="318" y2="112" stroke="#a78bfa" strokeWidth="2.4" className="mem-dash-flow" />
            <text x="270" y="96" textAnchor="middle" fill="#c4b5fd" fontSize="7.6" fontWeight="800">
              SINGLE TRUNK CABLE
            </text>
            <line x1="362" y1="108" x2="456" y2="74" stroke={secureMode ? '#10b981' : '#f43f5e'} strokeWidth="2.2" />
            <line x1="362" y1="118" x2="456" y2="146" stroke="#f59e0b" strokeWidth="2.2" />

            {/* Left endpoints */}
            <LaptopDevice x={58} y={66} label="FINANCE" sub="VLAN 10" screenText="V10" accent="#10b981" compact />
            <LaptopDevice
              x={58}
              y={144}
              label={secureMode ? 'GUEST' : 'ATTACKER'}
              sub={secureMode ? 'VLAN 30' : 'Native VLAN 1'}
              screenText={secureMode ? 'V30' : '1+10'}
              accent="#f59e0b"
              danger={!secureMode}
              compact
            />

            {/* Two Switches */}
            <SwitchDevice x={182} y={112} label="SWITCH A" sub={secureMode ? 'Adds 4B Tag' : 'Strips Tag 1'} accent="#8b5cf6" compact />
            <SwitchDevice x={358} y={112} label="SWITCH B" sub="Routes by Tag" accent="#8b5cf6" compact />

            {/* Right destinations */}
            <ServerTowerDevice
              x={482}
              y={68}
              label="FINANCE SRV"
              sub={secureMode ? 'VLAN 10 Only' : 'HOPPED IN!'}
              accent={secureMode ? '#10b981' : '#f43f5e'}
              statusColor={secureMode ? '#22c55e' : '#f43f5e'}
              compact
            />
            <LaptopDevice x={482} y={144} label="GUEST NET" sub="VLAN 30" screenText="V30" accent="#f59e0b" compact />

            {/* Calm tagged frames */}
            <CalmPacket
              path="M 88 74 L 182 112 L 358 112 L 456 74"
              dur="4.8s"
              staticX={270}
              staticY={112}
              label="TAG: V10"
              fill="#059669"
              width={58}
              reduced={reduced}
            />
            <CalmPacket
              path={
                secureMode
                  ? 'M 88 146 L 182 112 L 358 112 L 456 146'
                  : 'M 88 146 L 182 112 L 358 112 L 456 74'
              }
              dur="5.2s"
              begin="-2.5s"
              staticX={270}
              staticY={134}
              label={secureMode ? 'TAG: V30' : 'TAG 1+10'}
              fill={secureMode ? '#d97706' : '#e11d48'}
              width={62}
              reduced={reduced}
            />
          </g>
        )}

        {/* ================= 802.1AE: MACSEC ================= */}
        {stdId === '802.1AE' && (
          <g key={`ae-${secureMode}-${replayKey}`}>
            {/* Encrypted sheath */}
            {secureMode && (
              <rect x="136" y="88" width="268" height="32" rx="16" fill="#06b6d4" fillOpacity="0.16" stroke="#22d3ee" strokeDasharray="5 3" />
            )}
            <line
              x1="130"
              y1="104"
              x2="410"
              y2="104"
              stroke={secureMode ? '#22d3ee' : '#f59e0b'}
              strokeWidth="3"
              className="mem-dash-flow"
            />

            {/* Two Switches */}
            <SwitchDevice
              x={80}
              y={104}
              label="SWITCH A"
              sub={secureMode ? 'AES-GCM + ICV' : 'Plain Ethernet'}
              accent="#06b6d4"
              status={secureMode ? 'ok' : 'danger'}
            />
            <SwitchDevice
              x={460}
              y={104}
              label="SWITCH B"
              sub={secureMode ? 'Verifies & Decrypts' : 'Unencrypted Hop'}
              accent="#06b6d4"
              status={secureMode ? 'ok' : 'danger'}
            />

            {/* Inline Wiretapper */}
            <SnifferDevice x={270} y={144} encrypted={secureMode} />

            {/* Calm encrypted/plaintext frame */}
            <CalmPacket
              path="M 136 104 L 404 104"
              dur="4.4s"
              staticX={270}
              staticY={104}
              label={secureMode ? 'AES-GCM L2' : 'PLAIN FRAME'}
              fill={secureMode ? '#0891b2' : '#d97706'}
              width={78}
              reduced={reduced}
            />
          </g>
        )}

        {/* ================= 802.1D / 802.1w: STP / RSTP ================= */}
        {stdId === '802.1D' && (
          <g key={`d-${secureMode}-${replayKey}`}>
            {/* Redundant triangle links */}
            <line x1="270" y1="68" x2="146" y2="142" stroke="#10b981" strokeWidth="2.5" className="mem-dash-flow" />
            <line x1="270" y1="68" x2="394" y2="142" stroke="#10b981" strokeWidth="2.5" className="mem-dash-flow" />
            <line
              x1="146"
              y1="142"
              x2="394"
              y2="142"
              stroke={secureMode ? '#f59e0b' : '#f43f5e'}
              strokeWidth={secureMode ? 2.2 : 3.4}
              strokeDasharray={secureMode ? '5 5' : undefined}
              className={secureMode ? undefined : 'mem-dash-flow'}
            />

            {/* Three Switches */}
            <SwitchDevice x={270} y={64} label="ROOT BRIDGE" sub="Lowest Bridge ID" accent="#f59e0b" crown compact />
            <SwitchDevice x={136} y={142} label="SWITCH B" sub="Forwarding" accent="#38bdf8" compact />
            <SwitchDevice
              x={404}
              y={142}
              label="SWITCH C"
              sub={secureMode ? 'Alt Port Blocked' : 'Broadcast Storm'}
              accent={secureMode ? '#38bdf8' : '#f43f5e'}
              status={secureMode ? 'blocked' : 'danger'}
              compact
            />

            {/* Blocked link badge vs calm visible broadcast loop */}
            {secureMode ? (
              <g transform="translate(222, 130)" className="mem-pop">
                <rect x="0" y="0" width="96" height="24" rx="12" fill="#b45309" stroke="#fde68a" strokeWidth="1.5" />
                <text x="48" y="15.2" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="900">
                  LINK BLOCKED
                </text>
              </g>
            ) : (
              <g>
                {[0, 1].map((k) => (
                  <g key={k} transform={reduced ? `translate(${230 + k * 70}, 114)` : undefined}>
                    {!reduced && (
                      <animateMotion
                        dur="3.2s"
                        begin={`${k * -1.6}s`}
                        repeatCount="indefinite"
                        path="M 270 68 L 394 142 L 146 142 Z"
                      />
                    )}
                    <rect x="-26" y="-9" width="52" height="18" rx="6" fill="#e11d48" stroke="#fecdd3" strokeWidth="1.2" />
                    <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="7" fontWeight="900">
                      LOOPING
                    </text>
                  </g>
                ))}
              </g>
            )}
          </g>
        )}

        {/* ================= 802.1AB: LLDP ================= */}
        {stdId === '802.1AB' && (
          <g key={`ab-${secureMode}-${replayKey}`}>
            {/* Wires */}
            <line x1="138" y1="98" x2="394" y2="68" stroke="#10b981" strokeWidth="2.2" className="mem-dash-flow" />
            <line
              x1="138"
              y1="114"
              x2="404"
              y2="144"
              stroke={secureMode ? '#475569' : '#f43f5e'}
              strokeWidth="2.2"
              strokeDasharray={secureMode ? '4 4' : undefined}
              className={secureMode ? undefined : 'mem-dash-flow'}
            />

            {/* Devices */}
            <SwitchDevice x={88} y={106} label="ACCESS SWITCH" sub="Model · OS v4.2 · VLANs" accent="#f43f5e" />
            <VoipPhoneDevice x={436} y={66} label="TRUSTED VOIP" sub="Learns Voice VLAN" />
            <WallJackDevice
              x={436}
              y={144}
              label="LOBBY WALL JACK"
              sub={secureMode ? 'LLDP Disabled (Safe)' : 'Leaks OS & VLANs!'}
              exposed={!secureMode}
            />

            {/* Calm LLDP beacon to VoIP */}
            <CalmPacket
              path="M 142 98 L 394 68"
              dur="4.4s"
              staticX={268}
              staticY={83}
              label="LLDP BEACON"
              fill="#059669"
              width={74}
              reduced={reduced}
            />

            {/* Beacon to lobby wall jack vs silenced */}
            {!secureMode ? (
              <CalmPacket
                path="M 142 114 L 402 144"
                dur="4.6s"
                begin="-1.8s"
                staticX={272}
                staticY={129}
                label="OS + VLAN LEAK"
                fill="#e11d48"
                width={84}
                reduced={reduced}
              />
            ) : (
              <g transform="translate(230, 121)" className="mem-pop">
                <rect x="0" y="0" width="84" height="22" rx="11" fill="#059669" stroke="#a7f3d0" strokeWidth="1.2" />
                <text x="42" y="14" textAnchor="middle" fill="#ffffff" fontSize="7.6" fontWeight="900">
                  EDGE SILENCED
                </text>
              </g>
            )}
          </g>
        )}

        {/* ================= 802.1p: PRIORITY / QOS ================= */}
        {stdId === '802.1p' && (
          <g key={`p-${secureMode}-${replayKey}`}>
            {/* Express VIP lane */}
            <rect
              x="20"
              y="52"
              width="342"
              height="44"
              rx="10"
              fill={secureMode ? '#312e81' : '#1e293b'}
              fillOpacity="0.65"
              stroke={secureMode ? '#818cf8' : '#475569'}
              strokeWidth="1.5"
            />
            <text x="32" y="67" fill="#c7d2fe" fontSize="7.6" fontWeight="900">
              {secureMode ? 'VIP EXPRESS LANE · PCP 6 (INSIDE 802.1Q TAG)' : 'SINGLE FIFO QUEUE (NO PRIORITY)'}
            </text>
            <line x1="32" y1="81" x2="352" y2="81" stroke={secureMode ? '#818cf8' : '#64748b'} strokeWidth="2.2" className="mem-dash-flow" />

            {/* Bulk normal lane */}
            <rect x="20" y="110" width="342" height="48" rx="10" fill="#1e293b" stroke="#334155" strokeWidth="1.3" />
            <text x="32" y="125" fill="#94a3b8" fontSize="7.5" fontWeight="800">
              BULK DOWNLOAD QUEUE · PCP 0 (BEST EFFORT)
            </text>
            {[36, 102, 168, 234].map((x) => (
              <g key={x} transform={`translate(${x}, 134)`}>
                <rect x="0" y="0" width="54" height="16" rx="4" fill="#334155" stroke="#64748b" />
                <text x="27" y="10.5" textAnchor="middle" fill="#cbd5e1" fontSize="7" fontWeight="700">
                  BULK
                </text>
              </g>
            ))}

            {/* Switch on right */}
            <SwitchDevice
              x={452}
              y={104}
              label="UPLINK SWITCH"
              sub={secureMode ? 'VoIP Sent First (PCP 6)' : 'VoIP Stalled in Queue'}
              accent={secureMode ? '#818cf8' : '#f43f5e'}
              status={secureMode ? 'ok' : 'danger'}
            />

            {/* Wire from lanes into switch */}
            <line x1="362" y1="81" x2="398" y2="98" stroke={secureMode ? '#818cf8' : '#64748b'} strokeWidth="2" />
            <line x1="362" y1="138" x2="398" y2="112" stroke="#64748b" strokeWidth="2" />

            {/* Calm VoIP priority packet (steady readable speed vs slow stalled queue) */}
            <CalmPacket
              path={secureMode ? 'M 52 81 L 392 98' : 'M 52 142 L 392 112'}
              dur={secureMode ? '3.8s' : '7.2s'}
              staticX={270}
              staticY={secureMode ? 84 : 132}
              label={secureMode ? 'VoIP · PCP 6' : 'VoIP STALLED'}
              fill={secureMode ? '#4f46e5' : '#e11d48'}
              width={74}
              reduced={reduced}
            />
          </g>
        )}

        {/* Bottom status bar */}
        <g transform="translate(14, 198)">
          <rect
            x="0"
            y="0"
            width="512"
            height="24"
            rx="9"
            fill={hideCode ? '#1e293b' : secureMode ? '#064e3b' : '#4c0519'}
            stroke={hideCode ? '#8b5cf6' : secureMode ? '#10b981' : '#f43f5e'}
            strokeWidth="1.2"
          />
          <text
            x="256"
            y="15.5"
            textAnchor="middle"
            fill={hideCode ? '#ddd6fe' : secureMode ? '#d1fae5' : '#ffe4e6'}
            fontSize="9"
            fontWeight="800"
          >
            {hideCode
              ? 'WHICH IEEE 802.1 STANDARD IS SHOWN IN THIS LAYER 2 ANIMATION?'
              : secureMode
                ? `✓ ${spec.onStatus}`
                : `⚠ ${spec.offStatus}`}
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ========================================================================== */
/* LEARN / REVIEW VIEW                                                        */
/* ========================================================================== */

export function Ieee8021View({ mode }: PluginViewProps) {
  // Steps 1..6 spotlight each 802.1 standard (3.8s each for calm reading); Step 7 reveals the CISSP contrast strip.
  const ctl = useStagger(7, 3800, mode === 'learn');
  const [selected, setSelected] = useState<StdId>('802.1X');
  const [secureMode, setSecureMode] = useState(true);

  const isAuto = mode === 'learn' && !ctl.done;
  const activeId: StdId = isAuto && ctl.shown >= 1 && ctl.shown <= 6 ? STANDARDS[ctl.shown - 1].id : selected;
  const spec = stdById(activeId);

  useEffect(() => {
    setSecureMode(true);
  }, [activeId]);

  const pickTab = (id: StdId) => {
    if (!ctl.done) ctl.showAll();
    setSelected(id);
    setSecureMode(true);
  };

  return (
    <div className="space-y-3">
      {mode === 'learn' && (
        <PlaybackBar ctl={ctl} total={7} label="All 6 high-yield IEEE 802.1 Layer 2 standards" />
      )}

      {/* 6-Standard Interactive Switchboard */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
        {STANDARDS.map((s, i) => {
          const Icon = STD_ICON[s.id];
          const active = activeId === s.id;
          const revealed = ctl.done || ctl.shown > i;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => pickTab(s.id)}
              className={`flex flex-col items-start rounded-xl border p-2 text-left transition-all ${
                active
                  ? `${s.softBox} ring-2 ${s.ringCls} scale-[1.02]`
                  : revealed
                    ? 'border-slate-200/80 bg-white hover:border-violet-400/50 dark:border-slate-800 dark:bg-slate-900'
                    : 'border-dashed border-slate-200/70 opacity-40 dark:border-slate-800'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className={`font-mono text-xs font-black ${s.accentText}`}>{s.displayCode}</span>
                <Icon className={`h-3.5 w-3.5 shrink-0 ${s.accentText}`} />
              </div>
              <span className="mt-1 line-clamp-1 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                {s.letterHook}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Animated Theater */}
      <StandardSceneSvg stdId={activeId} secureMode={secureMode} replayKey={`${activeId}-${Number(secureMode)}`} />

      {/* Interactive Toggle + Active Standard Breakdown */}
      <div key={activeId} className={`mem-fade-up rounded-2xl border p-3.5 ${spec.softBox}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-lg px-2 py-0.5 font-mono text-xs font-black text-white ${spec.pillBg}`}>
                {spec.displayCode}
              </span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">{spec.name}</span>
            </div>
            <div className={`mt-1 text-xs font-bold ${spec.accentText}`}>
              Memory Hook: {spec.letterHook} — {spec.hookDetail}
            </div>
          </div>

          <div className="flex rounded-xl bg-white/80 p-1 text-[11px] font-bold dark:bg-slate-950/70">
            <button
              type="button"
              onClick={() => {
                if (!ctl.done) ctl.showAll();
                setSecureMode(true);
              }}
              className={`rounded-lg px-2.5 py-1 transition ${
                secureMode ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {spec.toggleOnLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!ctl.done) ctl.showAll();
                setSecureMode(false);
              }}
              className={`rounded-lg px-2.5 py-1 transition ${
                !secureMode ? 'bg-rose-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {spec.toggleOffLabel}
            </button>
          </div>
        </div>

        <p className="mt-2.5 rounded-xl bg-white/80 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:bg-slate-950/60 dark:text-slate-200">
          {spec.summary}
        </p>

        <div className="mt-2 flex items-start gap-2 rounded-xl bg-slate-900/5 px-3 py-2 text-[11px] text-slate-700 dark:bg-white/5 dark:text-slate-200">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span>
            <strong>Exam watch-out: </strong>
            {spec.examTrap}
          </span>
        </div>
      </div>

      {/* Step 7 / Review: High-Yield CISSP Cross-Standard Cheat Strip */}
      {(ctl.shown >= 7 || ctl.done) && (
        <div className="mem-fade-up grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-cyan-700 dark:text-cyan-300">
              <Lock className="h-3.5 w-3.5" /> Encryption by OSI Layer
            </div>
            <strong>802.1AE (MACsec)</strong> = Layer 2 hop-by-hop LAN · <strong>IPsec</strong> = Layer 3 end-to-end ·{' '}
            <strong>TLS 1.3</strong> = Layer 4/7 app tunnel.
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
              <Sparkles className="h-3.5 w-3.5" /> 802.1 vs. 802.11 vs. 802.3
            </div>
            <strong>802.1</strong> = LAN control/security (X, Q, AE, D, AB, p) · <strong>802.3</strong> = Ethernet ·{' '}
            <strong>802.11 / 802.11i</strong> = Wi-Fi / WPA2.
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" /> Switch Edge-Port Hardening
            </div>
            Enable <strong>802.1X</strong> + <strong>BPDU Guard</strong> (802.1D) · Disable <strong>LLDP</strong>{' '}
            (802.1AB) &amp; <strong>DTP</strong> · Move off Native VLAN 1 (802.1Q).
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* INTERACTIVE PRACTICE / RECALL GAME                                         */
/* ========================================================================== */

interface VisualIdRound {
  kind: 'visual_id';
  stdId: StdId;
  secureMode: boolean;
  prompt: string;
}

interface ScenarioRound {
  kind: 'scenario';
  stdId: StdId;
  secureMode: boolean;
  prompt: string;
  options: StdId[];
  explanation: string;
}

type PracticeItem = VisualIdRound | ScenarioRound;

const VISUAL_ID_POOL: VisualIdRound[] = [
  {
    kind: 'visual_id',
    stdId: '802.1X',
    secureMode: true,
    prompt: 'Look at the animated switch port authenticating a client through RADIUS before unlocking access. Which 802.1 standard is this?',
  },
  {
    kind: 'visual_id',
    stdId: '802.1Q',
    secureMode: true,
    prompt: 'Frames from two logical networks get stamped with 4-byte tags to share one trunk cable. Which 802.1 standard is this?',
  },
  {
    kind: 'visual_id',
    stdId: '802.1AE',
    secureMode: true,
    prompt: 'Ethernet frames are wrapped in AES-GCM hop-by-hop so a wiretapper on the LAN cable sees only ciphertext. Which 802.1 standard is this?',
  },
  {
    kind: 'visual_id',
    stdId: '802.1D',
    secureMode: true,
    prompt: 'A redundant switch link is logically blocked after electing a Root Bridge to stop broadcast storms. Which 802.1 standard is this?',
  },
  {
    kind: 'visual_id',
    stdId: '802.1AB',
    secureMode: false,
    prompt: 'A switch advertises its model, OS version, and Voice VLAN to directly connected devices — leaking recon info on an open port. Which 802.1 standard?',
  },
  {
    kind: 'visual_id',
    stdId: '802.1p',
    secureMode: true,
    prompt: 'VoIP voice frames skip ahead of bulk downloads using a 3-bit priority field inside the VLAN tag. Which 802.1 standard is this?',
  },
];

const SCENARIO_POOL: ScenarioRound[] = [
  {
    kind: 'scenario',
    stdId: '802.1X',
    secureMode: false,
    prompt: 'Visitors can plug rogue laptops into empty conference-room wall jacks and reach the internal LAN. Which IEEE 802.1 standard enforces port-level authentication via RADIUS before opening the port?',
    options: ['802.1X', '802.1Q', '802.1AE', '802.1AB'],
    explanation: '802.1X (PNAC) keeps switch ports closed until the Supplicant authenticates through the Authenticator (switch) to RADIUS.',
  },
  {
    kind: 'scenario',
    stdId: '802.1AE',
    secureMode: true,
    prompt: 'A security architect needs hop-by-hop Layer 2 confidentiality and integrity across dark-fiber Ethernet links between data-center switches — including protecting ARP and DHCP frames. Which standard fits best?',
    options: ['802.1AE', '802.1X', '802.1Q', '802.1p'],
    explanation: '802.1AE (MACsec) encrypts and authenticates Ethernet frames hop-by-hop at Layer 2 using AES-GCM.',
  },
  {
    kind: 'scenario',
    stdId: '802.1D',
    secureMode: false,
    prompt: 'An attacker plugs a switch into an access port and injects spoofed high-priority BPDUs to become the Root Bridge and intercept LAN traffic. Which protocol is being attacked (and needs BPDU Guard)?',
    options: ['802.1D', '802.1Q', '802.1AB', '802.1X'],
    explanation: '802.1D (STP) / 802.1w (RSTP) uses BPDUs to elect the Root Bridge and block loops; defend with BPDU Guard & Root Guard.',
  },
  {
    kind: 'scenario',
    stdId: '802.1AB',
    secureMode: false,
    prompt: 'During a pentest, an auditor connects to a lobby Ethernet jack and immediately discovers the switch vendor, firmware version, and Voice VLAN ID from periodic Layer 2 neighbor beacons. Which vendor-neutral standard should be disabled on edge ports?',
    options: ['802.1AB', '802.1p', '802.1AE', '802.1D'],
    explanation: '802.1AB (LLDP) advertises neighbor device details (open alternative to Cisco CDP) and should be disabled on untrusted edge ports.',
  },
  {
    kind: 'scenario',
    stdId: '802.1Q',
    secureMode: false,
    prompt: 'A pentester sends Ethernet frames crafted with two stacked VLAN headers across a misconfigured Native VLAN 1 trunk to hop into the Finance segment. Which standard defines the 4-byte VLAN tag exploited here?',
    options: ['802.1Q', '802.1p', '802.1AE', '802.1X'],
    explanation: '802.1Q defines the 4-byte VLAN tag; double-tagging abuses a trunk whose Native VLAN matches the attacker’s access VLAN.',
  },
  {
    kind: 'scenario',
    stdId: '802.1p',
    secureMode: true,
    prompt: 'VoIP calls stutter whenever large backups saturate a campus Ethernet uplink. Which standard uses 3 priority bits inside the 802.1Q header to give real-time voice a Layer 2 express lane?',
    options: ['802.1p', '802.1Q', '802.1D', '802.1AB'],
    explanation: '802.1p (Class of Service) provides 8 Layer 2 priority levels (PCP 0–7) inside the 802.1Q tag.',
  },
];

function buildRounds(total: number): PracticeItem[] {
  const clamped = Math.max(4, Math.min(12, total));
  const stage1Count = Math.min(VISUAL_ID_POOL.length, Math.ceil(clamped / 2));
  const stage2Count = Math.min(SCENARIO_POOL.length, clamped - stage1Count);
  const s1 = shuffle(VISUAL_ID_POOL).slice(0, stage1Count);
  const s2 = shuffle(SCENARIO_POOL)
    .slice(0, stage2Count)
    .map((r) => ({ ...r, options: shuffle(r.options) }));
  return [...s1, ...s2];
}

export function Ieee8021Recall({ props, onComplete }: RecallGameProps) {
  const target = typeof props.rounds === 'number' ? props.rounds : 8;
  const rounds = useMemo(() => buildRounds(target), [target]);

  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<StdId | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [misses, setMisses] = useState<string[]>([]);
  const [start] = useState(() => Date.now());
  const timerRef = useRef<number | null>(null);
  const { shake, isShaking } = useShake();

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );

  const round = rounds[idx];
  const answered = picked !== null;
  const isRight = picked === round.stdId;
  const truth = stdById(round.stdId);

  const advance = (nextRes: boolean[], nextMisses: string[]) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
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

  const choose = (id: StdId) => {
    if (answered) return;
    setPicked(id);
    const ok = id === round.stdId;
    if (!ok) shake(id);
    const nextRes = [...results, ok];
    const nextMisses = ok
      ? misses
      : [...misses, `${truth.displayCode} (${truth.letterHook}) — ${truth.name}`];
    setResults(nextRes);
    setMisses(nextMisses);
    if (ok) {
      timerRef.current = window.setTimeout(() => advance(nextRes, nextMisses), 1400);
    }
  };

  return (
    <div>
      <GameHeader
        title={round.kind === 'visual_id' ? 'Stage 1 · Name That 802.1 Visual' : 'Stage 2 · CISSP Network Architect'}
        instructions={
          round.kind === 'visual_id'
            ? 'Watch the animated Layer 2 behavior and tap the matching IEEE 802.1 standard.'
            : 'Read the CISSP scenario and choose the exact IEEE 802.1 standard.'
        }
        round={idx}
        rounds={rounds.length}
        results={results}
      />

      <div key={idx} className="mem-fade-up space-y-3">
        <StandardSceneSvg
          stdId={round.stdId}
          secureMode={answered ? true : round.secureMode}
          hideCode={!answered}
          replayKey={`${idx}-${answered}`}
        />

        <p className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
          {round.prompt}
        </p>

        {round.kind === 'visual_id' && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STANDARDS.map((s) => {
              const Icon = STD_ICON[s.id];
              const tone = !answered
                ? choiceIdle
                : s.id === round.stdId
                  ? choiceRight
                  : s.id === picked
                    ? choiceWrong
                    : choiceDim;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={answered}
                  onClick={() => choose(s.id)}
                  className={`${choiceBtn} ${tone} flex items-center justify-between gap-2 ${
                    isShaking(s.id) ? 'mem-shake' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 shrink-0 ${s.accentText}`} />
                    <span className="font-mono text-sm font-black">{s.displayCode}</span>
                  </span>
                  {answered && s.id === round.stdId && <Check className="h-4 w-4 text-emerald-500" />}
                  {answered && s.id === picked && s.id !== round.stdId && <X className="h-4 w-4 text-rose-500" />}
                </button>
              );
            })}
          </div>
        )}

        {round.kind === 'scenario' && (
          <div className="grid gap-2 sm:grid-cols-2">
            {round.options.map((optId) => {
              const s = stdById(optId);
              const tone = !answered
                ? choiceIdle
                : optId === round.stdId
                  ? choiceRight
                  : optId === picked
                    ? choiceWrong
                    : choiceDim;
              return (
                <button
                  key={optId}
                  type="button"
                  disabled={answered}
                  onClick={() => choose(optId)}
                  className={`${choiceBtn} ${tone} flex items-center justify-between gap-2 ${
                    isShaking(optId) ? 'mem-shake' : ''
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block font-mono text-sm font-black">{s.displayCode}</span>
                    <span className="block truncate text-[11px] opacity-75">{s.name}</span>
                  </span>
                  {answered && optId === round.stdId && <Check className="h-4 w-4 shrink-0 text-emerald-500" />}
                  {answered && optId === picked && optId !== round.stdId && (
                    <X className="h-4 w-4 shrink-0 text-rose-500" />
                  )}
                </button>
              );
            })}
          </div>
        )}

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
                <strong>
                  {isRight ? 'Spot on!' : `It’s ${truth.displayCode} (${truth.letterHook}).`}{' '}
                </strong>
                {round.kind === 'scenario' ? round.explanation : `${truth.name} — ${truth.hookDetail}.`}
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
