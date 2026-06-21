import type { TranscriptSegment, CaptionTrackInfo } from '../types';
import { parseClockTimestamp, decodeHtmlEntities, buildTranscriptData } from '../lib/transcript-parse';

interface PlayerCaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  name?: { simpleText?: string };
  kind?: string;
}

export function getPlayerResponse(): Record<string, unknown> | null {
  const win = window as unknown as Record<string, unknown>;
  if (win.ytInitialPlayerResponse && typeof win.ytInitialPlayerResponse === 'object') {
    return win.ytInitialPlayerResponse as Record<string, unknown>;
  }

  for (const script of document.querySelectorAll('script')) {
    const text = script.textContent;
    if (!text?.includes('ytInitialPlayerResponse')) continue;

    const idx = text.indexOf('ytInitialPlayerResponse');
    const braceStart = text.indexOf('{', idx);
    if (braceStart === -1) continue;

    const jsonStr = extractBalancedJson(text, braceStart);
    if (jsonStr) {
      try {
        return JSON.parse(jsonStr) as Record<string, unknown>;
      } catch {
        continue;
      }
    }
  }

  return null;
}

function extractBalancedJson(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];

    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }

  return null;
}

export function getCaptionTracksFromPage(): CaptionTrackInfo[] {
  const player = getPlayerResponse();
  if (!player) return [];

  const captions = player.captions as Record<string, unknown> | undefined;
  const tracklist = captions?.playerCaptionsTracklistRenderer as Record<string, unknown> | undefined;
  const tracks = tracklist?.captionTracks as PlayerCaptionTrack[] | undefined;
  if (!tracks?.length) return [];

  return tracks
    .filter((t) => t.baseUrl)
    .map((t) => ({
      baseUrl: t.baseUrl!,
      languageCode: t.languageCode ?? 'unknown',
      name: t.name?.simpleText,
      kind: t.kind,
    }));
}

export async function scrapeDomTranscript(): Promise<TranscriptSegment[] | null> {
  let segments = parseVisibleTranscriptSegments();
  if (segments.length > 0) return segments;

  const opened = await openTranscriptPanel();
  if (!opened) return null;

  segments = await waitForTranscriptSegments(4000);
  return segments.length > 0 ? segments : null;
}

function parseVisibleTranscriptSegments(): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];

  document.querySelectorAll('ytd-transcript-segment-renderer').forEach((el) => {
    const seg = parseSegmentElement(el);
    if (seg) segments.push(seg);
  });

  return segments;
}

function parseSegmentElement(el: Element): TranscriptSegment | null {
  const timestampEl =
    el.querySelector('.segment-timestamp') ?? el.querySelector('[class*="timestamp"]');

  const textEl =
    el.querySelector('.segment-text') ??
    el.querySelector('yt-formatted-string.segment-text') ??
    el.querySelector('yt-formatted-string');

  const timestamp = timestampEl?.textContent?.trim() ?? '';
  const text = decodeHtmlEntities(textEl?.textContent?.trim() ?? '');

  if (!timestamp || !text) return null;

  return { startMs: parseClockTimestamp(timestamp), durationMs: 0, text };
}

async function openTranscriptPanel(): Promise<boolean> {
  if (document.querySelector('ytd-transcript-segment-renderer')) {
    return true;
  }

  const expandSelectors = [
    '#expand',
    'tp-yt-paper-button#expand',
    'ytd-text-inline-expander #expand',
  ];
  for (const sel of expandSelectors) {
    const btn = document.querySelector(sel) as HTMLElement | null;
    if (btn && btn.offsetParent !== null) {
      btn.click();
      await sleep(300);
      break;
    }
  }

  const candidates = document.querySelectorAll('button, a, yt-formatted-string');
  for (const el of candidates) {
    const text = el.textContent?.toLowerCase() ?? '';
    const label = el.getAttribute('aria-label')?.toLowerCase() ?? '';
    if (text.includes('show transcript') || label.includes('transcript')) {
      (el as HTMLElement).click();
      await sleep(500);
      if (document.querySelector('ytd-transcript-segment-renderer')) {
        return true;
      }
    }
  }

  const moreBtn = document.querySelector(
    'button[aria-label="More actions"], button[aria-label="More"]'
  ) as HTMLElement | null;
  if (moreBtn) {
    moreBtn.click();
    await sleep(400);
    for (const item of document.querySelectorAll('ytd-menu-service-item-renderer, tp-yt-paper-item')) {
      if (item.textContent?.toLowerCase().includes('transcript')) {
        (item as HTMLElement).click();
        await sleep(500);
        return !!document.querySelector('ytd-transcript-segment-renderer');
      }
    }
  }

  return false;
}

async function waitForTranscriptSegments(timeoutMs: number): Promise<TranscriptSegment[]> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const segments = parseVisibleTranscriptSegments();
    if (segments.length > 0) return segments;
    await sleep(250);
  }
  return parseVisibleTranscriptSegments();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function segmentsToTranscriptData(
  videoId: string,
  segments: TranscriptSegment[],
  language?: string
) {
  return buildTranscriptData(videoId, segments, language);
}
