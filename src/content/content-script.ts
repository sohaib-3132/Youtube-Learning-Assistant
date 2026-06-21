import { initPanel, extractVideoId, getVideoTitle } from './panel';
import {
  getCaptionTracksFromPage,
  scrapeDomTranscript,
} from './transcript-extractor';

function boot(): void {
  const videoId = extractVideoId();
  if (!videoId) return;

  const title = getVideoTitle();
  initPanel(videoId, title);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

let lastVideoId = extractVideoId();

const urlObserver = new MutationObserver(() => {
  const currentId = extractVideoId();
  if (currentId && currentId !== lastVideoId) {
    lastVideoId = currentId;
    const title = getVideoTitle();
    initPanel(currentId, title);
  }
});

urlObserver.observe(document.querySelector('ytd-app') ?? document.body, {
  childList: true,
  subtree: true,
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const currentVideoId = extractVideoId();

  if (message.type === 'GET_CAPTION_TRACKS') {
    if (currentVideoId !== message.videoId) {
      sendResponse({ success: false, tracks: [], error: 'Video mismatch' });
      return true;
    }
    sendResponse({ success: true, tracks: getCaptionTracksFromPage() });
    return true;
  }

  if (message.type === 'SCRAPE_DOM_TRANSCRIPT') {
    if (currentVideoId !== message.videoId) {
      sendResponse({ success: false, error: 'Video mismatch' });
      return true;
    }
    scrapeDomTranscript()
      .then((segments) => {
        sendResponse({
          success: !!segments?.length,
          segments: segments ?? undefined,
        });
      })
      .catch(() => {
        sendResponse({ success: false, error: 'DOM scrape failed' });
      });
    return true;
  }

  return false;
});
