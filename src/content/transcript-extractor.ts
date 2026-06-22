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

  const tracks = findCaptionTracks(player);
  if (!tracks.length) return [];

  return tracks
    .filter((t) => !!t.baseUrl)
    .map((t) => ({
      baseUrl: t.baseUrl!,
      languageCode: t.languageCode ?? 'unknown',
      name: t.name?.simpleText,
      kind: t.kind,
    }));
}

function findCaptionTracks(player: Record<string, unknown>): PlayerCaptionTrack[] {
  const candidates: PlayerCaptionTrack[] = [];

  function collect(obj: unknown): void {
    if (!obj || typeof obj !== 'object') return;
    const value = obj as Record<string, unknown>;

    if (Array.isArray(value.captionTracks) && value.captionTracks.length > 0) {
      candidates.push(...(value.captionTracks as PlayerCaptionTrack[]));
      return;
    }

    for (const key of Object.keys(value)) {
      collect(value[key]);
      if (candidates.length > 0) return;
    }
  }

  collect(player);
  return candidates;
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
  const selectors = [
    'ytd-transcript-segment-renderer',
    'ytd-transcript-line-renderer',
    'ytd-transcript-renderer',
    'div#transcript',
  ];

  const elements = selectors
    .flatMap((selector) => Array.from(document.querySelectorAll(selector)))
    .filter((el) => isVisibleElement(el));

  const segments: TranscriptSegment[] = [];
  elements.forEach((el) => {
    const parsed = parseSegmentElement(el);
    if (parsed) segments.push(parsed);

    if (segments.length === 0) {
      Array.from(el.querySelectorAll('ytd-transcript-segment-renderer, ytd-transcript-line-renderer')).forEach((child) => {
        if (!isVisibleElement(child)) return;
        const seg = parseSegmentElement(child);
        if (seg) segments.push(seg);
      });
    }
  });

  return segments;
}

function hasVisibleTranscriptSegments(): boolean {
  const selector = 'ytd-transcript-segment-renderer, ytd-transcript-line-renderer, ytd-transcript-renderer, div#transcript';
  return Array.from(document.querySelectorAll(selector)).some((el) => isVisibleElement(el as HTMLElement));
}

function parseSegmentElement(el: Element): TranscriptSegment | null {
  const candidateTimestamps = Array.from(
    el.querySelectorAll('.segment-timestamp, [class*="timestamp"], yt-formatted-string[title*=":"]')
  );
  const candidateText = Array.from(
    el.querySelectorAll('.segment-text, yt-formatted-string, span')
  );

  const timestampEl = candidateTimestamps.find((node) => node.textContent?.trim());
  const textEl = candidateText.find((node) => {
    const text = node.textContent?.trim();
    return text && !/transcript|in this video/i.test(text);
  });

  const timestamp = timestampEl?.textContent?.trim() ?? '';
  const text = decodeHtmlEntities(textEl?.textContent?.trim() ?? '');

  if (!timestamp || !text) return null;

  return { startMs: parseClockTimestamp(timestamp), durationMs: 0, text };
}

async function openTranscriptPanel(): Promise<boolean> {
  if (hasVisibleTranscriptSegments()) return true;

  const transcriptButton = findTranscriptToggle();
  if (transcriptButton) {
    transcriptButton.click();
    await sleep(500);
    if (hasVisibleTranscriptSegments()) return true;
  }

  const moreBtn = document.querySelector(
    'button[aria-label="More actions"], button[aria-label="More"]'
  ) as HTMLElement | null;
  if (moreBtn && isVisibleElement(moreBtn)) {
    moreBtn.click();
    await sleep(400);
    const item = findTranscriptMenuItem();
    if (item) {
      item.click();
      await sleep(500);
      return hasVisibleTranscriptSegments();
    }
  }

  return false;
}

function findTranscriptToggle(): HTMLElement | null {
  const exactLabels = [
    'show transcript',
    'open transcript',
    'transcript',
  ];

  const selectors = [
    'button[aria-label], tp-yt-paper-button[aria-label], a[aria-label]',
    'button, tp-yt-paper-button, a',
  ];

  for (const selector of selectors) {
    const elements = Array.from(document.querySelectorAll(selector)) as HTMLElement[];
    for (const button of elements) {
      if (!isVisibleElement(button)) continue;
      const label = (button.getAttribute('aria-label') ?? '').trim().toLowerCase();
      const text = (button.textContent ?? '').trim().toLowerCase();
      if (exactLabels.some((value) => label === value || text === value)) {
        return button;
      }
    }
  }

  return null;
}

function findTranscriptMenuItem(): HTMLElement | null {
  const items = Array.from(document.querySelectorAll('ytd-menu-service-item-renderer, tp-yt-paper-item')) as HTMLElement[];
  return items.find((item) => {
    const text = (item.textContent ?? '').trim().toLowerCase();
    return text === 'transcript' || text === 'show transcript';
  }) ?? null;
}

function isVisibleElement(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return !!(el.offsetParent || el.getClientRects().length);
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
