/**
 * Course progress, kept in this browser's localStorage: which lessons are marked complete and the best
 * quiz score per lesson. Every read and write is wrapped, so a blocked or private-mode storage just
 * means nothing is remembered, never a broken page.
 */
const KEY = 'ew_academy_progress_v1';
export const PROGRESS_EVENT = 'ew-progress';

export interface Progress {
  done: Record<string, number>;
  quiz: Record<string, {score: number; total: number}>;
}

const empty = (): Progress => ({done: {}, quiz: {}});

/** A lesson's id is its path without the site base or slashes at either end, e.g. "collision/melee-arc". */
export function lessonId(pathname: string, base = '/edgewrath-arena') {
  return pathname.replace(base, '').replace(/^\/+|\/+$/g, '');
}

export function loadProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? {...empty(), ...parsed} : empty();
  } catch {
    return empty();
  }
}

function save(p: Progress) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
  window.dispatchEvent(new CustomEvent(PROGRESS_EVENT));
}

export function setDone(id: string, done: boolean) {
  const p = loadProgress();
  if (done) p.done[id] = Date.now();
  else delete p.done[id];
  save(p);
}

export function saveQuiz(id: string, score: number, total: number) {
  const p = loadProgress();
  const prev = p.quiz[id];
  if (!prev || score >= prev.score) p.quiz[id] = {score, total};
  save(p);
}

export function resetProgress() {
  save(empty());
}
