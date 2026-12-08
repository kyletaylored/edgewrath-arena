import React, {useState} from 'react';
import {lessonId, saveQuiz} from '../progress/progressStore';

export interface QuizQuestion {
  q: string;
  options: string[];
  /** Index of the right option. */
  answer: number;
  /** Shown once the question is answered, right or wrong. */
  why: string;
}

/** A short check at the end of a lesson. Each answer is marked straight away with its explanation; the score is saved for the course home. */
export default function Quiz({questions, title = 'Check your understanding'}: {questions: QuizQuestion[]; title?: string}) {
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null));
  const answered = picked.filter((p) => p !== null).length;
  const score = picked.filter((p, i) => p === questions[i].answer).length;

  const pick = (qi: number, oi: number) => {
    if (picked[qi] !== null) return;
    const next = picked.slice();
    next[qi] = oi;
    setPicked(next);
    if (next.every((p) => p !== null)) {
      saveQuiz(lessonId(location.pathname), next.filter((p, i) => p === questions[i].answer).length, questions.length);
    }
  };

  return (
    <section className="ew-quiz not-content" aria-label={title}>
      <h3>{title}</h3>
      {questions.map((item, qi) => (
        <fieldset key={qi}>
          <legend>
            {qi + 1}. {item.q}
          </legend>
          {item.options.map((opt, oi) => {
            const chosen = picked[qi] === oi;
            const state = picked[qi] === null ? undefined : oi === item.answer ? 'right' : chosen ? 'wrong' : undefined;
            return (
              <label key={oi} className="ew-quiz-opt" data-state={state}>
                <input type="radio" name={`q${qi}`} checked={chosen} disabled={picked[qi] !== null} onChange={() => pick(qi, oi)} />
                <span>{opt}</span>
              </label>
            );
          })}
          {picked[qi] !== null && (
            <p className="ew-quiz-why" data-ok={String(picked[qi] === item.answer)} role="status">
              {picked[qi] === item.answer ? 'Right. ' : 'Not quite. '}
              {item.why}
            </p>
          )}
        </fieldset>
      ))}
      <div style={{display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap'}}>
        <strong>
          {answered === questions.length ? `You scored ${score} of ${questions.length}.` : `${answered} of ${questions.length} answered`}
        </strong>
        {answered > 0 && (
          <button className="ew-btn" type="button" onClick={() => setPicked(questions.map(() => null))}>
            Try again
          </button>
        )}
      </div>
    </section>
  );
}
