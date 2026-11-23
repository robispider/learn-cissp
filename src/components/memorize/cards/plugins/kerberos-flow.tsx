/**
 * Plugin: kerberos-flow — animated sequence diagram of a Kerberos logon.
 * Message text comes from the card's own sequenceData (6 steps), so editing the JSON
 * updates the animation. The geometry (who talks to whom) lives here.
 *
 * props (all optional):
 *   facts?: string[]   override the three "remember" chips under the diagram
 */
import { useMemo } from 'react';
import { Clock, KeyRound, ServerCrash } from 'lucide-react';
import type { PluginViewProps, RecallGameProps } from '../types';
import { PlaybackBar, usePrefersReducedMotion, useStagger } from '../ui';
import { ChoiceQuiz, type ChoiceRound } from './choice-quiz';

type Actor = 'C' | 'AS' | 'TGS' | 'S';
const X: Record<Actor, number> = { C: 44, AS: 150, TGS: 236, S: 326 };
const ACTOR_LABEL: Record<Actor, string> = { C: 'Client', AS: 'AS', TGS: 'TGS', S: 'Service' };

const FLOW: { from: Actor; to: Actor; short: string; ticket?: 'TGT' | 'ST' }[] = [
  { from: 'C', to: 'AS', short: 'Initial request' },
  { from: 'AS', to: 'C', short: 'TGT + session key', ticket: 'TGT' },
  { from: 'C', to: 'TGS', short: 'TGT + authenticator', ticket: 'TGT' },
  { from: 'TGS', to: 'C', short: 'Service ticket + session key', ticket: 'ST' },
  { from: 'C', to: 'S', short: 'Service ticket + authenticator', ticket: 'ST' },
  { from: 'S', to: 'C', short: 'Optional mutual auth reply' },
];
const ROW0 = 74;
const ROW_H = 34;
const H = ROW0 + ROW_H * FLOW.length + 6;

