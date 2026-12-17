/** Reading progress and time-left estimates. */
export const DEFAULT_WPM = 250;

export function percent(page: number, pageCount: number): number {
  if (pageCount <= 1) return pageCount === 1 ? 100 : 0;
  return Math.round((Math.min(Math.max(page, 0), pageCount - 1) / (pageCount - 1)) * 100);
}

export function countWords(text: string): number {
  const m = text.match(/\S+/g);
  return m ? m.length : 0;
}

/** Minutes to read `words` at `wpm`, rounded up. */
export function minutesLeft(words: number, wpm = DEFAULT_WPM): number {
  return words <= 0 ? 0 : Math.ceil(words / Math.max(wpm, 1));
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return 'done';
  if (minutes < 60) return `${minutes} min left`;
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return m ? `${h} h ${m} min left` : `${h} h left`;
}

/**
 * Smooth the reader's speed: blend a new observation into the running wpm.
 * Ignores implausible samples (skimming or leaving the app open).
 */
export function updateWpm(current: number, words: number, seconds: number): number {
  if (seconds < 5 || words <= 0) return current;
  const observed = (words / seconds) * 60;
  if (observed < 60 || observed > 1000) return current;
  return Math.round(current * 0.8 + observed * 0.2);
}
