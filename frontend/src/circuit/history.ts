// Undo/redo for any state value. Pure functions, easy to test.
export interface History<T> { past: T[]; present: T; future: T[] }

const LIMIT = 100;

export const initHistory = <T,>(present: T): History<T> => ({ past: [], present, future: [] });

/** Remember the current state so it can be undone. Call this just before a change. */
export const checkpoint = <T,>(h: History<T>): History<T> => ({
  past: [...h.past.slice(-(LIMIT - 1)), h.present],
  present: h.present,
  future: [],
});

export const setPresent = <T,>(h: History<T>, present: T): History<T> => ({ ...h, present });

export const canUndo = <T,>(h: History<T>) => h.past.length > 0;
export const canRedo = <T,>(h: History<T>) => h.future.length > 0;

export function undo<T>(h: History<T>): History<T> {
  if (!canUndo(h)) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  if (!canRedo(h)) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}
