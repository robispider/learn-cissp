import { useEffect, useId, useState, type CSSProperties } from 'react';
import {
  AppWindow, Braces, ChevronLeft, ChevronRight, CircleAlert, Database,
  MessageSquare, Pause, Play, RotateCcw, Search, Server, ShieldCheck, Type, type LucideIcon,
} from 'lucide-react';
import type { PluginViewProps, RecallGameProps } from '../types';
import { ChoiceQuiz, type ChoiceRound } from './choice-quiz';
import './xss-flow.css';

interface Stage {
  label: string;
  clue: string;
  title: string;
  detail: string;
  Icon: LucideIcon;
}

interface Scenario {
  id: string;
  name: string;
  cue: string;
  context: string;
  stages: [Stage, Stage, Stage];
  defense: { name: string; detail: string };
}

const scenarios: Scenario[] = [
  {
    id: 'stored',
    name: 'Stored',
    cue: 'Saved, then loaded',
    context: 'A visitor opens a forum thread after a comment was posted.',
    stages: [
      { label: 'Comment form', clue: 'Post a comment', Icon: MessageSquare,
        title: 'Someone submits a comment', detail: 'The forum receives a comment containing untrusted data.' },
      { label: 'Database', clue: 'Saved for later', Icon: Database,
        title: 'The forum saves the comment', detail: 'The data stays in the database after the original request ends. A later request can retrieve it.' },
      { label: 'Visitor’s tab', clue: 'Later page load', Icon: AppWindow,
        title: 'A visitor opens the thread', detail: 'The forum reads the saved comment and inserts it into the page without encoding it for HTML text. The browser could interpret part of the comment as code.' },
    ],
    defense: {
      name: 'Encode comment output',
      detail: 'The forum encodes the comment for the HTML text context as it builds the page. The saved comment appears as text in the visitor’s browser.',
    },
  },
  {
    id: 'reflected',
    name: 'Reflected',
    cue: 'Echoed in the reply',
    context: 'A search page shows the term from the current request.',
    stages: [
      { label: 'Search request', clue: 'Send a term', Icon: Search,
        title: 'The request carries a search term', detail: 'The search term contains untrusted data. It travels with this request.' },
      { label: 'Web server', clue: 'Build a reply', Icon: Server,
        title: 'The server echoes the term', detail: 'The server copies the term into its immediate reply. This example has no save-and-retrieve step.' },
      { label: 'Results tab', clue: 'Same response', Icon: AppWindow,
        title: 'The browser renders the reply', detail: 'The response includes the original term in the results heading without HTML text encoding. The browser could interpret part of it as code.' },
    ],
    defense: {
      name: 'Encode the echoed term',
      detail: 'The server encodes the search term for the HTML text context before adding it to the heading. The browser displays it as text.',
    },
  },
  {
    id: 'dom',
    name: 'DOM-based',
    cue: 'Unsafe DOM update',
    context: 'A page already open in the browser updates its preview.',
    stages: [
      { label: 'Page state', clue: 'In the browser', Icon: AppWindow,
        title: 'Untrusted data is already in the tab', detail: 'In this example, the data is held in the current tab’s page state. The server’s page response stays the same.' },
      { label: 'Page script', clue: 'Read the value', Icon: Braces,
        title: 'Browser JavaScript reads the value', detail: 'The page’s own script takes the value from page state and prepares to update the preview.' },
      { label: 'Page preview', clue: 'Update the DOM', Icon: AppWindow,
        title: 'The script updates the preview', detail: 'The script uses an unsafe DOM update that treats the value as page markup. This can make the browser run code in the page.' },
    ],
    defense: {
      name: 'Use a text-only DOM update',
      detail: 'The script uses a text-only API such as textContent for this preview. The browser inserts the value as text without interpreting it as markup.',
    },
  },
];

const positions = ['16.667%', '50%', '83.333%'];
const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500';
const playerButton = `${focusClass} inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold disabled:opacity-40 sm:gap-1.5 sm:px-3`;

