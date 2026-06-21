import type { TranscriptData, TranscriptSegment } from '../types';

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

export function formatTimestamp(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function parseClockTimestamp(clock: string): number {
  const parts = clock.trim().split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
  if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  return 0;
}

export function buildTranscriptData(
  videoId: string,
  segments: TranscriptSegment[],
  language?: string
): TranscriptData {
  const fullText = segments
    .map((s) => `[${formatTimestamp(s.startMs)}] ${s.text}`)
    .join('\n');
  return { videoId, segments, fullText, language };
}

export function parseXmlTranscript(xml: string, videoId: string, language?: string): TranscriptData | null {
  const segments: TranscriptSegment[] = [];
  const textRegex = /<text start="([^"]+)" dur="([^"]+)"[^>]*>([^<]*)<\/text>/g;
  let match: RegExpExecArray | null;

  while ((match = textRegex.exec(xml)) !== null) {
    const startSec = parseFloat(match[1]);
    const durSec = parseFloat(match[2]);
    const text = decodeHtmlEntities(match[3].replace(/\n/g, ' ').trim());
    if (text) {
      segments.push({
        startMs: Math.round(startSec * 1000),
        durationMs: Math.round(durSec * 1000),
        text,
      });
    }
  }

  if (segments.length === 0) return null;
  return buildTranscriptData(videoId, segments, language);
}

interface Json3Event {
  tStartMs?: number;
  dDurationMs?: number;
  segs?: { utf8?: string }[];
}

export function parseJson3Transcript(json: string, videoId: string, language?: string): TranscriptData | null {
  try {
    const data = JSON.parse(json) as { events?: Json3Event[] };
    const segments: TranscriptSegment[] = [];

    for (const event of data.events ?? []) {
      const text = (event.segs ?? [])
        .map((s) => s.utf8 ?? '')
        .join('')
        .replace(/\n/g, ' ')
        .trim();
      if (!text || event.tStartMs === undefined) continue;
      segments.push({
        startMs: event.tStartMs,
        durationMs: event.dDurationMs ?? 0,
        text: decodeHtmlEntities(text),
      });
    }

    if (segments.length === 0) return null;
    return buildTranscriptData(videoId, segments, language);
  } catch {
    return null;
  }
}

export function parseTranscriptPayload(
  body: string,
  videoId: string,
  language?: string
): TranscriptData | null {
  const trimmed = body.trim();
  if (trimmed.startsWith('{')) {
    return parseJson3Transcript(trimmed, videoId, language);
  }
  if (trimmed.includes('<text')) {
    return parseXmlTranscript(trimmed, videoId, language);
  }
  return null;
}
