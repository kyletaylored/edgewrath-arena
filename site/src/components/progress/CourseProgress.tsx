import React, {useEffect, useState} from 'react';
import {loadProgress, PROGRESS_EVENT, resetProgress} from './progressStore';

/** The progress bar on the course home: lessons marked complete out of all lessons. `lessons` is every lesson id, worked out at build time. */
export default function CourseProgress({lessons}: {lessons: string[]}) {
  const [done, setDone] = useState(0);
  const [quizzes, setQuizzes] = useState(0);

  useEffect(() => {
    const sync = () => {
      const p = loadProgress();
      setDone(lessons.filter((id) => p.done[id]).length);
      setQuizzes(lessons.filter((id) => p.quiz[id]).length);
    };
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, [lessons]);

  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  return (
    <div className="ew-progress not-content" aria-label="Course progress">
      <div className="ew-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div style={{width: `${pct}%`}} />
      </div>
      <strong>
        {done} of {lessons.length} lessons · {quizzes} quizzes taken
      </strong>
      {done + quizzes > 0 && (
        <button className="ew-btn" type="button" onClick={resetProgress}>
          Reset
        </button>
      )}
    </div>
  );
}
