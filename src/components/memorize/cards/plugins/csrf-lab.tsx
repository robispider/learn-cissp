/**
 * Plugin: csrf-lab — Visual, animated & interactive guide to Cross-Site Request Forgery (CSRF) for CISSP.
 *
 * Core mental model:
 *   CSRF exploits a SITE'S TRUST IN THE VICTIM'S BROWSER — an evil page silently triggers a
 *   state-changing request to bank.com, and the browser AUTOMATICALLY attaches the real session cookie!
 *
 * Primary defenses:
 *   1. Anti-CSRF Synchronizer Tokens — unpredictable per-session secret token evil.com cannot read.
 *   2. SameSite Cookie Attribute (Strict / Lax) — browser withholds cookies on cross-site POSTs.
 *   3. Defense-in-depth: re-authentication for sensitive actions & Origin/Referer header checks.
 *
 * props (all optional):
 *   rounds?: number   number of practice scenarios (default 6)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Cookie,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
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
  BrowserDevice,
  CalmWebPacket,
  WebServerDevice,
} from './web-attack-ui';

type CsrfSceneId = 'attack' | 'token_fix' | 'samesite_fix';

interface CsrfSceneMeta {
  id: CsrfSceneId;
  shortLabel: string;
  title: string;
  safe: boolean;
  story: string;
  httpSnippet: string;
  serverDecision: string;
  statusBar: string;
}

const CSRF_SCENES: CsrfSceneMeta[] = [
  {
    id: 'attack',
    shortLabel: 'CSRF Attack',
    title: '1. The Forged Request — browser auto-attaches your cookie!',
    safe: false,
    story: 'You are logged into bank.com (holding a valid session cookie). You open evil-prize.com in another tab. Its hidden form silently submits POST bank.com/transfer — and your browser obediently attaches your real bank.com cookie!',
    httpSnippet: 'POST /transfer?to=attacker&amt=10000  |  Cookie: sid=VALID_USER_882 (auto-attached!)',
    serverDecision: 'bank.com sees a valid session cookie → executes $10,000 transfer!',
    statusBar: 'VULNERABLE: Browser auto-attaches bank.com cookie to evil.com’s forged POST!',
  },
  {
    id: 'token_fix',
    shortLabel: 'Anti-CSRF Token',
    title: '2. Primary Fix — Anti-CSRF Synchronizer Token',
    safe: true,
    story: 'bank.com embeds a random, unpredictable secret token inside real forms. Because of the Same-Origin Policy, evil-prize.com cannot read bank.com’s page or guess the token — so the forged POST fails validation!',
    httpSnippet: 'POST /transfer  |  Cookie: sid=VALID  |  X-CSRF-Token: MISSING!',
    serverDecision: 'bank.com checks synchronizer token → mismatch/missing → 403 FORBIDDEN!',
    statusBar: 'BLOCKED: evil.com cannot read the secret per-session Anti-CSRF token!',
  },
  {
    id: 'samesite_fix',
    shortLabel: 'SameSite Cookie',
    title: '3. Primary Fix — SameSite Cookie (Strict / Lax)',
    safe: true,
    story: 'bank.com sets Set-Cookie: sid=...; SameSite=Strict (or Lax). When evil-prize.com fires a cross-site POST, the browser sees the cross-site origin and STRIPS the session cookie before sending!',
    httpSnippet: 'POST /transfer  |  Origin: evil-prize.com  |  Cookie: [WITHHELD BY SameSite]',
    serverDecision: 'Request arrives with NO session cookie → bank.com rejects (401 Unauthorized)!',
    statusBar: 'BLOCKED: SameSite cookie tells the browser NOT to send cookies on cross-site requests!',
  },
];

const sceneById = (id: CsrfSceneId) => CSRF_SCENES.find((s) => s.id === id)!;

/** Animated CSRF Flow SVG: Evil Site -> Victim Browser (with Cookie) -> Bank Server. */
function CsrfSceneSvg({
  sceneId,
  hideHint = false,
  replayKey,
}: {
  sceneId: CsrfSceneId;
  hideHint?: boolean;
  replayKey: string | number;
}) {
  const reduced = usePrefersReducedMotion();
  const meta = sceneById(sceneId);
  const isSafe = meta.safe;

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
        viewBox="0 0 560 242"
        className="mx-auto block h-auto w-full"
        role="img"
        aria-label={`Animated CSRF diagram: ${meta.title}`}
      >
        {/* Top pill */}
        <g transform="translate(14, 10)">
          <rect
            x="0"
            y="0"
            width={hideHint ? 176 : 236}
            height="22"
            rx="11"
            fill="#0f172a"
            stroke={hideHint ? '#8b5cf6' : isSafe ? '#10b981' : '#f43f5e'}
            strokeWidth="1.2"
          />
          <text x={hideHint ? 88 : 118} y="14.5" textAnchor="middle" fill="#f8fafc" fontSize="9" fontWeight="900">
            {hideHint ? 'CSRF · IDENTIFY ATTACK / FIX' : `CSRF · ${meta.shortLabel.toUpperCase()}`}
          </text>
        </g>
        <text x="546" y="24" textAnchor="end" fill="#64748b" fontSize="8.2" fontWeight="700">
          TARGET: SITE’S TRUST IN BROWSER
        </text>

        {/* Wires */}
        <line x1="108" y1="108" x2="206" y2="108" stroke="#f43f5e" strokeWidth="2.4" className="mem-dash-flow" />
        <line
          x1="332"
          y1="108"
          x2="444"
          y2="108"
          stroke={isSafe ? '#10b981' : '#f43f5e'}
          strokeWidth="2.6"
          className="mem-dash-flow"
        />

        {/* Left: Evil Site */}
        <AttackerDevice
          x={74}
          y={108}
          label="EVIL-PRIZE.COM"
          sub="Hidden auto-POST form"
          screenText="POST /wire"
        />

        {/* Center: Victim's Authenticated Browser */}
        <BrowserDevice
          x={269}
          y={108}
          url="evil-prize.com (Tab 2)"
          title="VICTIM’S BROWSER"
          sub="Logged into bank.com in Tab 1"
          accent={sceneId === 'samesite_fix' ? '#10b981' : '#38bdf8'}
          danger={!isSafe}
          bodyLine1="Hidden <form> fires"
          bodyLine2={
            sceneId === 'samesite_fix'
              ? 'SameSite strips cookie!'
              : sceneId === 'token_fix'
                ? 'Cannot read CSRF token'
                : 'Auto-attaches bank cookie!'
          }
          shieldLabel={sceneId === 'samesite_fix' ? 'SameSite' : undefined}
          cookieLabel={
            sceneId === 'samesite_fix'
              ? 'Cookie: SameSite=Strict'
              : 'Cookie: bank_sid=882'
          }
        />

        {/* Right: Bank Server */}
        <WebServerDevice
          x={476}
          y={108}
          label="BANK.COM"
          sub={
            sceneId === 'token_fix'
              ? '403: Missing Token'
              : sceneId === 'samesite_fix'
                ? '401: No Cookie Sent'
                : 'Wires $10,000!'
          }
          accent={isSafe ? '#10b981' : '#f59e0b'}
          statusColor={isSafe ? '#22c55e' : '#f43f5e'}
          badge={
            sceneId === 'token_fix'
              ? { text: 'TOKEN CHECK', fill: '#059669' }
              : sceneId === 'samesite_fix'
                ? { text: 'NO COOKIE', fill: '#059669' }
                : { text: 'TRUSTS COOKIE', fill: '#e11d48' }
          }
        />

        {/* Calm Packets */}
        <g key={`${sceneId}-${replayKey}`}>
          {/* Packet 1: Evil site sends hidden forged form trigger to victim browser */}
          <CalmWebPacket
            path="M 110 108 L 204 108"
            dur="4.4s"
            staticX={157}
            staticY={108}
            label="FORGED FORM"
            fill="#e11d48"
            width={74}
            reduced={reduced}
          />
          {/* Packet 2: Victim browser submits to Bank Server */}
          <CalmWebPacket
            path={isSafe ? 'M 334 108 L 434 108' : 'M 334 108 L 444 108'}
            dur="4.6s"
            begin="-1.6s"
            staticX={388}
            staticY={108}
            label={
              sceneId === 'attack'
                ? 'POST + COOKIE!'
                : sceneId === 'token_fix'
                  ? 'NO CSRF TOKEN'
                  : 'NO COOKIE (401)'
            }
            fill={isSafe ? '#059669' : '#e11d48'}
            width={88}
            reduced={reduced}
          />
        </g>

        {/* Bottom status bar */}
        <g transform="translate(14, 206)">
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
            {hideHint ? 'CSRF: EVIL SITE FORGES AN AUTHENTICATED REQUEST USING THE VICTIM’S COOKIE' : meta.statusBar}
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ========================================================================== */
/* LEARN / REVIEW VIEW                                                        */
/* ========================================================================== */

export function CsrfLabView({ mode }: PluginViewProps) {
  const ctl = useStagger(3, 3900, mode === 'learn');
  const [selected, setSelected] = useState<CsrfSceneId>('attack');

  const isAuto = mode === 'learn' && !ctl.done;
  const activeId: CsrfSceneId =
    isAuto && ctl.shown >= 1 && ctl.shown <= 3 ? CSRF_SCENES[ctl.shown - 1].id : selected;
  const meta = sceneById(activeId);

  const pick = (id: CsrfSceneId) => {
    if (!ctl.done) ctl.showAll();
    setSelected(id);
  };

  return (
    <div className="space-y-3">
      {mode === 'learn' && <PlaybackBar ctl={ctl} total={3} label="CSRF: Forged request → Synchronizer token → SameSite" />}

      {/* Scene switcher */}
      <div className="grid grid-cols-3 gap-1.5">
        {CSRF_SCENES.map((s, idx) => {
          const active = activeId === s.id;
          const Icon = s.id === 'attack' ? ShieldAlert : s.id === 'token_fix' ? KeyRound : Cookie;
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
      <CsrfSceneSvg sceneId={activeId} replayKey={activeId} />

      {/* HTTP snippet + story */}
      <div
        key={activeId}
        className={`mem-fade-up space-y-2 rounded-2xl border p-3.5 ${
          meta.safe ? 'border-emerald-500/35 bg-emerald-500/10' : 'border-rose-500/35 bg-rose-500/10'
        }`}
      >
        <div className="text-sm font-extrabold text-slate-900 dark:text-white">{meta.title}</div>
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{meta.story}</p>
        <div className="rounded-xl bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-100">
          <div className={meta.safe ? 'text-emerald-400' : 'text-rose-400'}>{meta.httpSnippet}</div>
          <div className="mt-0.5 text-[10px] text-slate-400">→ {meta.serverDecision}</div>
        </div>
      </div>

      {/* CISSP high-yield summary chips */}
      {(ctl.shown >= 3 || ctl.done) && (
        <div className="mem-fade-up grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
              <KeyRound className="h-3.5 w-3.5" /> Synchronizer Token Pattern
            </div>
            Unpredictable secret token generated server-side per session/form. Evil sites can send requests, but Same-Origin Policy stops them reading the token.
          </div>
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-sky-700 dark:text-sky-300">
              <Cookie className="h-3.5 w-3.5" /> SameSite: Strict vs. Lax
            </div>
            <strong>Strict</strong>: never sends cookies cross-site. <strong>Lax</strong>: blocks cross-site POSTs, allows safe top-level GET link clicks.
          </div>
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
              <Lock className="h-3.5 w-3.5" /> Classic CISSP Traps
            </div>
            <strong>HTTPS</strong> and <strong>HttpOnly</strong> do NOT stop CSRF! And remember: <strong>XSS</strong> runs attacker JS; <strong>CSRF</strong> forges actions using your cookie.
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* INTERACTIVE PRACTICE / RECALL GAME                                         */
/* ========================================================================== */

interface CsrfQuestion {
  sceneId: CsrfSceneId;
  prompt: string;
  answer: string;
  distractors: string[];
  explanation: string;
}

const CSRF_QUESTIONS: CsrfQuestion[] = [
  {
    sceneId: 'token_fix',
    prompt: 'What are the two PRIMARY defenses against Cross-Site Request Forgery (CSRF)?',
    answer: 'Anti-CSRF synchronizer tokens and SameSite cookies',
    distractors: [
      'Parameterized SQL queries and least-privilege DB accounts',
      'Context-aware output encoding and HttpOnly cookies',
      'Allow-listing outbound server IPs and blocking 169.254.169.254',
    ],
    explanation: 'Anti-CSRF synchronizer tokens prove the request came from the legitimate page, and SameSite cookies stop browsers sending cookies on cross-site POSTs.',
  },
  {
    sceneId: 'token_fix',
    prompt: 'Why can an attacker’s webpage (evil.com) NOT include the valid Anti-CSRF synchronizer token when forging a POST to bank.com?',
    answer: 'The browser’s Same-Origin Policy prevents evil.com from reading bank.com’s page or token',
    distractors: [
      'Synchronizer tokens are encrypted with the user’s password',
      'Browsers block all cross-origin HTML forms by default',
      'TLS strips the token header automatically',
    ],
    explanation: 'While evil.com can blindly submit a form to bank.com, the Same-Origin Policy stops evil.com from reading bank.com’s response to steal the random token.',
  },
  {
    sceneId: 'samesite_fix',
    prompt: 'How does setting SameSite=Strict (or SameSite=Lax) on a session cookie mitigate CSRF?',
    answer: 'Instructs the browser to withhold the session cookie on cross-site POST requests',
    distractors: [
      'Prevents JavaScript from calling document.cookie',
      'Encodes HTML tags inside POST bodies',
      'Forces the server to reject internal IP addresses',
    ],
    explanation: 'SameSite prevents the browser from automatically attaching session cookies to forged cross-site state-changing requests.',
  },
  {
    sceneId: 'attack',
    prompt: 'A team already enforces TLS 1.3 and sets HttpOnly + Secure on session cookies, yet attackers still execute unauthorized wire transfers via a malicious link. Why?',
    answer: 'Neither HTTPS nor HttpOnly stops browsers from automatically sending valid cookies on cross-site CSRF requests',
    distractors: [
      'TLS 1.3 disables cookie validation on servers',
      'HttpOnly only works for GET requests',
      'CSRF exploits SQL parsers rather than browsers',
    ],
    explanation: 'In CSRF, the attacker never needs to READ the cookie — the victim’s own browser sends the HttpOnly cookie automatically over valid HTTPS!',
  },
  {
    sceneId: 'attack',
    prompt: 'How does CSRF fundamentally differ from XSS on the CISSP exam?',
    answer: 'CSRF exploits a site’s trust in the victim’s browser; XSS exploits the victim’s trust in a site by running attacker script',
    distractors: [
      'CSRF runs on the database server; XSS runs on the firewall',
      'CSRF requires stealing the session cookie first; XSS never touches cookies',
      'CSRF only affects APIs without cookies; XSS only affects mobile apps',
    ],
    explanation: 'Classic CISSP distinction: XSS = runs attacker JS in the victim’s browser; CSRF = tricks the victim’s browser into sending an unwanted authenticated request.',
  },
  {
    sceneId: 'token_fix',
    prompt: 'For ultra-sensitive actions like changing a password or wiring funds, what extra defense-in-depth step stops CSRF even if a token or cookie control is misconfigured?',
    answer: 'Require step-up re-authentication (current password or MFA) for the action',
    distractors: [
      'Switch the endpoint from POST to GET',
      'Disable Content Security Policy',
      'Store the session ID in the URL query string',
    ],
    explanation: 'Requiring re-authentication (password/MFA) guarantees the human user knowingly approved the sensitive state change.',
  },
];

export function CsrfLabRecall({ props, onComplete }: RecallGameProps) {
  const count = typeof props.rounds === 'number' ? Math.max(4, Math.min(CSRF_QUESTIONS.length, props.rounds)) : 6;
  const rounds = useMemo(
    () =>
      shuffle(CSRF_QUESTIONS)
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
        title="CSRF Defense Drill"
        instructions="Follow the animated cross-site request and pick the best CISSP answer."
        round={idx}
        rounds={rounds.length}
        results={results}
      />
      <div key={idx} className="mem-fade-up space-y-3">
        <CsrfSceneSvg sceneId={round.sceneId} hideHint={!answered} replayKey={`${idx}-${answered}`} />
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
