import { ScanFace, ShieldAlert, UserRoundCheck } from 'lucide-react';
import type { PluginViewProps, RecallGameProps } from '../types';
import { PlaybackBar, useStagger } from '../ui';
import { ChoiceQuiz, type ChoiceRound } from './choice-quiz';

const CROSSOVER = 0.5;
const THRESHOLDS = [0.18, 0.34, CROSSOVER, 0.68, 0.84];
const plotX = (strictness: number) => 24 + 308 * strictness;
const plotY = (rate: number) => 162 - 138 * rate;
const falseReject = (strictness: number) => 0.06 + 0.8 * strictness ** 2;
const falseAccept = (strictness: number) => falseReject(1 - strictness);

function curve(rate: (strictness: number) => number) {
  return Array.from({ length: 33 }, (_, step) => {
    const strictness = step / 32;
    return [plotX(strictness), plotY(rate(strictness))].join(',');
  }).join(' ');
}

function ErrorPlot({ threshold, animate }: { threshold: number; animate: boolean }) {
  const farCurve = 'stroke-rose-600 dark:stroke-rose-400';
  const frrCurve = 'stroke-sky-700 dark:stroke-sky-400';
  const x = plotX(threshold);
  const farY = plotY(falseAccept(threshold));
  const frrY = plotY(falseReject(threshold));
  const crossoverY = plotY(falseReject(CROSSOVER));
  return (
    <svg
      viewBox="0 0 360 195"
      className="mx-auto w-full max-w-lg overflow-visible"
      role="img"
      aria-label="Illustrative error curves. As the match threshold becomes stricter, FAR falls and FRR rises. Their intersection is the crossover error rate."
    >
      <path d="M24 25 V162 H334" fill="none" className="stroke-slate-400" />
      <text x="24" y="17" className="fill-slate-700 text-[11px] font-semibold dark:fill-slate-200">Error rate</text>
      <text x="24" y="181" className="fill-slate-700 text-[11px] dark:fill-slate-200">Lenient</text>
      <text x="332" y="181" textAnchor="end" className="fill-slate-700 text-[11px] dark:fill-slate-200">Strict</text>
      <text x="178" y="186" textAnchor="middle" className="fill-slate-700 text-[11px] font-semibold dark:fill-slate-200">Match threshold</text>
      <polyline points={curve(falseAccept)} fill="none" strokeWidth="2.5" className={farCurve} />
      <polyline points={curve(falseReject)} fill="none" strokeWidth="2.5" strokeDasharray="6 3" className={frrCurve} />
      <text x="46" y="48" className="fill-rose-700 text-[12px] font-bold dark:fill-rose-300">FAR</text>
      <text x="309" y="48" textAnchor="end" className="fill-sky-700 text-[12px] font-bold dark:fill-sky-300">FRR</text>
      <circle cx={plotX(CROSSOVER)} cy={crossoverY} r="6" fill="none" strokeWidth="2" className="stroke-violet-600 dark:stroke-violet-400" />
      <text x="178" y="115" textAnchor="middle" className="fill-violet-700 text-[12px] font-bold dark:fill-violet-300">CER / EER</text>
      <line x1="0" x2="0" y1="27" y2="162" strokeDasharray="3 4" className={'stroke-slate-500 dark:stroke-slate-400 ' + (animate ? 'motion-safe:transition-transform motion-safe:duration-700' : '')} style={{ transform: 'translateX(' + x + 'px)' }} />
      {[
        { label: 'FAR', y: farY, color: 'fill-rose-600 dark:fill-rose-400' },
        { label: 'FRR', y: frrY, color: 'fill-sky-700 dark:fill-sky-400' },
      ].map(({ label, y, color }) => (
        <circle
          key={label}
          r={threshold === CROSSOVER ? 0 : 4}
          className={color + (animate ? ' motion-safe:transition-transform motion-safe:duration-700' : '')}
          style={{ transform: 'translate(' + x + 'px,' + y + 'px)' }}
        />
      ))}
    </svg>
  );
}

