import { useEffect, useState, type CSSProperties } from 'react';
import {
  AppWindow, ArrowDownToLine, ArrowLeft, ArrowRight, BadgeCheck, CalendarDays,
  ChevronLeft, ChevronRight, CircleUserRound, CodeXml, FileBadge2, Fingerprint,
  KeyRound, Monitor, Pause, Play, RotateCcw, ShieldCheck, Ticket, type LucideIcon,
} from 'lucide-react';
import type { PluginViewProps, RecallGameProps } from '../types';
import { ChoiceQuiz, type ChoiceRound } from './choice-quiz';
import './federation-flow.css';

const artifacts = {
  request: { Icon: ArrowDownToLine, color: '#bae6fd' },
  xml: { Icon: FileBadge2, color: '#c4b5fd' },
  code: { Icon: Ticket, color: '#bae6fd' },
  access: { Icon: KeyRound, color: '#fcd34d' },
  identity: { Icon: Fingerprint, color: '#6ee7b7' },
  session: { Icon: BadgeCheck, color: '#86efac' },
  data: { Icon: CalendarDays, color: '#fcd34d' },
};

type Artifact = keyof typeof artifacts;
type Role = 'browser' | 'app' | 'provider' | 'api';

const actorIcons = { browser: Monitor, app: AppWindow, provider: ShieldCheck, api: CalendarDays };

interface FlowStep {
  title: string;
  from: Role;
  to: Role;
  detail: string;
  messages: { kind: Artifact; label: string }[];
}

interface Protocol {
  id: string;
  name: string;
  purpose: string;
  scenario: string;
  color: string;
  Icon: LucideIcon;
  actors: { role: Role; label: string; example: string }[];
  steps: FlowStep[];
}

const browser = { role: 'browser', label: 'Browser', example: 'You' } as const;

