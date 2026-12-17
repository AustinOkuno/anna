import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../../src/core/settings';

describe('sanitizeSettings', () => {
  it('returns defaults for junk', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('x')).toEqual(DEFAULT_SETTINGS);
  });
  it('keeps valid values and clamps or rejects bad ones', () => {
    const s = sanitizeSettings({ theme: 'sepia', fontSize: 400, lineHeight: 'big', view: 'book', justify: false, font: 'comic' });
    expect(s.theme).toBe('sepia');
    expect(s.fontSize).toBe(40);
    expect(s.lineHeight).toBe(DEFAULT_SETTINGS.lineHeight);
    expect(s.view).toBe('book');
    expect(s.justify).toBe(false);
    expect(s.font).toBe('serif');
  });
});
