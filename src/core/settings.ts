/** Reader preferences, persisted globally. */
export type Theme = 'light' | 'sepia' | 'dark' | 'black';
export type ViewMode = 'page' | 'book';
export type Fit = 'width' | 'page' | 'custom';

export interface Settings {
  theme: Theme;
  view: ViewMode;
  fit: Fit;
  zoom: number;
  spread: boolean;
  crop: boolean;
  font: 'serif' | 'sans' | 'mono';
  fontSize: number;
  lineHeight: number;
  measure: number; // column width in characters (ch)
  justify: boolean;
  ruler: boolean;
  wpm: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light', view: 'page', fit: 'width', zoom: 1, spread: false, crop: false,
  font: 'serif', fontSize: 20, lineHeight: 1.6, measure: 66, justify: true, ruler: false, wpm: 250,
};

const clamp = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const oneOf = <T>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

/** Merge untrusted stored settings over defaults, clamping every value. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    theme: oneOf(r.theme, ['light', 'sepia', 'dark', 'black'] as const, d.theme),
    view: oneOf(r.view, ['page', 'book'] as const, d.view),
    fit: oneOf(r.fit, ['width', 'page', 'custom'] as const, d.fit),
    zoom: clamp(r.zoom, 0.25, 5, d.zoom),
    spread: bool(r.spread, d.spread),
    crop: bool(r.crop, d.crop),
    font: oneOf(r.font, ['serif', 'sans', 'mono'] as const, d.font),
    fontSize: clamp(r.fontSize, 12, 40, d.fontSize),
    lineHeight: clamp(r.lineHeight, 1.1, 2.4, d.lineHeight),
    measure: clamp(r.measure, 40, 120, d.measure),
    justify: bool(r.justify, d.justify),
    ruler: bool(r.ruler, d.ruler),
    wpm: clamp(r.wpm, 60, 1000, d.wpm),
  };
}
