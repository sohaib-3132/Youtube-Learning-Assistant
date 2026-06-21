import { describe, it, expect } from 'vitest';
import {
  parseXmlTranscript,
  parseJson3Transcript,
  parseTranscriptPayload,
  parseClockTimestamp,
  buildTranscriptData,
} from '../src/lib/transcript-parse';

describe('parseXmlTranscript', () => {
  it('parses srv3 XML captions', () => {
    const xml = `
      <transcript>
        <text start="0.0" dur="2.5">Hello world</text>
        <text start="2.5" dur="3.0">Second line</text>
      </transcript>
    `;
    const result = parseXmlTranscript(xml, 'abc123', 'en');
    expect(result?.segments).toHaveLength(2);
    expect(result?.segments[0].text).toBe('Hello world');
    expect(result?.segments[1].startMs).toBe(2500);
  });
});

describe('parseJson3Transcript', () => {
  it('parses json3 caption events', () => {
    const json = JSON.stringify({
      events: [
        { tStartMs: 0, dDurationMs: 2500, segs: [{ utf8: 'Hello' }] },
        { tStartMs: 2500, dDurationMs: 3000, segs: [{ utf8: 'World' }] },
      ],
    });
    const result = parseJson3Transcript(json, 'abc123');
    expect(result?.segments).toHaveLength(2);
    expect(result?.fullText).toContain('[0:00] Hello');
  });
});

describe('parseTranscriptPayload', () => {
  it('auto-detects JSON vs XML', () => {
    const json = '{"events":[{"tStartMs":0,"dDurationMs":1000,"segs":[{"utf8":"Hi"}]}]}';
    expect(parseTranscriptPayload(json, 'v1')?.segments[0].text).toBe('Hi');

    const xml = '<text start="0.0" dur="1.0">Hi</text>';
    expect(parseTranscriptPayload(xml, 'v1')?.segments[0].text).toBe('Hi');
  });
});

describe('parseClockTimestamp', () => {
  it('parses M:SS and H:MM:SS', () => {
    expect(parseClockTimestamp('1:30')).toBe(90_000);
    expect(parseClockTimestamp('1:01:01')).toBe(3_661_000);
  });
});

describe('buildTranscriptData', () => {
  it('builds fullText with timestamps', () => {
    const data = buildTranscriptData('vid', [
      { startMs: 65_000, durationMs: 2000, text: 'Test' },
    ]);
    expect(data.fullText).toBe('[1:05] Test');
  });
});
