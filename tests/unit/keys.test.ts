import { describe, expect, it } from 'vitest';
import { KEYMAP, actionFor, keyName } from '../../src/core/keys';

describe('keys', () => {
  it('names keys with modifiers', () => {
    expect(keyName({ key: 'f', ctrlKey: true })).toBe('Mod+f');
    expect(keyName({ key: 'G', shiftKey: true })).toBe('Shift+G');
    expect(keyName({ key: '?', shiftKey: true })).toBe('?');
    expect(keyName({ key: ' ', shiftKey: true })).toBe('Shift+ ');
  });
  it('maps events to actions', () => {
    expect(actionFor({ key: 'j' })).toBe('next');
    expect(actionFor({ key: 'ArrowLeft' })).toBe('prev');
    expect(actionFor({ key: 'f', metaKey: true })).toBe('search');
    expect(actionFor({ key: 'f' })).toBe('fitPage');
    expect(actionFor({ key: 'G', shiftKey: true })).toBe('last');
    expect(actionFor({ key: '?', shiftKey: true })).toBe('help');
    expect(actionFor({ key: 'q' })).toBeUndefined();
  });
  it('has no key bound twice', () => {
    const all = KEYMAP.flatMap((k) => k.keys);
    expect(new Set(all).size).toBe(all.length);
  });
});
