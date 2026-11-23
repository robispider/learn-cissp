import { useMemo } from 'react';
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react';
import { shuffle, type PluginViewProps, type RecallGameProps } from '../types';
import { PlaybackBar, useStagger } from '../ui';
import { ChoiceQuiz, type ChoiceRound } from './choice-quiz';

const MODELS = {
  blp: {
    name: 'Bell-LaPadula',
    goal: 'Confidentiality',
    levels: ['Confidential', 'Secret', 'Top Secret'],
    accent: 'text-sky-800 dark:text-sky-200',
  },
  biba: {
    name: 'Strict Biba',
    goal: 'Integrity',
    levels: ['Low integrity', 'Medium integrity', 'High integrity'],
    accent: 'text-fuchsia-800 dark:text-fuchsia-200',
  },
} as const;

const MODEL_IDS = ['blp', 'biba'] as const;
type Model = (typeof MODEL_IDS)[number];
type Action = 'Read' | 'Write';
type Direction = 'up' | 'down';

interface Operation {
  action: Action;
  direction: Direction;
  blp: string;
  biba: string;
}

const OPERATIONS: Operation[] = [
  { action: 'Read', direction: 'up', blp: 'Simple security property blocks reading above your clearance.', biba: 'Reading higher-integrity data preserves integrity.' },
  { action: 'Write', direction: 'up', blp: 'Writing upward keeps the data at a higher classification.', biba: 'The star integrity axiom blocks contamination of higher-integrity data.' },
  { action: 'Read', direction: 'down', blp: 'Reading below your clearance preserves confidentiality.', biba: 'The simple integrity axiom blocks reads from lower-integrity sources.' },
  { action: 'Write', direction: 'down', blp: 'The star property blocks disclosure to a lower clearance.', biba: 'Writing to less-trusted data preserves higher-integrity data.' },
];

function isAllowed(model: Model, { action, direction }: Operation) {
  const bellLaPadulaAllows = action === 'Read' ? direction === 'down' : direction === 'up';
  return model === 'blp' ? bellLaPadulaAllows : !bellLaPadulaAllows;
}

function labelFor({ action, direction }: Operation) {
  return action + ' ' + direction;
}

function Decision({ allowed }: { allowed: boolean }) {
  const Icon = allowed ? Check : X;
  const tone = allowed ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300';
  return <span className={'inline-flex items-center gap-1 font-bold ' + tone}><Icon aria-hidden="true" className="h-4 w-4" />{allowed ? 'Allowed' : 'Blocked'}</span>;
}

function Ladder({ model, operation, reveal, animate = false }: {
  model: Model;
  operation?: Operation;
  reveal: boolean;
  animate?: boolean;
}) {
  const { name, goal, levels, accent } = MODELS[model];
  const Arrow = operation?.direction === 'up' ? ArrowUp : ArrowDown;
  const target = operation?.direction === 'up' ? 2 : 0;
  return (
    <section className="min-w-0 space-y-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900 sm:p-3">
      <h3 className={'text-sm font-bold ' + accent}>{name}<span className="block text-xs font-semibold">{goal}</span></h3>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5">
        <ol className="flex flex-col-reverse gap-1">
          {levels.map((level, index) => (
            <li
              key={level}
              className={'rounded-md px-1.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 ' + (
                index === 1 ? 'bg-slate-200 dark:bg-slate-700' : operation && index === target ? 'bg-violet-500/15' : 'bg-slate-100 dark:bg-slate-800'
              )}
            >
              {level}
              {index === 1 && <strong className="block">Subject</strong>}
              {operation && index === target && <strong className="block">Target file</strong>}
            </li>
          ))}
        </ol>
        {operation && (
          <div className={'flex flex-col items-center gap-1 text-xs font-bold ' + accent + (animate ? ' mem-pop' : '')}>
            <Arrow aria-hidden="true" className="h-5 w-5" />
            {operation.action}
            <span className="sr-only"> {operation.direction}</span>
          </div>
        )}
      </div>
      {operation && reveal && (
        <div className={'space-y-1 text-xs text-slate-700 dark:text-slate-200' + (animate ? ' mem-pop' : '')}>
          <Decision allowed={isAllowed(model, operation)} />
          <p>{operation[model]}</p>
        </div>
      )}
    </section>
  );
}

const FRAME_COUNT = OPERATIONS.length + 1;

export function BlpBibaView({ mode }: PluginViewProps) {
  const ctl = useStagger(FRAME_COUNT, 2400, mode === 'learn');
  const active = Math.min(ctl.shown, OPERATIONS.length);
  const operation = OPERATIONS[active - 1];

  return (
    <div className="space-y-3">
      {mode === 'learn' && <PlaybackBar ctl={ctl} total={FRAME_COUNT} label="Compare the same request" />}
      <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950/50 sm:p-4">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          {operation ? labelFor(operation) + ' from the middle level' : 'Compare how the two models handle reads and writes across levels.'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {MODEL_IDS.map((model) => (
            <Ladder key={model + active} model={model} operation={operation} reveal animate={mode === 'learn'} />
          ))}
        </div>
        {ctl.done && (
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200">
            <thead>
              <tr>
                <th scope="col" className="p-1.5">Request</th>
                {MODEL_IDS.map((model) => <th scope="col" className="p-1.5" key={model}>{MODELS[model].name}</th>)}
              </tr>
            </thead>
            <tbody>
              {OPERATIONS.map((rule) => (
                <tr key={labelFor(rule)} className="border-t border-slate-200 dark:border-slate-700">
                  <th scope="row" className="p-1.5">{labelFor(rule)}</th>
                  {MODEL_IDS.map((model) => <td className="p-1.5" key={model}><Decision allowed={isAllowed(model, rule)} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {ctl.done && <p className="text-sm text-slate-700 dark:text-slate-200"><strong>Simple</strong> is the read rule. <strong>Star (*)</strong> is the write rule.</p>}
    </div>
  );
}

export function BlpBibaRecall({ props, onComplete }: RecallGameProps) {
  const pairs = useMemo(() => {
    const scenarios = MODEL_IDS.flatMap((model) => OPERATIONS.map((operation) => ({ model, operation })));
    const rounds = typeof props.rounds === 'number' && Number.isSafeInteger(props.rounds) && props.rounds > 0 ? props.rounds : scenarios.length;
    return Array.from({ length: Math.ceil(rounds / scenarios.length) }, () => shuffle(scenarios)).flat().slice(0, rounds);
  }, [props.rounds]);
  const rounds = useMemo<ChoiceRound[]>(() => pairs.map(({ model, operation }) => {
    const allowed = isAllowed(model, operation);
    return {
      prompt: MODELS[model].name + ': is this ' + labelFor(operation).toLowerCase() + ' request allowed?',
      answer: allowed ? 'Allowed' : 'Blocked',
      distractors: [allowed ? 'Blocked' : 'Allowed'],
      explanation: MODELS[model].name + ' · ' + labelFor(operation) + ': ' + operation[model],
    };
  }), [pairs]);

  return (
    <ChoiceQuiz
      title="Allowed or blocked?"
      rounds={rounds}
      onComplete={onComplete}
      renderScene={(index, selected) => (
        <Ladder key={index} {...pairs[index]} reveal={selected !== null} />
      )}
    />
  );
}