const protocols: Protocol[] = [
  {
    id: 'saml',
    name: 'SAML 2.0',
    purpose: 'Workplace SSO',
    scenario: 'Open your company’s HR portal with your work account.',
    color: '#c4b5fd',
    Icon: CodeXml,
    actors: [
      browser,
      { role: 'app', label: 'Service provider', example: 'HR portal (SP)' },
      { role: 'provider', label: 'Identity provider', example: 'Work sign-in (IdP)' },
    ],
    steps: [
      {
        title: 'The portal starts single sign-on',
        from: 'app', to: 'browser', messages: [{ kind: 'request', label: 'Sign-in redirect' }],
        detail: 'You open the HR portal. The portal creates a SAML authentication request and redirects your browser to your workplace identity provider.',
      },
      {
        title: 'Your workplace verifies you',
        from: 'browser', to: 'provider', messages: [{ kind: 'request', label: 'SAML AuthnRequest' }],
        detail: 'Your browser carries the portal’s request. The identity provider signs you in or reuses your existing work session.',
      },
      {
        title: 'The identity provider issues proof',
        from: 'provider', to: 'browser', messages: [{ kind: 'xml', label: 'SAML response with XML assertion' }],
        detail: 'The identity provider returns a form containing a SAML response. Inside, the XML assertion says who signed in and may include attributes such as a work email.',
      },
      {
        title: 'The browser delivers the assertion',
        from: 'browser', to: 'app', messages: [{ kind: 'xml', label: 'POST SAML response' }],
        detail: 'Your browser posts the form to the HR portal. The portal checks the trusted signature, intended audience, and validity period.',
      },
      {
        title: 'The portal opens your session',
        from: 'app', to: 'browser', messages: [{ kind: 'session', label: 'HR portal session' }],
        detail: 'The HR portal trusts the validated assertion and signs you in. Think SAML when you see enterprise browser SSO and XML assertions.',
      },
    ],
  },
  {
    id: 'oauth',
    name: 'OAuth 2.0',
    purpose: 'Delegated API access',
    scenario: 'Give a planner app permission to read your calendar.',
    color: '#fcd34d',
    Icon: KeyRound,
    actors: [
      browser,
      { role: 'app', label: 'Client app', example: 'Planner' },
      { role: 'provider', label: 'Auth server', example: 'Calendar provider' },
      { role: 'api', label: 'Resource server', example: 'Calendar API' },
    ],
    steps: [
      {
        title: 'The planner asks for limited access',
        from: 'app', to: 'browser', messages: [{ kind: 'request', label: 'Authorization redirect' }],
        detail: 'You choose Connect calendar. The planner sends your browser to the authorization server with the requested read scope and a PKCE code challenge.',
      },
      {
        title: 'You approve read access',
        from: 'browser', to: 'provider', messages: [{ kind: 'request', label: 'Calendar read permission' }],
        detail: 'The calendar provider verifies your account and asks for consent. You approve the requested permission to read events.',
      },
      {
        title: 'A short-lived code comes back',
        from: 'provider', to: 'browser', messages: [{ kind: 'code', label: 'Authorization code' }],
        detail: 'The authorization server redirects your browser back to the planner with a one-time authorization code.',
      },
      {
        title: 'The browser hands off the code',
        from: 'browser', to: 'app', messages: [{ kind: 'code', label: 'Authorization code' }],
        detail: 'The browser follows the redirect to the planner. The planner receives the code at its callback URL.',
      },
      {
        title: 'The planner exchanges the code',
        from: 'app', to: 'provider', messages: [{ kind: 'code', label: 'Code + PKCE verifier' }],
        detail: 'The planner sends the code and its PKCE verifier to the token endpoint. The verifier binds the exchange to the original request.',
      },
      {
        title: 'The planner gets an access token',
        from: 'provider', to: 'app', messages: [{ kind: 'access', label: 'Scoped access token' }],
        detail: 'The authorization server issues an access token representing the calendar permissions you granted.',
      },
      {
        title: 'The planner presents the token to the API',
        from: 'app', to: 'api', messages: [{ kind: 'access', label: 'Access token on API request' }],
        detail: 'The calendar API checks the access token and its scope before allowing the planner to read events.',
      },
      {
        title: 'The API returns calendar events',
        from: 'api', to: 'app', messages: [{ kind: 'data', label: 'Calendar events' }],
        detail: 'The planner can display events. The granted read permission limits what it can do with your calendar.',
      },
    ],
  },
  {
    id: 'oidc',
    name: 'OpenID Connect',
    purpose: 'Sign in with identity',
    scenario: 'Sign in to a photo app with an account you already use.',
    color: '#6ee7b7',
    Icon: CircleUserRound,
    actors: [
      browser,
      { role: 'app', label: 'Relying party', example: 'Photo app (RP)' },
      { role: 'provider', label: 'OpenID Provider', example: 'Account provider (OP)' },
    ],
    steps: [
      {
        title: 'The app requests an identity',
        from: 'app', to: 'browser', messages: [{ kind: 'request', label: 'Sign-in redirect with scope=openid' }],
        detail: 'You choose Sign in. The photo app redirects your browser to the OpenID Provider with the openid scope for authentication and a PKCE code challenge.',
      },
      {
        title: 'The provider signs you in',
        from: 'browser', to: 'provider', messages: [{ kind: 'request', label: 'OpenID authentication request' }],
        detail: 'Your browser follows the redirect. You sign in to your account provider, which can reuse an existing session.',
      },
      {
        title: 'A short-lived code comes back',
        from: 'provider', to: 'browser', messages: [{ kind: 'code', label: 'Authorization code' }],
        detail: 'The OpenID Provider redirects your browser to the photo app with a one-time code, just as in the OAuth authorization code flow.',
      },
      {
        title: 'The browser hands off the code',
        from: 'browser', to: 'app', messages: [{ kind: 'code', label: 'Authorization code' }],
        detail: 'The browser follows the redirect. The photo app receives the code at its callback URL.',
      },
      {
        title: 'The app exchanges the code',
        from: 'app', to: 'provider', messages: [{ kind: 'code', label: 'Code + PKCE verifier' }],
        detail: 'The photo app exchanges the code directly at the provider’s token endpoint, using PKCE to bind the exchange to its request.',
      },
      {
        title: 'Two tokens arrive with different jobs',
        from: 'provider', to: 'app', messages: [{ kind: 'identity', label: 'ID token (JWT)' }, { kind: 'access', label: 'Access token' }],
        detail: 'The ID token gives the photo app proof of your identity. The access token can be sent to a protected API such as the provider’s UserInfo endpoint.',
      },
      {
        title: 'The app opens your session',
        from: 'app', to: 'browser', messages: [{ kind: 'session', label: 'Photo app session' }],
        detail: 'The photo app validates the ID token and uses its subject claim to sign you in. OIDC adds that identity proof to OAuth 2.0.',
      },
    ],
  },
];

