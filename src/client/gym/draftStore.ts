import type { Draft } from './training.ts';

/** Keeps an unfinished session on the device, so closing the app mid-workout loses nothing. */
const keyFor = (id: string) => `trackstar-workout-${id}`;

export function readDraft(id: string): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(keyFor(id)) ?? 'null') as Draft | null;
    return draft && Array.isArray(draft.exercises) ? draft : null;
  } catch {
    return null;
  }
}

export function writeDraft(id: string, draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(keyFor(id), JSON.stringify(draft));
    else localStorage.removeItem(keyFor(id));
  } catch (error) {
    console.error('Keeping the unfinished session failed', error);
  }
}