function Gate({ threshold }: { threshold: number }) {
  const legitimateAccepted = threshold <= 0.72;
  const impostorAccepted = threshold <= 0.3;
  return (
    <section aria-label="Example biometric gate" className="space-y-2">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <ScanFace aria-hidden="true" className="h-4 w-4" /> Example gate outcomes at this threshold
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <strong className="flex items-center gap-1"><UserRoundCheck aria-hidden="true" className="h-4 w-4 shrink-0" /> Legitimate user</strong>
          <span className={legitimateAccepted ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}>
            {legitimateAccepted ? 'Accepted' : 'Rejected · FRR error'}
          </span>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <strong className="flex items-center gap-1"><ShieldAlert aria-hidden="true" className="h-4 w-4 shrink-0" /> Impostor</strong>
          <span className={impostorAccepted ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}>
            {impostorAccepted ? 'Accepted · FAR error' : 'Rejected'}
          </span>
        </div>
      </div>
    </section>
  );
}

export function BiometricThresholdView({ mode }: PluginViewProps) {
  const ctl = useStagger(THRESHOLDS.length, 2200, mode === 'learn');
  const threshold = mode === 'review' ? CROSSOVER : THRESHOLDS[Math.max(0, ctl.shown - 1)];
  return (
    <div className="space-y-3">
      {mode === 'learn' && <PlaybackBar ctl={ctl} total={THRESHOLDS.length} label="Move the match threshold" />}
      <figure className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50 sm:p-4">
        <ErrorPlot threshold={threshold} animate={mode === 'learn'} />
        <figcaption className="text-sm text-slate-700 dark:text-slate-200">
          {threshold === CROSSOVER
            ? 'At the crossover, FAR equals FRR. That shared rate is the CER, also called EER.'
            : threshold < CROSSOVER
              ? 'A lenient threshold raises false accepts and lowers false rejects.'
              : 'A strict threshold lowers false accepts and raises false rejects.'}
        </figcaption>
        <Gate threshold={threshold} />
      </figure>
      <dl className="grid gap-2 text-xs text-slate-700 sm:grid-cols-3 dark:text-slate-200">
        <div><dt className="font-bold text-rose-700 dark:text-rose-300">FAR · Type II</dt><dd>Impostor accepted.</dd></div>
        <div><dt className="font-bold text-sky-700 dark:text-sky-300">FRR · Type I</dt><dd>Legitimate user rejected.</dd></div>
        <div><dt className="font-bold text-violet-700 dark:text-violet-300">CER / EER</dt><dd>Where the two rates are equal.</dd></div>
      </dl>
    </div>
  );
}

const ROUNDS: ChoiceRound[] = [
  {
    prompt: 'A biometric gate wrongly rejects its enrolled user. Which error is this?',
    answer: 'False rejection · FRR · Type I',
    distractors: ['False acceptance · FAR · Type II', 'Crossover error rate · CER'],
    explanation: 'A legitimate user rejected by the system is a false rejection (Type I).',
  },
  {
    prompt: 'An impostor passes the biometric check. Which rate counts that error?',
    answer: 'False acceptance rate (FAR)',
    distractors: ['False rejection rate (FRR)', 'Crossover error rate (CER)'],
    explanation: 'An impostor accepted by the system is a false acceptance (Type II).',
  },
  {
    prompt: 'The gate now requires a closer biometric match. What happens to the error rates?',
    answer: 'FAR falls and FRR rises',
    distractors: ['FAR rises and FRR falls', 'Both rates fall', 'Both rates rise'],
    explanation: 'A stricter gate accepts fewer impostors and also rejects more legitimate users.',
  },
  {
    prompt: 'What does the intersection of the FAR and FRR curves give you?',
    answer: 'The crossover error rate (CER)',
    distractors: ['The lowest achievable FAR', 'The lowest achievable FRR'],
    explanation: 'The crossover error rate is the error rate at which FAR and FRR are equal.',
  },
];

export function BiometricThresholdRecall({ onComplete }: RecallGameProps) {
  return <ChoiceQuiz title="Predict the gate outcome" rounds={ROUNDS} onComplete={onComplete} />;
}
