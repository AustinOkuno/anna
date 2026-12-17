/** Keyboard map. One place to read and change every shortcut. */
export type Action =
  | 'next' | 'prev' | 'nextScreen' | 'prevScreen' | 'first' | 'last'
  | 'back' | 'forward' | 'toggleView' | 'toggleSidebar' | 'search' | 'goto' | 'bookmark'
  | 'zoomIn' | 'zoomOut' | 'fitWidth' | 'fitPage' | 'spread' | 'crop'
  | 'cycleTheme' | 'readAloud' | 'ruler' | 'rulerDown' | 'rulerUp' | 'library' | 'open' | 'help' | 'escape' | 'fullscreen';

export const KEYMAP: { keys: string[]; action: Action; label: string }[] = [
  { keys: ['ArrowRight', 'j', 'l'], action: 'next', label: 'Next page' },
  { keys: ['ArrowLeft', 'k', 'h'], action: 'prev', label: 'Previous page' },
  { keys: [' ', 'PageDown'], action: 'nextScreen', label: 'Next screen' },
  { keys: ['Shift+ ', 'PageUp'], action: 'prevScreen', label: 'Previous screen' },
  { keys: ['Home', 'g'], action: 'first', label: 'First page' },
  { keys: ['End', 'Shift+G'], action: 'last', label: 'Last page' },
  { keys: ['Alt+ArrowLeft', 'Backspace'], action: 'back', label: 'Back (after a jump)' },
  { keys: ['Alt+ArrowRight', 'Shift+Backspace'], action: 'forward', label: 'Forward' },
  { keys: ['b'], action: 'toggleView', label: 'Switch Page / Book view' },
  { keys: ['t'], action: 'toggleSidebar', label: 'Contents & notes sidebar' },
  { keys: ['Mod+f', '/'], action: 'search', label: 'Search' },
  { keys: ['Mod+g', 'p'], action: 'goto', label: 'Go to page' },
  { keys: ['m'], action: 'bookmark', label: 'Toggle bookmark' },
  { keys: ['Mod+=', '+', '='], action: 'zoomIn', label: 'Zoom in / larger text' },
  { keys: ['Mod+-', '-'], action: 'zoomOut', label: 'Zoom out / smaller text' },
  { keys: ['w'], action: 'fitWidth', label: 'Fit width' },
  { keys: ['f'], action: 'fitPage', label: 'Fit page' },
  { keys: ['d'], action: 'spread', label: 'Two-page spread' },
  { keys: ['c'], action: 'crop', label: 'Crop margins' },
  { keys: ['n'], action: 'cycleTheme', label: 'Cycle theme' },
  { keys: ['a'], action: 'readAloud', label: 'Read aloud from here (Book view)' },
  { keys: ['r'], action: 'ruler', label: 'Reading ruler (Book view)' },
  { keys: ['ArrowDown'], action: 'rulerDown', label: 'Ruler down a line (Book view)' },
  { keys: ['ArrowUp'], action: 'rulerUp', label: 'Ruler up a line (Book view)' },
  { keys: ['Mod+l', 'Shift+L'], action: 'library', label: 'Library' },
  { keys: ['Mod+o', 'o'], action: 'open', label: 'Open a PDF' },
  { keys: ['F11'], action: 'fullscreen', label: 'Full screen' },
  { keys: ['?', 'Shift+?'], action: 'help', label: 'Shortcuts' },
  { keys: ['Escape'], action: 'escape', label: 'Close panel' },
];

export interface KeyLike { key: string; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }

/** Normalize an event to the KEYMAP notation, e.g. "Mod+f", "Shift+G", "j". */
export function keyName(e: KeyLike): string {
  const mods: string[] = [];
  if (e.ctrlKey || e.metaKey) mods.push('Mod');
  if (e.altKey) mods.push('Alt');
  // Shift is implied by printable symbols; only keep it for letters, space and named keys.
  const printableSymbol = e.key.length === 1 && !/[a-z ]/i.test(e.key);
  if (e.shiftKey && !printableSymbol) mods.push('Shift');
  return [...mods, e.key].join('+');
}

export function actionFor(e: KeyLike): Action | undefined {
  const name = keyName(e);
  return KEYMAP.find((k) => k.keys.includes(name))?.action;
}
