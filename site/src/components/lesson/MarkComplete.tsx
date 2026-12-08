import React, {useEffect, useState} from 'react';
import {lessonId, loadProgress, PROGRESS_EVENT, setDone} from '../progress/progressStore';

/** The "Mark lesson complete" box at the foot of each lesson. It feeds the sidebar ticks and the progress bar on the course home. */
export default function MarkComplete() {
  const [id, setId] = useState('');
  const [done, setDoneState] = useState(false);

  useEffect(() => {
    const me = lessonId(location.pathname);
    setId(me);
    const sync = () => setDoneState(Boolean(loadProgress().done[me]));
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, []);

  return (
    <div className="ew-complete not-content">
      <button className={`ew-btn${done ? '' : ' ew-primary'}`} type="button" aria-pressed={done} disabled={!id} onClick={() => setDone(id, !done)}>
        {done ? '✓ Completed' : 'Mark lesson complete'}
      </button>
      <span>{done ? 'Nice work. The next lesson is linked below.' : 'Saved in this browser only.'}</span>
    </div>
  );
}
