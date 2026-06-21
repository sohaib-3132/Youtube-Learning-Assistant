import { describe, it, expect } from 'vitest';
import { parseTimeRange, sliceTranscriptByTime, formatMs } from '../src/lib/time-range';

describe('parseTimeRange', () => {
  it('parses "minute 5-10"', () => {
    const range = parseTimeRange('explain minute 5-10');
    expect(range).toEqual({ startMs: 300_000, endMs: 600_000 });
  });

  it('parses "minutes 5 to 10"', () => {
    const range = parseTimeRange('what happens in minutes 5 to 10');
    expect(range).toEqual({ startMs: 300_000, endMs: 600_000 });
  });

  it('parses clock range "5:00 to 8:30"', () => {
    const range = parseTimeRange('explain from 5:00 to 8:30');
    expect(range).toEqual({ startMs: 300_000, endMs: 510_000 });
  });

  it('parses "at minute 7"', () => {
    const range = parseTimeRange('what is said at minute 7');
    expect(range).toEqual({ startMs: 420_000, endMs: 540_000 });
  });

  it('returns null for unrelated questions', () => {
    expect(parseTimeRange('what is the main topic?')).toBeNull();
  });
});

describe('sliceTranscriptByTime', () => {
  const segments = [
    { startMs: 0, durationMs: 5000, text: 'Intro' },
    { startMs: 300_000, durationMs: 5000, text: 'Middle part' },
    { startMs: 600_000, durationMs: 5000, text: 'End part' },
  ];

  it('slices segments within range', () => {
    const result = sliceTranscriptByTime(segments, { startMs: 290_000, endMs: 310_000 });
    expect(result).toContain('Middle part');
    expect(result).not.toContain('Intro');
  });
});

describe('formatMs', () => {
  it('formats seconds as M:SS', () => {
    expect(formatMs(65_000)).toBe('1:05');
  });

  it('formats hours as H:MM:SS', () => {
    expect(formatMs(3_661_000)).toBe('1:01:01');
  });
});
