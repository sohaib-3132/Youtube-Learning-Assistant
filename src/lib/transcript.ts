import type { TranscriptData, CaptionTrackInfo } from '../types';
import { allowedFetch } from './security';
import { parseTranscriptPayload, buildTranscriptData } from './transcript-parse';

const transcriptCache = new Map<string, TranscriptData>();

const TRANSCRIPT_UNAVAILABLE =
  "Couldn't load a transcript for this video. This video may not have captions.";

interface PlayerCaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  name?: { simpleText?: string };
  kind?: string;
}

export interface ContentTranscriptMessages {
  GET_CAPTION_TRACKS: { videoId: string };
  SCRAPE_DOM_TRANSCRIPT: { videoId: string };
}

export type CaptionTracksResponse = {
  success: boolean;
  tracks?: CaptionTrackInfo[];
  error?: string;
};

export type DomTranscriptResponse = {
  success: boolean;
  segments?: { startMs: number; durationMs: number; text: string }[];
  language?: string;
  error?: string;
};

async function findYouTubeTabId(videoId: string): Promise<number | undefined> {
  const patterns = ['*://*.youtube.com/watch*', '*://youtube.com/watch*'];
  const tabs = await chrome.tabs.query({ url: patterns });
  const match = tabs.find((t) => t.url?.includes(`v=${videoId}`));
  if (match?.id) return match.id;
  if (tabs.length > 0) return tabs[0].id;

  const activeTabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeTab = activeTabs[0];
  if (activeTab?.url?.includes('/watch') && activeTab.id) {
    return activeTab.id;
  }
  return undefined;
}

async function getCaptionTracksFromTab(
  videoId: string,
  tabId?: number
): Promise<CaptionTrackInfo[]> {
  const id = tabId ?? (await findYouTubeTabId(videoId));
  if (!id) return [];

  try {
    const response = (await new Promise<CaptionTracksResponse>((resolve, reject) => {
      try {
        chrome.tabs.sendMessage(id, { type: 'GET_CAPTION_TRACKS', videoId }, (resp) => {
          const err = chrome.runtime.lastError;
          if (err) return reject(err);
          resolve(resp as CaptionTracksResponse);
        });
      } catch (e) {
        reject(e);
      }
    })) as CaptionTracksResponse;
    return response.success ? response.tracks ?? [] : [];
  } catch {
    return [];
  }
}

async function scrapeDomTranscriptFromTab(
  videoId: string,
  tabId?: number
): Promise<TranscriptData | null> {
  const id = tabId ?? (await findYouTubeTabId(videoId));
  if (!id) return null;

  try {
    const response = (await new Promise<DomTranscriptResponse>((resolve, reject) => {
      try {
        chrome.tabs.sendMessage(id, { type: 'SCRAPE_DOM_TRANSCRIPT', videoId }, (resp) => {
          const err = chrome.runtime.lastError;
          if (err) return reject(err);
          resolve(resp as DomTranscriptResponse);
        });
      } catch (e) {
        reject(e);
      }
    })) as DomTranscriptResponse;

    if (!response.success || !response.segments?.length) return null;

    return buildTranscriptData(videoId, response.segments, response.language);
  } catch {
    return null;
  }
}

function normalizeBaseUrl(baseUrl: string): string[] {
  let absolute = baseUrl;
  try {
    absolute = new URL(baseUrl, 'https://www.youtube.com').toString();
  } catch {
    return [baseUrl];
  }

  const urls: string[] = [absolute];
  try {
    const parsed = new URL(absolute);
    if (!parsed.searchParams.has('fmt')) {
      const json3 = new URL(parsed);
      json3.searchParams.set('fmt', 'json3');
      urls.push(json3.toString());

      const srv3 = new URL(parsed);
      srv3.searchParams.set('fmt', 'srv3');
      urls.push(srv3.toString());
    }
  } catch {
    // use absolute only
  }
  return [...new Set(urls)];
}

function findCaptionTracks(player: Record<string, unknown>): PlayerCaptionTrack[] {
  const tracks = [] as PlayerCaptionTrack[];

  function collect(obj: unknown): void {
    if (!obj || typeof obj !== 'object') return;
    const value = obj as Record<string, unknown>;

    if (Array.isArray(value.captionTracks)) {
      const candidate = value.captionTracks as unknown[];
      if (candidate.length > 0 && candidate.every((item) => typeof item === 'object')) {
        tracks.push(...(candidate as PlayerCaptionTrack[]));
        return;
      }
    }

    for (const key of Object.keys(value)) {
      if (key === 'captionTracks') {
        continue;
      }
      collect(value[key]);
    }
  }

  collect(player);
  return tracks;
}

function isTranscriptUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const origin = parsed.origin;
    return (
      origin === 'https://www.youtube.com' ||
      origin === 'https://youtube.com' ||
      origin.endsWith('.googlevideo.com')
    );
  } catch {
    return false;
  }
}

async function fetchFromBaseUrl(
  baseUrl: string,
  videoId: string,
  language?: string
): Promise<TranscriptData | null> {
  for (const url of normalizeBaseUrl(baseUrl)) {
    if (!isTranscriptUrl(url)) continue;

    try {
      const response = await allowedFetch(url);
      if (!response.ok) continue;

      const body = await response.text();
      const data = parseTranscriptPayload(body, videoId, language);
      if (data && data.segments.length > 0) return data;
    } catch {
      continue;
    }
  }
  return null;
}

function preferManualTracks(tracks: CaptionTrackInfo[]): CaptionTrackInfo[] {
  const manual = tracks.filter((t) => t.kind !== 'asr');
  return manual.length > 0 ? manual : tracks;
}

export async function getTranscript(
  videoId: string,
  tabId?: number
): Promise<TranscriptData> {
  const cached = transcriptCache.get(videoId);
  if (cached) return cached;

  const tracks = preferManualTracks(await getCaptionTracksFromTab(videoId, tabId));

  for (const track of tracks) {
    const data = await fetchFromBaseUrl(track.baseUrl, videoId, track.languageCode);
    if (data) {
      transcriptCache.set(videoId, data);
      return data;
    }
  }

  const domData = await scrapeDomTranscriptFromTab(videoId, tabId);
  if (domData) {
    transcriptCache.set(videoId, domData);
    return domData;
  }

  throw new Error(TRANSCRIPT_UNAVAILABLE);
}

export function clearTranscriptCache(): void {
  transcriptCache.clear();
}

export { TRANSCRIPT_UNAVAILABLE };