function FlowScene({ protocol, step, animate, paused }: {
  protocol: Protocol;
  step: FlowStep;
  animate: boolean;
  paused: boolean;
}) {
  const { actors } = protocol;
  const from = actors.findIndex(({ role }) => role === step.from);
  const to = actors.findIndex(({ role }) => role === step.to);
  const center = (index: number) => `${(index + 0.5) / actors.length * 100}%`;
  const reverse = from > to;
  const Arrow = reverse ? ArrowLeft : ArrowRight;
  const routeStyle = {
    '--flow-start': center(from),
    '--flow-end': center(to),
    '--flow-left': center(Math.min(from, to)),
    '--flow-width': `${Math.abs(to - from) / actors.length * 100}%`,
    '--flow-stop': `calc(${center(to)} ${reverse ? '+' : '-'} ${step.messages.length === 1 ? 24 : 37}px)`,
  } as CSSProperties;

  return (
    <div className="federation-scene" style={{ '--flow-accent': protocol.color } as CSSProperties}>
      <p className="mb-4 text-sm font-medium text-slate-200">{protocol.scenario}</p>
      <ol className="grid" style={{ gridTemplateColumns: `repeat(${actors.length}, minmax(0, 1fr))` }}>
        {actors.map(({ role, label, example }, index) => {
          const Icon = actorIcons[role];
          const direction = index === from ? 'Sends' : index === to ? 'Receives' : null;
          return (
            <li key={role} className="federation-actor" data-active={direction !== null}>
              <span className="federation-actor-icon"><Icon aria-hidden="true" /></span>
              <span className="federation-actor-name">{label}</span>
              <span className="federation-actor-example">{example}</span>
              <span className="federation-actor-direction">{direction}</span>
            </li>
          );
        })}
      </ol>

      <div key={step.title} className="federation-route" data-animate={animate} data-paused={paused} style={routeStyle} aria-hidden="true">
        <span className="federation-line" />
        <Arrow className="federation-arrow" />
        <span className="federation-packet">
          {step.messages.map(({ kind }) => {
            const { Icon, color } = artifacts[kind];
            return <span key={kind} style={{ color }}><Icon /></span>;
          })}
        </span>
      </div>

      <div className="federation-caption" aria-live="polite" aria-atomic="true">
        <span className="sr-only">{actors[from].label} sends to {actors[to].label}.</span>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {step.messages.map(({ kind, label }) => {
            const { Icon, color } = artifacts[kind];
            return (
              <span key={kind} className="federation-message" style={{ color }}>
                <Icon aria-hidden="true" size={15} /> {label}
              </span>
            );
          })}
        </div>
        <p className="text-[15px] font-bold text-white">{step.title}</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-300">{step.detail}</p>
      </div>
    </div>
  );
}

const controlClass = 'federation-control inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition disabled:opacity-40 sm:gap-1.5 sm:px-2.5';

