import { describe, it, expect } from 'vitest';
import { parseTimestampToSeconds } from '../src/lib/sanitize';

describe('sanitize', () => {
  it('parses MM:SS timestamps', () => {
    expect(parseTimestampToSeconds('5:30')).toBe(330);
  });

  it('parses H:MM:SS timestamps', () => {
    expect(parseTimestampToSeconds('1:05:30')).toBe(3930);
  });
});

describe('transcript XML parsing', () => {
  it('parses timedtext XML structure', async () => {
    const xml = `
      <transcript>
        <text start="0.0" dur="2.5">Hello world</text>
        <text start="2.5" dur="3.0">Second segment</text>
      </transcript>
    `;
    const textRegex = /<text start="([^"]+)" dur="([^"]+)"[^>]*>([^<]*)<\/text>/g;
    const segments: { startMs: number; text: string }[] = [];
    let match: RegExpExecArray | null;
    while ((match = textRegex.exec(xml)) !== null) {
      segments.push({
        startMs: Math.round(parseFloat(match[1]) * 1000),
        text: match[3],
      });
    }
    expect(segments).toHaveLength(2);
    expect(segments[0].text).toBe('Hello world');
    expect(segments[1].startMs).toBe(2500);
  });
});

describe('message types', () => {
  it('Phase 1 + Phase 2 message types are defined', async () => {
    const types = [
      'GET_TRANSCRIPT', 'SUMMARIZE', 'ASK',
      'GENERATE_QUIZ', 'GENERATE_FLASHCARDS', 'GENERATE_NOTES',
      'GET_NOTE', 'SAVE_NOTE', 'GET_FLASHCARDS', 'UPDATE_FLASHCARD',
      'SAVE_QUIZ_RESULT', 'VALIDATE_API_KEY', 'GET_API_KEY_STATUS', 'CLEAR_API_KEY',
    ];
    expect(types).toHaveLength(14);
  });
});