function FlowPlayer({ scenario, protectedOutput, mode }: {
  scenario: Scenario;
  protectedOutput: boolean;
  mode: PluginViewProps['mode'];
}) {
  const last = scenario.stages.length - 1;
  const [index, setIndex] = useState(mode === 'review' ? last : 0);
  const [playback, setPlayback] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [showMotion, setShowMotion] = useState(mode === 'learn');
  const complete = index === last;
  const playing = playback === 'playing' && !complete;
  const stage = scenario.stages[index];
  const safe = complete && protectedOutput;
  const Marker = safe ? ShieldCheck : CircleAlert;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setIndex(index + 1), 4200);
    return () => window.clearTimeout(timer);
  }, [index, playing]);

  function seek(next: number) {
    setShowMotion(true);
    setPlayback('idle');
    setIndex(next);
  }

  function togglePlayback() {
    setShowMotion(true);
    if (complete) setIndex(0);
    setPlayback(playing ? 'paused' : 'playing');
  }

  const route = {
    '--xss-from': positions[Math.max(0, index - 1)],
    '--xss-to': positions[index],
  } as CSSProperties;

  return (
    <div className="space-y-2">
      <div className="xss-scene" data-scenario={scenario.id}>
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-300">
          <AppWindow size={16} aria-hidden="true" />
          {scenario.id === 'dom' ? 'Entire flow inside one browser tab' : 'Server-rendered page example'}
        </div>
        <p className="mb-4 text-sm font-semibold text-white sm:text-base">{scenario.context}</p>

        <ol className="grid grid-cols-3" aria-label={`${scenario.name} XSS stages`}>
          {scenario.stages.map(({ label, clue, Icon }, i) => (
            <li key={label} className="min-w-0">
              <button
                type="button"
                aria-current={index === i ? 'step' : undefined}
                className={`xss-node ${focusClass}`}
                onClick={() => seek(i)}
              >
                <span className="xss-icon">
                  <Icon aria-hidden="true" />
                  <span className="xss-step" aria-hidden="true">{i + 1}</span>
                </span>
                <span className="xss-node-label">{label}</span>
                <span className="xss-node-clue">{clue}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="xss-rail" data-safe={safe} aria-hidden="true">
          <span className="xss-rail-base" />
          <div key={`${index}-${safe}`} className="xss-hop" data-moving={showMotion && index > 0} data-paused={playback === 'paused'} style={route}>
            {index > 0 && <span className="xss-route" />}
            <span className="xss-marker"><Marker size={17} /></span>
          </div>
        </div>

        <div className="xss-caption" aria-live="polite" aria-atomic="true">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold">
            <Marker className={safe ? 'text-emerald-300' : 'text-rose-300'} size={16} aria-hidden="true" />
            <span className={safe ? 'text-emerald-200' : 'text-rose-200'}>
              {safe ? 'Displayed as text' : complete ? 'Code could run' : 'Untrusted data'}
            </span>
          </p>
          <p className="text-sm font-bold text-white sm:text-base">{stage.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-200">{safe ? scenario.defense.detail : stage.detail}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200">
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" className={`${playerButton} bg-violet-700 text-white hover:bg-violet-600`} onClick={togglePlayback}>
            {playing ? <><Pause size={15} /> Pause</> : complete ? <><RotateCcw size={15} /> Replay</> : <><Play size={15} /> Play flow</>}
          </button>
          <button type="button" className={`${playerButton} hover:bg-slate-200 dark:hover:bg-slate-800`} onClick={() => seek(index - 1)} disabled={index === 0}>
            <ChevronLeft size={15} /> Back
          </button>
          <button type="button" className={`${playerButton} hover:bg-slate-200 dark:hover:bg-slate-800`} onClick={() => seek(index + 1)} disabled={complete}>
            Next <ChevronRight size={15} />
          </button>
        </div>
        <span className="ml-auto px-1 text-xs tabular-nums">Step {index + 1} of {last + 1}</span>
      </div>
    </div>
  );
}

export function XssFlowView({ mode }: PluginViewProps) {
  const [scenario, setScenario] = useState(scenarios[0]);
  const [protectedOutput, setProtectedOutput] = useState(false);
  const defenseLabel = useId();

  return (
    <section className="space-y-3" aria-label="Compare the three XSS flows">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2" role="group" aria-label="Choose an XSS scenario">
        {scenarios.map((option) => {
          const { Icon } = option.stages[1];
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={option.id === scenario.id}
              onClick={() => setScenario(option)}
              className={`${focusClass} flex min-w-0 flex-col items-start gap-1 rounded-xl border border-slate-200 bg-white px-1.5 py-2.5 text-left text-slate-800 transition hover:border-violet-400 aria-pressed:border-violet-500 aria-pressed:bg-violet-50 sm:px-3 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:aria-pressed:border-violet-400 dark:aria-pressed:bg-violet-950/60`}
            >
              <Icon size={16} className="text-violet-600 dark:text-violet-300" aria-hidden="true" />
              <span className="text-xs font-bold leading-tight sm:text-sm">{option.name}</span>
              <span className="text-[11px] leading-tight text-slate-600 dark:text-slate-300">{option.cue}</span>
            </button>
          );
        })}
      </div>

      <FlowPlayer key={scenario.id} scenario={scenario} protectedOutput={protectedOutput} mode={mode} />

      <button
        type="button"
        role="switch"
        aria-labelledby={defenseLabel}
        aria-checked={protectedOutput}
        onClick={() => setProtectedOutput((current) => !current)}
        className={`${focusClass} flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 text-left text-slate-800 hover:border-emerald-500 aria-checked:border-emerald-500 aria-checked:bg-emerald-50 sm:p-3 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:aria-checked:border-emerald-500 dark:aria-checked:bg-emerald-950/40`}
      >
        <Type size={18} className="shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span id={defenseLabel} className="block text-sm font-bold">{scenario.defense.name}</span>
          <span className="block text-xs text-slate-600 dark:text-slate-300">{protectedOutput ? 'Defense on' : 'Defense off'}</span>
        </span>
        <span className="xss-switch" data-on={protectedOutput} aria-hidden="true" />
      </button>
    </section>
  );
}

const recallRounds: ChoiceRound[] = [
  {
    prompt: 'A comment is saved on Monday. On Tuesday, a visitor opens the thread and the comment is rendered as page code. What identifies the flow?',
    answer: 'Stored XSS',
    distractors: ['Reflected XSS', 'Cross-site request forgery'],
    explanation: 'The forum persisted the comment and retrieved it for a separate page load. Saving it for reuse is the clue.',
  },
  {
    prompt: 'A search term appears as part of the HTML in the server’s immediate reply and is never saved. What identifies the flow?',
    answer: 'Reflected XSS',
    distractors: ['Stored XSS', 'DOM-based XSS'],
    explanation: 'The server echoes data from this request into the same response. Encoding the term for the HTML text context keeps it as text.',
  },
  {
    prompt: 'The server response stays the same. A page script reads browser-held data and treats it as markup while updating a preview. What identifies the flow?',
    answer: 'DOM-based XSS',
    distractors: ['Server-side reflected XSS', 'Cross-site request forgery'],
    explanation: 'The unsafe operation happens when JavaScript updates the DOM. A text-only update keeps the preview as text.',
  },
];

export function XssFlowRecall({ onComplete }: RecallGameProps) {
  return <ChoiceQuiz title="Identify the XSS flow" rounds={recallRounds} onComplete={onComplete} />;
}
