import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { PluginViewProps, RecallGameProps } from '../types';
import { PlaybackBar, useStagger } from '../ui';
import { ChoiceQuiz, type ChoiceRound } from './choice-quiz';

const MTD = 12;
const RPO = 2;
const WORK_RECOVERY_HOURS = [0, 0, 2, 4];

function RecoveryTimeline({ workHours, showRpo, animate = false }: { workHours: number; showRpo: boolean; animate?: boolean }) {
  const systemHours = MTD - workHours;
  return (
    <figure className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50 sm:p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-end gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
        <span className="flex items-center gap-1"><ArrowLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> Before outage</span>
        <span className="flex items-center justify-end gap-1">After outage <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /></span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="flex min-h-20 items-center justify-end rounded-l-xl bg-amber-500/10 px-2 text-right text-amber-900 dark:text-amber-200">
          {showRpo && (
            <span className={'text-xs sm:text-sm ' + (animate ? 'mem-pop' : '')}>
              <strong className="block">RPO · {RPO}h</strong> Data loss limit
            </span>
          )}
        </div>
        <div className="flex min-w-0 items-stretch overflow-hidden rounded-r-xl border-l-2 border-slate-700 dark:border-slate-300">
          <div
            className={'flex min-w-0 items-center justify-center bg-sky-500/15 px-1 text-center text-xs font-bold text-sky-900 dark:text-sky-200 sm:text-sm ' + (animate ? 'motion-safe:transition-[width] motion-safe:duration-700' : '')}
            style={{ width: systemHours / MTD * 100 + '%' }}
          >
            RTO · {systemHours}h
          </div>
          <div
            className={'flex items-center justify-center overflow-hidden bg-violet-500/15 text-center text-xs font-bold text-violet-900 dark:text-violet-200 sm:text-sm ' + (animate ? 'motion-safe:transition-[width] motion-safe:duration-700' : '')}
            style={{ width: workHours / MTD * 100 + '%' }}
          >
            {workHours > 0 && <span>WRT<br />{workHours}h</span>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] text-xs font-semibold text-slate-700 dark:text-slate-200">
        <div />
        <div className="flex justify-between gap-2 border-x border-t border-slate-400 pt-1">
          <span>Outage · 0h</span><span>MTD · {MTD}h</span>
        </div>
      </div>
      <figcaption className="space-y-1 text-sm text-slate-700 dark:text-slate-200">
        <p><strong>{systemHours}h RTO + {workHours}h WRT = {MTD}h MTD.</strong> As work recovery takes longer, the system recovery window shrinks.</p>
        {showRpo && <p>The RPO sets the oldest acceptable recovery point. Here, it is {RPO} hours before the outage.</p>}
      </figcaption>
    </figure>
  );
}

export function RecoveryTimingView({ card, mode }: PluginViewProps) {
  const ctl = useStagger(WORK_RECOVERY_HOURS.length, 1850, mode === 'learn');
  const workHours = WORK_RECOVERY_HOURS[Math.max(0, ctl.shown - 1)];
  return (
    <div className="space-y-3">
      {mode === 'learn' && <PlaybackBar ctl={ctl} total={WORK_RECOVERY_HOURS.length} label="Follow the outage timeline" />}
      <RecoveryTimeline workHours={workHours} showRpo={ctl.shown >= 2} animate={mode === 'learn'} />
      {ctl.done && (
        <>
          <dl className="grid gap-2 sm:grid-cols-2">
            {card.formulaData?.variables.map(({ symbol, meaning }) => (
              <div key={symbol} className="rounded-lg bg-slate-100 p-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <dt className="font-bold">{symbol}</dt><dd>{meaning}</dd>
              </div>
            ))}
          </dl>
          {card.formulaData && <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{card.formulaData.formula}</p>}
        </>
      )}
    </div>
  );
}

const WORK_HOURS = WORK_RECOVERY_HOURS[WORK_RECOVERY_HOURS.length - 1];
const MAX_SYSTEM_HOURS = MTD - WORK_HOURS;
const ROUNDS: ChoiceRound[] = [
  {
    prompt: 'Maximum tolerable downtime is 12 hours. Verifying data and resuming work takes 4 hours. What is the latest systems can be restored?',
    answer: MAX_SYSTEM_HOURS + ' hours after the outage',
    distractors: ['12 hours after the outage', '4 hours after the outage', '16 hours after the outage'],
    explanation: 'Subtract the 4 hours of work recovery from the 12-hour total. RTO is at most 8 hours.',
  },
  {
    prompt: 'The business has a 2-hour RPO. Where does the oldest acceptable recovery point sit?',
    answer: RPO + ' hours before the outage',
    distractors: ['2 hours after the outage', '2 hours before systems are restored', '2 hours before the downtime limit'],
    explanation: 'RPO looks backward from the outage and limits how much recent data the business can lose.',
  },
  {
    prompt: 'A plan takes 9 hours to restore systems and 4 more hours to resume work. MTD is 12 hours. Does the plan fit?',
    answer: 'No. The plan exceeds MTD by 1 hour.',
    distractors: ['Yes. The plan fits with 3 hours to spare.', 'Yes. It fits exactly.', 'No. The plan exceeds MTD by 4 hours.'],
    explanation: 'RTO + WRT = 13 hours. The plan misses the 12-hour downtime limit by 1 hour.',
  },
];

export function RecoveryTimingRecall({ onComplete }: RecallGameProps) {
  return <ChoiceQuiz title="Read the outage timeline" rounds={ROUNDS} onComplete={onComplete} />;
}