function Diagram({ drawn, animateLast, highlight }: { drawn: number; animateLast: boolean; highlight?: number }) {
  return (
    <svg viewBox={`0 0 370 ${H}`} className="mx-auto w-full max-w-lg" role="img" aria-label="Kerberos message sequence diagram">
      {/* KDC box */}
      <rect x={112} y={6} width={162} height={H - 10} rx={14} className="fill-amber-500/5 stroke-amber-500/40" strokeDasharray="4 4" />
      <text x={193} y={20} textAnchor="middle" className="fill-amber-600 text-[9px] font-bold uppercase tracking-wider dark:fill-amber-400">
        KDC
      </text>
      {(Object.keys(X) as Actor[]).map((a) => (
        <g key={a}>
          <line x1={X[a]} x2={X[a]} y1={50} y2={H - 4} className="stroke-slate-300 dark:stroke-slate-700" strokeDasharray="3 4" />
          <rect x={X[a] - 34} y={28} width={68} height={22} rx={8} className="fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600" />
          <text x={X[a]} y={43} textAnchor="middle" className="fill-slate-800 text-[11px] font-bold dark:fill-slate-100">
            {ACTOR_LABEL[a]}
          </text>
        </g>
      ))}
      {FLOW.slice(0, drawn).map((m, i) => {
        const y = ROW0 + i * ROW_H + 14;
        const x1 = X[m.from];
        const x2 = X[m.to];
        const dir = x2 > x1 ? 1 : -1;
        const len = Math.abs(x2 - x1);
        const last = animateLast && i === drawn - 1;
        const hl = highlight === i;
        return (
          <g key={i}>
            <line
              x1={x1}
              y1={y}
              x2={x2 - dir * 6}
              y2={y}
              strokeWidth={hl ? 2.5 : 1.8}
              className={`${hl ? 'stroke-violet-500' : 'stroke-slate-600 dark:stroke-slate-300'} ${last ? 'mem-draw' : ''}`}
              style={{ ['--mem-len' as string]: len }}
            />
            <polygon
              points={`${x2},${y} ${x2 - dir * 8},${y - 4.5} ${x2 - dir * 8},${y + 4.5}`}
              className={hl ? 'fill-violet-500' : 'fill-slate-600 dark:fill-slate-300'}
            />
            <text x={(x1 + x2) / 2} y={y - 6} textAnchor="middle" className="fill-slate-700 text-[9.5px] font-semibold dark:fill-slate-200">
              {i + 1}. {m.short}
            </text>
            {last && m.ticket && (
              <g>
                <animateMotion dur="0.8s" fill="freeze" path={`M ${x1} ${y} L ${x2 - dir * 19} ${y}`} />
                <rect width={26} height={15} rx={m.ticket === 'TGT' ? 3 : 7.5} y={-7.5} x={-13} className={m.ticket === 'TGT' ? 'fill-amber-300' : 'fill-emerald-300'} />
                <text textAnchor="middle" y={3} className="fill-slate-950 text-[8px] font-bold">{m.ticket}</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Facts({ facts }: { facts: string[] }) {
  const icons = [KeyRound, Clock, ServerCrash];
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {facts.map((f, i) => {
        const Icon = icons[i % icons.length];
        return (
          <div key={f} className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-white p-2.5 text-[11px] leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" /> {f}
          </div>
        );
      })}
    </div>
  );
}

const DEFAULT_FACTS = [
  'With password-based authentication, the client opens the encrypted part of the AS reply with a key derived from the password.',
  'Servers reject authenticators outside the allowed clock skew (commonly 5 minutes).',
  'The KDC runs the AS and TGS. A realm with only one KDC loses ticket issuance if it goes offline.',
];

function TicketLegend() {
  return (
    <div className="flex flex-wrap justify-center gap-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
      <span><strong className="rounded bg-amber-300 px-1.5 py-0.5 text-slate-950">TGT</strong> Ticket-granting ticket</span>
      <span><strong className="rounded-full bg-emerald-300 px-1.5 py-0.5 text-slate-950">ST</strong> Service ticket</span>
    </div>
  );
}

export function KerberosFlowView({ card, props, mode }: PluginViewProps) {
  const ctl = useStagger(FLOW.length, 2200, mode === 'learn');
  const reduced = usePrefersReducedMotion();
  const steps = card.sequenceData?.steps ?? [];
  const facts = Array.isArray(props.facts) ? (props.facts as string[]) : DEFAULT_FACTS;
  const cur = Math.max(0, ctl.shown - 1);
  return (
    <div className="space-y-3">
      {mode === 'learn' && <PlaybackBar ctl={ctl} total={FLOW.length} label="Follow the tickets" />}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-2 dark:border-slate-800 dark:bg-slate-950/40">
        <Diagram key={ctl.shown} drawn={ctl.shown} animateLast={mode === 'learn' && !reduced} highlight={mode === 'learn' && ctl.shown > 0 && !ctl.done ? cur : undefined} />
        <TicketLegend />
        <p className="mt-2 text-center text-xs text-slate-600 dark:text-slate-300">AS = Authentication Service · TGS = Ticket-Granting Service</p>
      </div>
      {mode === 'learn' && !ctl.done && steps[cur] && ctl.shown > 0 && (
        <p key={cur} className="mem-fade-up rounded-xl bg-slate-100 px-3 py-2 text-sm leading-relaxed text-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <strong>{steps[cur].label}.</strong> {steps[cur].detail}
        </p>
      )}
      {ctl.done && (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-200">
            {steps.map(({ order, label, detail }) => <li key={order}><strong>{label}.</strong> {detail}</li>)}
          </ol>
          <Facts facts={facts} />
        </>
      )}
    </div>
  );
}

export function KerberosFlowRecall({ card, onComplete }: RecallGameProps) {
  const reduced = usePrefersReducedMotion();
  const rounds = useMemo<ChoiceRound[]>(() => {
    const steps = card.sequenceData?.steps;
    const prompts = [
      'The client is starting a new login. Where does it send the initial request?',
      'What ticket does the Authentication Service return?',
      'Where does the client present its TGT?',
      'What ticket does the Ticket-Granting Service return?',
      'Where does the client present the service ticket?',
      'What does the target service do with the ticket?',
    ];
    const answers = [
      ['Send the initial request to the AS', 'Send the initial request to the TGS', 'Send the initial request to the target service'],
      ['Return a ticket-granting ticket', 'Return a ticket for the target service', 'Return the user’s password'],
      ['Present the TGT to the TGS', 'Present the TGT to the target service', 'Present the TGT back to the AS'],
      ['Return a service ticket', 'Return a new TGT', 'Return the target service’s long-term key'],
      ['Present the service ticket to the target service', 'Present the service ticket to the AS', 'Present the service ticket to the TGS'],
      ['Validate the ticket and authenticator', 'Send the ticket to the AS for validation', 'Exchange the ticket for a new TGT'],
    ];
    return FLOW.map(({ short }, i) => ({
      prompt: prompts[i],
      answer: answers[i][0],
      distractors: answers[i].slice(1),
      explanation: steps?.[i]?.detail ?? short,
    }));
  }, [card.sequenceData]);

  return (
    <ChoiceQuiz
      title="What happens next?"
      rounds={rounds}
      onComplete={onComplete}
      renderScene={(index, selected) => (
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-2 dark:border-slate-800 dark:bg-slate-950/40">
          <Diagram
            key={selected === null ? index : index + 1}
            drawn={selected === null ? index : index + 1}
            animateLast={selected !== null && !reduced}
            highlight={selected !== null ? index : undefined}
          />
          <TicketLegend />
        </div>
      )}
    />
  );
}
