import { Archive, Database, HardDrive, TriangleAlert } from 'lucide-react';
import { MatrixVisual } from '../builtin/visuals';
import type { PluginViewProps, RecallGameProps } from '../types';
import { PlaybackBar, useStagger } from '../ui';
import { ChoiceQuiz, type ChoiceRound } from './choice-quiz';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed'];
const FULL = { name: 'Sun full', days: [0] };
const INCREMENTALS = DAYS.slice(1).map((day, i) => ({ name: day + ' incremental', days: [i + 1] }));
const DIFFERENTIALS = DAYS.slice(1).map((day, i) => ({
  name: day + ' differential',
  days: INCREMENTALS.slice(0, i + 1).map(({ days }) => days[0]),
}));
const INCREMENTAL_CHAIN = [FULL, ...INCREMENTALS];
const DIFFERENTIAL_CHAIN = [FULL, DIFFERENTIALS[2]];
const BACKUP_ROWS = [
  { label: 'Incremental', captures: INCREMENTAL_CHAIN },
  { label: 'Differential', captures: [FULL, ...DIFFERENTIALS] },
];

function Change({ day }: { day: number }) {
  return (
    <span className="rounded bg-sky-500/15 px-1 py-0.5 text-xs font-bold text-sky-900 dark:text-sky-200">
      {day === 0 ? 'Base' : DAYS[day]}
    </span>
  );
}

function BackupCalendar({ captured, animate }: { captured: number; animate: boolean }) {
  return (
    <table className="w-full table-fixed text-left text-xs text-slate-700 dark:text-slate-200">
      <thead>
        <tr>
          <th scope="col" className="w-[5.5rem] p-1 sm:w-24">Backup</th>
          {DAYS.map((day) => <th scope="col" key={day} className="p-1">{day}</th>)}
        </tr>
      </thead>
      <tbody>
        {BACKUP_ROWS.map(({ label, captures }) => (
          <tr key={label}>
            <th scope="row" className="p-1 align-top">{label}</th>
            {captures.map((backup, index) => (
              <td className="p-1 align-top" key={backup.name}>
                <div className="flex min-h-20 flex-col items-start gap-1 rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900">
                  {index < captured && backup.days.map((day) => (
                    <span key={day} className={animate && index + 1 === captured ? 'mem-drop' : undefined}><Change day={day} /></span>
                  ))}
                </div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Restore({ label, applied, finished, animate = false }: {
  label: string;
  applied: typeof INCREMENTAL_CHAIN;
  finished?: boolean;
  animate?: boolean;
}) {
  const restored = new Set(applied.flatMap((backup) => backup.days));
  const complete = restored.size === DAYS.length;
  const missing = DAYS.filter((_, day) => !restored.has(day)).map((day) => day === 'Sun' ? 'Sunday baseline' : day);
  return (
    <section className="min-w-0 space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
        <Database aria-hidden="true" className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" /> {label}
      </h3>
      <ol className="flex flex-wrap gap-1.5">
        {applied.map(({ name }) => (
          <li key={name} className={'flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200' + (animate ? ' mem-drop' : '')}>
            <Archive aria-hidden="true" className="h-3 w-3" /> {name}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
        <HardDrive aria-hidden="true" className="h-3.5 w-3.5" /> Restored:
        {DAYS.flatMap((_, day) => restored.has(day) ? [<Change key={day} day={day} />] : [])}
      </div>
      {finished && (
        <p className={'text-xs font-semibold ' + (complete ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300')}>
          {complete ? 'Restore complete' : 'Restore incomplete. Missing: ' + missing.join(', ')}
        </p>
      )}
    </section>
  );
}

const FRAME_COUNT = 11;

export function BackupRestoreView({ card, mode }: PluginViewProps) {
  const ctl = useStagger(FRAME_COUNT, 1150, mode === 'learn');
  const animate = mode === 'learn';
  const incrementalCount = Math.max(0, ctl.shown - 5);
  const differentialCount = Math.max(0, ctl.shown - 9);
  return (
    <div className="space-y-3">
      {animate && <PlaybackBar ctl={ctl} total={FRAME_COUNT} label="Backup → failure → restore" />}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950/50 sm:p-4">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          Sunday stores the baseline. Each later day adds distinct changes.
        </p>
        <BackupCalendar captured={Math.min(4, ctl.shown)} animate={animate} />
        {ctl.shown >= 5 && (
          <p className={'flex items-center gap-2 rounded-lg bg-amber-500/10 p-2 text-sm font-semibold text-amber-900 dark:text-amber-200' + (animate ? ' mem-fade-up' : '')}>
            <TriangleAlert aria-hidden="true" className="h-4 w-4 shrink-0" /> The system fails after Wednesday’s backup.
          </p>
        )}
        {incrementalCount > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            <Restore label="Incremental restore" applied={INCREMENTAL_CHAIN.slice(0, incrementalCount)} finished={incrementalCount >= 4} animate={animate} />
            {differentialCount > 0 && (
              <Restore label="Differential restore" applied={DIFFERENTIAL_CHAIN.slice(0, differentialCount)} finished={ctl.done} animate={animate} />
            )}
          </div>
        )}
      </div>
      {ctl.done && <MatrixVisual card={card} animate={false} />}
    </div>
  );
}

const RESTORE_ROUNDS = [
  {
    prompt: 'The system fails after Wednesday’s incremental backup. Which sets rebuild the data?',
    explanation: 'An incremental restore needs the Sunday full and every later incremental through Wednesday, in order.',
    bundles: [INCREMENTAL_CHAIN, [FULL, INCREMENTALS[2]], INCREMENTALS],
  },
  {
    prompt: 'The system fails after Wednesday’s differential backup. Which sets are sufficient?',
    explanation: 'Wednesday’s differential already includes Monday and Tuesday changes. Apply it after the Sunday full.',
    bundles: [DIFFERENTIAL_CHAIN, [FULL, DIFFERENTIALS[1]], [DIFFERENTIALS[2]]],
  },
  {
    prompt: 'You only need the Sunday baseline. What is the smallest sufficient restore?',
    explanation: 'The Sunday full backup is sufficient to recover the Sunday baseline.',
    bundles: [[FULL], [INCREMENTALS[0]], [DIFFERENTIALS[0]]],
  },
];

const bundleName = (bundle: typeof INCREMENTAL_CHAIN) => bundle.map(({ name }) => name).join(' + ');
const ROUNDS: ChoiceRound[] = RESTORE_ROUNDS.map(({ prompt, explanation, bundles }) => ({
  prompt, explanation, answer: bundleName(bundles[0]), distractors: bundles.slice(1).map(bundleName),
}));

export function BackupRestoreRecall({ onComplete }: RecallGameProps) {
  return (
    <ChoiceQuiz
      title="Choose the restore chain"
      rounds={ROUNDS}
      onComplete={onComplete}
      renderScene={(index, selected) => {
        const applied = RESTORE_ROUNDS[index].bundles.find((bundle) => bundleName(bundle) === selected);
        if (!applied) return null;
        return index === 2
          ? <p className="text-sm text-slate-700 dark:text-slate-200">{selected === ROUNDS[index].answer ? 'Sunday baseline restored.' : 'Sunday baseline missing.'}</p>
          : <Restore label="Your restore" applied={applied} finished animate />;
      }}
    />
  );
}
