/**
 * Plugin: ssrf-lab — Visual, animated & interactive guide to Server-Side Request Forgery (SSRF) for CISSP.
 *
 * Core mental model:
 *   SSRF turns YOUR OWN WEB SERVER into an insider accomplice — an external attacker who is
 *   blocked by the firewall tricks the server into fetching internal LAN services or Cloud
 *   Metadata (169.254.169.254) on their behalf!
 *
 * Primary defenses:
 *   1. Strict outbound Allow-List of approved domains/IPs (never weak denylisting alone).
 *   2. Block internal / private (RFC 1918), loopback (127.0.0.1), and link-local metadata (169.254.169.254) IPs,
 *      and disable untrusted HTTP redirects.
 *   3. Cloud defense-in-depth: Enforce IMDSv2 (session-token header) + VPC egress segmentation + least-privilege IAM.
 *
 * props (all optional):
 *   rounds?: number   number of practice scenarios (default 6)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Cloud,
  Filter,
  Lock,
  Server,
  ShieldCheck,
  Sparkles,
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
import {
  AttackerDevice,
  CalmWebPacket,
  InternalVaultDevice,
  WebServerDevice,
} from './web-attack-ui';

type SsrfSceneId = 'imds_attack' | 'lan_attack' | 'allowlist_fix' | 'imdsv2_fix';

interface SsrfSceneMeta {
  id: SsrfSceneId;
  shortLabel: string;
  title: string;
  safe: boolean;
  story: string;
  requestSnippet: string;
  resultSnippet: string;
  statusBar: string;
}

const SSRF_SCENES: SsrfSceneMeta[] = [
  {
    id: 'imds_attack',
    shortLabel: 'Cloud IMDS Attack',
    title: '1. Cloud Metadata Theft (169.254.169.254)',
    safe: false,
    story: 'An external attacker cannot touch your cloud VPC directly. Instead, they pass http://169.254.169.254/latest/meta-data/ to your app’s "Import from URL" feature — and YOUR server fetches its own IAM keys and hands them back!',
    requestSnippet: 'GET /preview?url=http://169.254.169.254/latest/meta-data/iam/security-credentials/',
    resultSnippet: 'Web server queries IMDSv1 inside VPC → returns temporary AWS/Cloud IAM keys!',
    statusBar: 'VULNERABLE: Web server pivots inside VPC and leaks Cloud IAM keys from 169.254.169.254!',
  },
  {
    id: 'lan_attack',
    shortLabel: 'Internal LAN Pivot',
    title: '2. Bypassing the Firewall into Internal Admin (10.0.0.5)',
    safe: false,
    story: 'Your firewall blocks external users from reaching internal admin panels on 10.0.0.5. By supplying an internal IP to the web app, the attacker uses the trusted DMZ server as a proxy to port-scan and hit private APIs!',
    requestSnippet: 'POST /webhook  { "callback": "http://10.0.0.5:8080/admin/export-users" }',
    resultSnippet: 'Firewall allows DMZ → LAN traffic → attacker reads private admin API!',
    statusBar: 'VULNERABLE: Server acts as an inside proxy bypassing the perimeter firewall!',
  },
  {
    id: 'allowlist_fix',
    shortLabel: 'Allow-List + IP Block',
    title: '3. Primary Fix — Allow-List Outbound Destinations & Block Private IPs',
    safe: true,
    story: 'Validate resolved destinations against a strict Allow-List of approved hosts (e.g., cdn.example.com), explicitly block RFC 1918 (10.x, 172.16.x, 192.168.x), loopback (127.0.0.1), and 169.254.169.254, and disable HTTP redirects.',
    requestSnippet: 'Target 169.254.169.254 / 10.0.0.5 ∉ ALLOW-LIST (cdn.example.com) → REJECTED',
    resultSnippet: 'Server drops the outbound request before it ever leaves the app!',
    statusBar: 'BLOCKED: Outbound allow-list + internal/metadata IP filter stops SSRF at the server!',
  },
  {
    id: 'imdsv2_fix',
    shortLabel: 'IMDSv2 + Segment',
    title: '4. Cloud Defense-in-Depth — Enforce IMDSv2 & Network Segmentation',
    safe: true,
    story: 'Require IMDSv2 (which demands a PUT request + secret session token header — defeating simple GET SSRF), lock down VPC egress firewalls, and grant the web server least-privilege IAM permissions.',
    requestSnippet: 'GET 169.254.169.254 (no X-aws-ec2-metadata-token) → 401 UNAUTHORIZED',
    resultSnippet: 'IMDSv2 rejects unauthenticated GET + VPC egress policy blocks internal admin subnet!',
    statusBar: 'BLOCKED: IMDSv2 token requirement + VPC segmentation neutralize SSRF blast radius!',
  },
];

const sceneById = (id: SsrfSceneId) => SSRF_SCENES.find((s) => s.id === id)!;

/** Animated SSRF VPC Firewall Theater SVG. */
function SsrfSceneSvg({
  sceneId,
  hideHint = false,
  replayKey,
}: {
  sceneId: SsrfSceneId;
  hideHint?: boolean;
  replayKey: string | number;
}) {
  const reduced = usePrefersReducedMotion();
  const meta = sceneById(sceneId);
  const isSafe = meta.safe;
  const targetsLan = sceneId === 'lan_attack';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-2 transition-colors duration-300 ${
        hideHint
          ? 'border-violet-500/45'
          : isSafe
            ? 'border-emerald-500/50 shadow-md shadow-emerald-500/10'
            : 'border-rose-500/60 shadow-md shadow-rose-500/15'
      }`}
    >
      <svg
        viewBox="0 0 560 246"
        className="mx-auto block h-auto w-full"
        role="img"
        aria-label={`Animated SSRF diagram: ${meta.title}`}
      >
        {/* Top badge */}
        <g transform="translate(14, 10)">
          <rect
            x="0"
            y="0"
            width={hideHint ? 176 : 244}
            height="22"
            rx="11"
            fill="#0f172a"
            stroke={hideHint ? '#8b5cf6' : isSafe ? '#10b981' : '#f43f5e'}
            strokeWidth="1.2"
          />
          <text x={hideHint ? 88 : 122} y="14.5" textAnchor="middle" fill="#f8fafc" fontSize="9" fontWeight="900">
            {hideHint ? 'SSRF · IDENTIFY ATTACK / FIX' : `SSRF · ${meta.shortLabel.toUpperCase()}`}
          </text>
        </g>
        <text x="546" y="24" textAnchor="end" fill="#64748b" fontSize="8.2" fontWeight="700">
          TARGET: SERVER &amp; INTERNAL VPC
        </text>

        {/* Internal VPC / Private Network Zone Box */}
        <rect
          x="192"
          y="38"
          width="354"
          height="162"
          rx="14"
          fill="#0ea5e9"
          fillOpacity="0.06"
          stroke="#334155"
          strokeWidth="1.4"
          strokeDasharray="5 4"
        />
        <text x="369" y="52" textAnchor="middle" fill="#7dd3fc" fontSize="8" fontWeight="800" letterSpacing="0.8">
          PROTECTED CLOUD VPC / INTERNAL NETWORK (FIREWALL BEHIND DMZ)
        </text>

        {/* Perimeter Firewall vertical bar */}
        <line x1="168" y1="42" x2="168" y2="196" stroke="#f59e0b" strokeWidth="3" strokeDasharray="6 4" />
        <g transform="translate(138, 174)">
          <rect x="0" y="0" width="60" height="17" rx="5" fill="#451a03" stroke="#f59e0b" strokeWidth="1" />
          <text x="30" y="11" textAnchor="middle" fill="#fde68a" fontSize="7" fontWeight="900">
            FIREWALL
          </text>
        </g>

        {/* Wires */}
        <line x1="106" y1="112" x2="226" y2="112" stroke="#f43f5e" strokeWidth="2.4" className="mem-dash-flow" />
        {/* Server -> IMDS wire */}
        <line
          x1="286"
          y1="100"
          x2="412"
          y2="86"
          stroke={!targetsLan ? (isSafe ? '#10b981' : '#f43f5e') : '#334155'}
          strokeWidth={!targetsLan ? 2.6 : 1.5}
          strokeDasharray={!targetsLan ? undefined : '4 4'}
          className={!targetsLan ? 'mem-dash-flow' : undefined}
        />
        {/* Server -> Internal Admin wire */}
        <line
          x1="286"
          y1="126"
          x2="412"
          y2="152"
          stroke={targetsLan ? '#f43f5e' : '#334155'}
          strokeWidth={targetsLan ? 2.6 : 1.5}
          strokeDasharray={targetsLan ? undefined : '4 4'}
          className={targetsLan ? 'mem-dash-flow' : undefined}
        />

        {/* Left: External Attacker */}
        <AttackerDevice
          x={70}
          y={112}
          label="EXTERNAL ATTACKER"
          sub="Blocked from VPC"
          screenText="?url=169..."
        />

        {/* Center: Public Web App Server inside DMZ/VPC */}
        <WebServerDevice
          x={256}
          y={114}
          label="WEB APP SERVER"
          sub={
            sceneId === 'allowlist_fix'
              ? 'Checks Allow-List'
              : sceneId === 'imdsv2_fix'
                ? 'Segmented Egress'
                : 'Fetches Any URL!'
          }
          accent={isSafe ? '#10b981' : '#8b5cf6'}
          statusColor={isSafe ? '#22c55e' : '#f43f5e'}
          badge={
            sceneId === 'allowlist_fix'
              ? { text: 'ALLOW-LIST ON', fill: '#059669' }
              : sceneId === 'imdsv2_fix'
                ? { text: 'EGRESS LOCKED', fill: '#059669' }
                : { text: 'BLIND FETCHER', fill: '#e11d48' }
          }
        />

        {/* Right Top: Cloud Metadata Service (169.254.169.254) */}
        <InternalVaultDevice
          x={472}
          y={88}
          ip="169.254.169.254"
          title={sceneId === 'imdsv2_fix' ? 'CLOUD IMDSv2' : 'CLOUD METADATA'}
          sub={
            sceneId === 'imds_attack'
              ? 'IAM Keys Stolen!'
              : sceneId === 'imdsv2_fix'
                ? 'Requires PUT Token'
                : 'Link-local IAM keys'
          }
          compromised={sceneId === 'imds_attack'}
        />

        {/* Right Bottom: Internal Admin API (10.0.0.5) */}
        <InternalVaultDevice
          x={472}
          y={158}
          ip="10.0.0.5:8080"
          title="INTERNAL ADMIN"
          sub={targetsLan ? 'Firewall Bypassed!' : 'Private RFC 1918 LAN'}
          compromised={targetsLan}
        />

        {/* Block gate badge when safe */}
        {isSafe && (
          <g transform="translate(314, 80)" className="mem-pop">
            <rect x="0" y="0" width="76" height="22" rx="11" fill="#059669" stroke="#a7f3d0" strokeWidth="1.2" />
            <text x="38" y="14" textAnchor="middle" fill="#ffffff" fontSize="7.4" fontWeight="900">
              {sceneId === 'allowlist_fix' ? 'IP BLOCKED' : '401 IMDSv2'}
            </text>
          </g>
        )}

        {/* Calm Packets */}
        <g key={`${sceneId}-${replayKey}`}>
          {/* Attacker sends crafted internal URL to Web Server */}
          <CalmWebPacket
            path="M 106 112 L 222 112"
            dur="4.4s"
            staticX={164}
            staticY={112}
            label={targetsLan ? 'url=10.0.0.5' : 'url=169.254...'}
            fill="#e11d48"
            width={78}
            reduced={reduced}
          />
          {/* Web Server pivots internally (or gets stopped!) */}
          <CalmWebPacket
            path={
              targetsLan
                ? 'M 288 126 L 410 152'
                : isSafe
                  ? 'M 288 100 L 336 94'
                  : 'M 288 100 L 410 86 L 288 100'
            }
            dur={isSafe ? '3.8s' : '4.8s'}
            begin="-1.4s"
            staticX={isSafe ? 320 : 352}
            staticY={targetsLan ? 139 : 93}
            label={
              isSafe
                ? 'DENIED'
                : targetsLan
                  ? 'ADMIN PIVOT!'
                  : 'IAM KEYS!'
            }
            fill={isSafe ? '#059669' : '#d97706'}
            width={68}
            reduced={reduced}
          />
        </g>

        {/* Bottom status bar */}
        <g transform="translate(14, 210)">
          <rect
            x="0"
            y="0"
            width="532"
            height="24"
            rx="9"
            fill={hideHint ? '#1e293b' : isSafe ? '#064e3b' : '#4c0519'}
            stroke={hideHint ? '#8b5cf6' : isSafe ? '#10b981' : '#f43f5e'}
            strokeWidth="1.2"
          />
          <text
            x="266"
            y="15.5"
            textAnchor="middle"
            fill={hideHint ? '#ddd6fe' : isSafe ? '#d1fae5' : '#ffe4e6'}
            fontSize="9"
            fontWeight="800"
          >
            {hideHint ? 'SSRF: ATTACKER TRICKS THE WEB SERVER INTO CALLING INTERNAL / METADATA IPs' : meta.statusBar}
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ========================================================================== */
/* LEARN / REVIEW VIEW                                                        */
/* ========================================================================== */

export function SsrfLabView({ mode }: PluginViewProps) {
  const ctl = useStagger(4, 3900, mode === 'learn');
  const [selected, setSelected] = useState<SsrfSceneId>('imds_attack');

  const isAuto = mode === 'learn' && !ctl.done;
  const activeId: SsrfSceneId =
    isAuto && ctl.shown >= 1 && ctl.shown <= 4 ? SSRF_SCENES[ctl.shown - 1].id : selected;
  const meta = sceneById(activeId);

  const pick = (id: SsrfSceneId) => {
    if (!ctl.done) ctl.showAll();
    setSelected(id);
  };

  return (
    <div className="space-y-3">
      {mode === 'learn' && <PlaybackBar ctl={ctl} total={4} label="SSRF: Cloud metadata & LAN pivot → Allow-list & IMDSv2" />}

      {/* Scene switcher */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {SSRF_SCENES.map((s, idx) => {
          const active = activeId === s.id;
          const Icon = s.id === 'imds_attack' ? Cloud : s.id === 'lan_attack' ? Server : s.id === 'allowlist_fix' ? Filter : Lock;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => pick(s.id)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                active
                  ? s.safe
                    ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                    : 'border-rose-500 bg-rose-600 text-white shadow-xs'
                  : ctl.done || ctl.shown > idx
                    ? 'border-slate-200/80 bg-white text-slate-700 hover:border-violet-400/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                    : 'border-dashed border-slate-200/70 text-slate-400 opacity-45 dark:border-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" /> {s.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Animated SVG */}
      <SsrfSceneSvg sceneId={activeId} replayKey={activeId} />

      {/* Request snippet + story */}
      <div
        key={activeId}
        className={`mem-fade-up space-y-2 rounded-2xl border p-3.5 ${
          meta.safe ? 'border-emerald-500/35 bg-emerald-500/10' : 'border-rose-500/35 bg-rose-500/10'
        }`}
      >
        <div className="text-sm font-extrabold text-slate-900 dark:text-white">{meta.title}</div>
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{meta.story}</p>
        <div className="rounded-xl bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-100">
          <div className={meta.safe ? 'text-emerald-400' : 'text-rose-400'}>{meta.requestSnippet}</div>
          <div className="mt-0.5 text-[10px] text-slate-400">→ {meta.resultSnippet}</div>
        </div>
      </div>

      {/* CISSP high-yield summary + XSS vs CSRF vs SSRF quick anchor */}
      {(ctl.shown >= 4 || ctl.done) && (
        <div className="mem-fade-up grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
              <Filter className="h-3.5 w-3.5" /> Allow-List &gt; Deny-List
            </div>
            Always allow-list approved outbound domains/IPs and disable HTTP redirects. Deny-lists are bypassed via IPv6, decimal IPs, or DNS rebinding.
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
              <Cloud className="h-3.5 w-3.5" /> High-Yield Cloud IP
            </div>
            Memorize <code>169.254.169.254</code> (Cloud IMDS). Block link-local, loopback (<code>127.0.0.1</code>) &amp; RFC 1918, and enforce <strong>IMDSv2</strong>.
          </div>
          <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-violet-700 dark:text-violet-300">
              <Sparkles className="h-3.5 w-3.5" /> Who Gets Tricked?
            </div>
            <strong>XSS</strong>: Victim’s browser runs script · <strong>CSRF</strong>: Victim’s browser sends forged request ·{' '}
            <strong>SSRF</strong>: <strong>Web Server</strong> makes internal request!
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* INTERACTIVE PRACTICE / RECALL GAME                                         */
/* ========================================================================== */

interface SsrfQuestion {
  sceneId: SsrfSceneId;
  prompt: string;
  answer: string;
  distractors: string[];
  explanation: string;
}

const SSRF_QUESTIONS: SsrfQuestion[] = [
  {
    sceneId: 'allowlist_fix',
    prompt: 'What is the PRIMARY defense against Server-Side Request Forgery (SSRF) when a web app must fetch user-supplied URLs?',
    answer: 'Allow-list approved outbound destinations and block private / loopback / metadata IP ranges',
    distractors: [
      'Add Anti-CSRF synchronizer tokens to the form',
      'Apply HTML output encoding to the URL string',
      'Set HttpOnly and SameSite=Strict on session cookies',
    ],
    explanation: 'SSRF happens server-side on outbound requests; strict allow-listing plus blocking RFC 1918, loopback (127.0.0.1), and metadata (169.254.169.254) IPs is the primary fix.',
  },
  {
    sceneId: 'imds_attack',
    prompt: 'An attacker supplies http://169.254.169.254/latest/meta-data/ to a cloud web app’s image-import feature and steals IAM role credentials. What vulnerability was exploited?',
    answer: 'Server-Side Request Forgery (SSRF)',
    distractors: [
      'Cross-Site Request Forgery (CSRF)',
      'Stored Cross-Site Scripting (XSS)',
      'SQL Injection',
    ],
    explanation: '169.254.169.254 is the cloud link-local instance metadata service (IMDS) — stealing IAM credentials via a server URL fetcher is the textbook cloud SSRF attack.',
  },
  {
    sceneId: 'imdsv2_fix',
    prompt: 'Which cloud platform hardening control directly blocks simple GET-based SSRF attacks against 169.254.169.254?',
    answer: 'Enforcing IMDSv2 (requires a PUT session token header)',
    distractors: [
      'Enabling Content Security Policy (CSP) in the browser',
      'Switching from HTTP to HTTPS on the public load balancer',
      'Turning on SameSite=Lax cookies',
    ],
    explanation: 'IMDSv2 requires an initial PUT request to obtain a short-lived session token header, blocking simple GET-based SSRF metadata theft.',
  },
  {
    sceneId: 'allowlist_fix',
    prompt: 'Why is a URL deny-list (blocking the literal string "127.0.0.1" or "localhost") weaker than an allow-list for stopping SSRF?',
    answer: 'Attackers bypass deny-lists using alternate IP encodings, IPv6, HTTP 302 redirects, or DNS rebinding',
    distractors: [
      'Deny-lists only work on client-side browsers',
      'Servers ignore deny-lists over HTTPS',
      'Allow-lists automatically fix SQL injection too',
    ],
    explanation: 'Deny-lists fail against tricks like 2130706433 (decimal 127.0.0.1), http://[::1], open redirects to 169.254.169.254, and DNS rebinding. Validate resolved IPs against an allow-list and disable redirects.',
  },
  {
    sceneId: 'lan_attack',
    prompt: 'How does SSRF differ fundamentally from CSRF?',
    answer: 'SSRF tricks the target web server into making unauthorized requests (often into internal networks); CSRF tricks the victim’s browser into making requests using their cookies',
    distractors: [
      'SSRF only targets databases; CSRF only targets cloud metadata',
      'SSRF requires JavaScript execution in the victim browser; CSRF does not',
      'SSRF is prevented by SameSite cookies; CSRF is prevented by IMDSv2',
    ],
    explanation: 'Remember who gets forged: CSRF = Client/Browser sends a forged request; SSRF = Server sends a forged request behind the firewall.',
  },
  {
    sceneId: 'imdsv2_fix',
    prompt: 'Beyond application-level URL allow-listing, what network-layer architecture control limits SSRF impact if a DMZ web server is tricked?',
    answer: 'Network segmentation & egress firewall rules blocking the web server from reaching internal admin subnets',
    distractors: [
      'Output encoding all HTML responses',
      'Adding a Content Security Policy header',
      'Enabling VLAN 1 native trunking',
    ],
    explanation: 'Strict egress filtering and network segmentation ensure a public-facing web server cannot initiate connections to internal management or database subnets.',
  },
];

export function SsrfLabRecall({ props, onComplete }: RecallGameProps) {
  const count = typeof props.rounds === 'number' ? Math.max(4, Math.min(SSRF_QUESTIONS.length, props.rounds)) : 6;
  const rounds = useMemo(
    () =>
      shuffle(SSRF_QUESTIONS)
        .slice(0, count)
        .map((q) => ({ ...q, options: shuffle([q.answer, ...q.distractors]) })),
    [count]
  );

  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [misses, setMisses] = useState<string[]>([]);
  const [start] = useState(() => Date.now());
  const timerRef = useRef<number | null>(null);
  const { shake, isShaking } = useShake();

  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const round = rounds[idx];
  const answered = picked !== null;
  const isRight = picked === round.answer;

  const advance = (nextRes: boolean[], nextMisses: string[]) => {
    if (timerRef.current) { window.clearTimeout(timerRef.current); timerRef.current = null; }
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

  const choose = (opt: string) => {
    if (answered) return;
    setPicked(opt);
    const ok = opt === round.answer;
    if (!ok) shake(opt);
    const nextRes = [...results, ok];
    const nextMisses = ok ? misses : [...misses, `${round.answer} — ${round.explanation}`];
    setResults(nextRes);
    setMisses(nextMisses);
    if (ok) {
      timerRef.current = window.setTimeout(() => advance(nextRes, nextMisses), 1400);
    }
  };

  return (
    <div>
      <GameHeader
        title="SSRF Defense Drill"
        instructions="Watch the server-side VPC request path and choose the best CISSP answer."
        round={idx}
        rounds={rounds.length}
        results={results}
      />
      <div key={idx} className="mem-fade-up space-y-3">
        <SsrfSceneSvg sceneId={round.sceneId} hideHint={!answered} replayKey={`${idx}-${answered}`} />
        <p className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
          {round.prompt}
        </p>
        <div className="grid gap-2">
          {round.options.map((opt) => {
            const tone = !answered
              ? choiceIdle
              : opt === round.answer
                ? choiceRight
                : opt === picked
                  ? choiceWrong
                  : choiceDim;
            return (
              <button
                key={opt}
                type="button"
                disabled={answered}
                onClick={() => choose(opt)}
                className={`${choiceBtn} ${tone} flex items-center justify-between gap-2 ${isShaking(opt) ? 'mem-shake' : ''}`}
              >
                <span>{opt}</span>
                {answered && opt === round.answer && <Check className="h-4 w-4 shrink-0 text-emerald-500" />}
                {answered && opt === picked && opt !== round.answer && <X className="h-4 w-4 shrink-0 text-rose-500" />}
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
              {isRight ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />}
              <span>
                <strong>{isRight ? 'Correct!' : 'Watch out!'} </strong>
                {round.explanation}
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