function ProtocolPlayer({ protocol, mode }: { protocol: Protocol; mode: PluginViewProps['mode'] }) {
  const [index, setIndex] = useState(0);
  const [playback, setPlayback] = useState<'idle' | 'playing' | 'paused'>('idle');
  const last = protocol.steps.length - 1;
  const playing = playback === 'playing';

  useEffect(() => {
    if (!playing || index === last) return;
    const timer = window.setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 === last) setPlayback('idle');
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [index, last, playing]);

  function goTo(next: number) {
    setPlayback('idle');
    setIndex(next);
  }

  function togglePlayback() {
    if (playing) {
      setPlayback('paused');
      return;
    }
    if (index === last) setIndex(0);
    setPlayback('playing');
  }

  return (
    <div className="space-y-3">
      <FlowScene
        protocol={protocol}
        step={protocol.steps[index]}
        animate={mode === 'learn' || index > 0 || playback !== 'idle'}
        paused={playback === 'paused'}
      />
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950/60">
        <div className="flex flex-wrap items-center justify-between gap-1 text-slate-700 dark:text-slate-200">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" className={`${controlClass} bg-violet-700 text-white hover:bg-violet-600`} onClick={togglePlayback}>
              {playing ? <><Pause size={15} /> Pause</> : index === last ? <><RotateCcw size={15} /> Replay</> : <><Play size={15} /> Play flow</>}
            </button>
            <button type="button" className={`${controlClass} hover:bg-slate-200 dark:hover:bg-slate-800`} onClick={() => goTo(index - 1)} disabled={index === 0}>
              <ChevronLeft size={15} /> Back
            </button>
            <button type="button" className={`${controlClass} hover:bg-slate-200 dark:hover:bg-slate-800`} onClick={() => goTo(index + 1)} disabled={index === last}>
              Next <ChevronRight size={15} />
            </button>
          </div>
          <span className="ml-auto px-1 text-xs tabular-nums text-slate-600 dark:text-slate-300">Step {index + 1} of {last + 1}</span>
        </div>
        <ol className="flex gap-1" aria-label={`${protocol.name} flow steps`}>
          {protocol.steps.map((step, i) => (
            <li key={step.title} className="min-w-0 flex-1">
              <button
                type="button"
                aria-current={i === index ? 'step' : undefined}
                aria-label={`Step ${i + 1}. ${step.title}`}
                title={step.title}
                onClick={() => goTo(i)}
                className="federation-control min-h-8 w-full rounded-md bg-white text-xs font-bold text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-violet-100 aria-[current=step]:bg-violet-700 aria-[current=step]:text-white aria-[current=step]:ring-transparent dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800 dark:aria-[current=step]:bg-violet-700"
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function FederationFlowView({ mode }: PluginViewProps) {
  const [active, setActive] = useState(protocols[0]);

  return (
    <section className="space-y-3" aria-label="Compare the three protocol flows">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2" role="group" aria-label="Choose a protocol">
        {protocols.map((protocol) => (
          <button
            key={protocol.id}
            type="button"
            aria-pressed={active.id === protocol.id}
            onClick={() => setActive(protocol)}
            className="federation-control flex min-w-0 flex-col items-start gap-0.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-left text-slate-800 transition hover:border-violet-400 aria-pressed:border-violet-500 aria-pressed:bg-violet-50 sm:px-3 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:aria-pressed:border-violet-400 dark:aria-pressed:bg-violet-950/60"
          >
            <protocol.Icon className="mb-1 size-4 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            <span className="text-xs font-bold leading-tight sm:text-sm">{protocol.name}</span>
            <span className="text-[11px] leading-tight text-slate-600 dark:text-slate-300">{protocol.purpose}</span>
          </button>
        ))}
      </div>
      <ProtocolPlayer key={active.id} protocol={active} mode={mode} />
    </section>
  );
}

const recallRounds: ChoiceRound[] = [
  {
    prompt: 'Your work account signs you in to an HR portal. The browser posts an XML assertion from your employer. Which protocol is this?',
    answer: 'SAML 2.0',
    distractors: ['OAuth 2.0', 'OpenID Connect'],
    explanation: 'The XML assertion comes from a SAML identity provider. The HR portal validates it to create a sign-in session.',
  },
  {
    prompt: 'A planner needs permission to read your calendar. What should the planner present to the calendar API?',
    answer: 'A scoped access token',
    distractors: ['An ID token', 'An authorization code', 'A SAML XML assertion'],
    explanation: 'OAuth 2.0 gives the planner a scoped access token to present to the calendar API. The authorization code goes to the token endpoint.',
  },
  {
    prompt: 'A photo app requests the openid scope and receives two tokens. Which one should it validate to establish who signed in?',
    answer: 'The OIDC ID token (JWT)',
    distractors: ['The OAuth access token', 'The authorization code', 'A SAML XML assertion'],
    explanation: 'OpenID Connect adds an ID token for the app to validate. The access token serves protected APIs.',
  },
];

export function FederationFlowRecall({ onComplete }: RecallGameProps) {
  return <ChoiceQuiz title="Match the protocol or token" rounds={recallRounds} onComplete={onComplete} />;
}
