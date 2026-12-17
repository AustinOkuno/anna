import { describe, expect, it } from 'vitest';
import { countWords, formatDuration, minutesLeft, percent, updateWpm } from '../../src/core/progress';

describe('progress', () => {
  it('percent maps first and last page to 0 and 100', () => {
    expect(percent(0, 9)).toBe(0);
    expect(percent(8, 9)).toBe(100);
    expect(percent(4, 9)).toBe(50);
    expect(percent(0, 1)).toBe(100);
    expect(percent(0, 0)).toBe(0);
  });
  it('counts words', () => expect(countWords('  a  quick\nfox ')).toBe(3));
  it('estimates minutes left', () => {
    expect(minutesLeft(500, 250)).toBe(2);
    expect(minutesLeft(501, 250)).toBe(3);
    expect(minutesLeft(0, 250)).toBe(0);
  });
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('done');
    expect(formatDuration(42)).toBe('42 min left');
    expect(formatDuration(120)).toBe('2 h left');
    expect(formatDuration(135)).toBe('2 h 15 min left');
  });
  it('smooths reading speed and ignores outliers', () => {
    expect(updateWpm(250, 300, 60)).toBe(260);
    expect(updateWpm(250, 5000, 60)).toBe(250);
    expect(updateWpm(250, 10, 2)).toBe(250);
  });
});
