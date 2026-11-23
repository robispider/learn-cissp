import { useMemo, useRef, useState, type ReactNode } from 'react';
import { shuffle, type RecallResult } from '../types';
import { choiceBtn, choiceDim, choiceIdle, choiceRight, choiceWrong, GameHeader } from '../ui';

export interface ChoiceRound {
  prompt: string;
  answer: string;
  distractors: readonly string[];
  explanation: string;
}

export function ChoiceQuiz({ title, rounds, renderScene, onComplete }: {
  title: string;
  rounds: readonly ChoiceRound[];
  renderScene?: (index: number, selected: string | null) => ReactNode;
  onComplete: (result: RecallResult) => void;
}) {
  const choices = useMemo(() => rounds.map(({ answer, distractors }) => shuffle([answer, ...distractors])), [rounds]);
  const [results, setResults] = useState<boolean[]>([]);
  const [misses, setMisses] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [started, setStarted] = useState(() => performance.now());
  const duration = useRef(0);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const index = results.length;
  const round = rounds[index];
  const correct = selected === round.answer;

  function choose(option: string) {
    if (selected !== null) return;
    duration.current += performance.now() - started;
    setSelected(option);
  }

  function advance() {
    if (selected === null) return;
    const updatedResults = [...results, correct];
    const updatedMisses = correct ? misses : [...misses, round.explanation];
    if (index === rounds.length - 1) {
      onComplete({
        correct: updatedResults.filter(Boolean).length,
        total: rounds.length,
        hintsUsed: 0,
        durationMs: duration.current,
        misses: updatedMisses,
      });
      return;
    }
    setResults(updatedResults);
    setMisses(updatedMisses);
    setStarted(performance.now());
    setSelected(null);
  }

  return (
    <div className="space-y-3">
      <GameHeader
        title={title}
        instructions={round.prompt}
        round={index}
        rounds={rounds.length}
        results={selected === null ? results : [...results, correct]}
      />
      {renderScene?.(index, selected)}
      <div className="grid gap-2">
        {choices[index].map((option, position) => {
          let tone = choiceIdle;
          if (selected !== null) {
            tone = option === round.answer ? choiceRight : option === selected ? choiceWrong : choiceDim;
          }
          return (
            <button
              key={option}
              ref={position === 0 ? firstChoice : undefined}
              type="button"
              className={choiceBtn + ' ' + tone}
              disabled={selected !== null}
              onClick={() => {
                choose(option);
                window.requestAnimationFrame(() => next.current?.focus());
              }}
            >
              {option}
            </button>
          );
        })}
      </div>
      <div role="status" className="text-sm text-slate-700 dark:text-slate-200">
        {selected !== null && <p><strong>{correct ? 'Correct.' : 'Missed.'}</strong> {round.explanation}</p>}
      </div>
      {selected !== null && (
        <button
          ref={next}
          type="button"
          className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
          onClick={() => {
            advance();
            if (index < rounds.length - 1) window.requestAnimationFrame(() => firstChoice.current?.focus());
          }}
        >
          {index === rounds.length - 1 ? 'Check results' : 'Next question'}
        </button>
      )}
    </div>
  );
}
