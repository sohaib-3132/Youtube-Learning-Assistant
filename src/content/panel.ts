import type { TabId } from '../types';
import { sendMessage } from '../lib/messaging';
import { getApiKeyStatus } from '../lib/storage';
import { renderChatTab, resetChatTab, seekVideoToTimestamp } from './tabs/chat-tab';
import { renderQuizTab, resetQuizTab } from './tabs/quiz-tab';
import { renderFlashcardsTab, resetFlashcardsTab } from './tabs/flashcards-tab';
import { renderNotesTab, resetNotesTab } from './tabs/notes-tab';

const PANEL_ID = 'yla-panel-root';
const TABS: { id: TabId; label: string }[] = [
  { id: 'chat', label: 'Chat' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'flashcards', label: 'Cards' },
  { id: 'notes', label: 'Notes' },
];

interface PanelState {
  videoId: string;
  videoTitle: string;
  isLoading: boolean;
  isCollapsed: boolean;
  isOpen: boolean;
  hasApiKey: boolean;
  activeTab: TabId;
}

let state: PanelState = {
  videoId: '',
  videoTitle: '',
  isLoading: false,
  isCollapsed: false,
  isOpen: false,
  hasApiKey: false,
  activeTab: 'chat',
};

let rootEl: HTMLElement | null = null;
let tabContentEl: HTMLElement | null = null;
const tabPanels: Partial<Record<TabId, HTMLElement>> = {};
const renderedTabs = new Set<TabId>();
let storageListenerSetup = false;

export function initPanel(videoId: string, videoTitle: string): void {
  if (document.getElementById(PANEL_ID)) {
    updateVideoContext(videoId, videoTitle);
    return;
  }

  state.videoId = videoId;
  state.videoTitle = videoTitle;

  rootEl = document.createElement('div');
  rootEl.id = PANEL_ID;
  document.body.appendChild(rootEl);

  renderShell();
  checkApiKeyStatus();
  setupStorageListener();
  setupNavigationObserver();
}

function updateVideoContext(videoId: string, videoTitle: string): void {
  if (state.videoId === videoId) {
    state.videoTitle = videoTitle;
    return;
  }

  state.videoId = videoId;
  state.videoTitle = videoTitle;
  resetAllTabs();
  renderActiveTab();
}

function resetAllTabs(): void {
  resetChatTab();
  resetQuizTab();
  resetFlashcardsTab();
  resetNotesTab();

  renderedTabs.clear();
  Object.values(tabPanels).forEach((panel) => {
    if (panel) panel.innerHTML = '';
  });
}

function renderShell(): void {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <button class="yla-fab ${state.isOpen ? 'yla-hidden' : ''}" id="yla-fab" title="Open Learning Assistant" aria-label="Open Learning Assistant">AI</button>
    <div class="yla-panel ${state.isCollapsed ? 'yla-collapsed' : ''}" id="yla-panel" style="${state.isOpen ? '' : 'display:none'}">
      <div class="yla-header" id="yla-header">
        <div class="yla-title">
          <span class="yla-title-icon">AI</span>
          Learning Assistant
        </div>
        <div class="yla-header-actions">
          <button class="yla-icon-btn" id="yla-collapse" title="Collapse">${state.isCollapsed ? '+' : '−'}</button>
          <button class="yla-icon-btn" id="yla-close" title="Close">×</button>
        </div>
      </div>
      <div class="yla-body" id="yla-body" style="${state.isCollapsed ? 'display:none' : ''}">
        <nav class="yla-tabs" id="yla-tabs">
          ${TABS.map((t) => `
            <button class="yla-tab ${state.activeTab === t.id ? 'yla-tab-active' : ''}" data-tab="${t.id}">${t.label}</button>
          `).join('')}
        </nav>
        <div class="yla-tab-content" id="yla-tab-content"></div>
        <div class="yla-status-bar" id="yla-status"></div>
      </div>
    </div>
  `;

  tabContentEl = rootEl.querySelector('#yla-tab-content');
  if (tabContentEl) {
    TABS.forEach((t) => {
      const panel = document.createElement('div');
      panel.id = `yla-tab-${t.id}`;
      panel.className = 'yla-tab-panel';
      panel.style.display = state.activeTab === t.id ? '' : 'none';
      tabContentEl?.appendChild(panel);
      tabPanels[t.id] = panel;
    });
  }

  bindShellEvents();
  renderActiveTab();
}

function bindShellEvents(): void {
  rootEl?.querySelector('#yla-fab')?.addEventListener('click', async () => {
    await refreshApiKeyStatus();
    openPanel();
  });
  rootEl?.querySelector('#yla-close')?.addEventListener('click', closePanel);
  rootEl?.querySelector('#yla-collapse')?.addEventListener('click', toggleCollapse);
  rootEl?.querySelector('#yla-open-settings')?.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  rootEl?.querySelector('#yla-tabs')?.addEventListener('click', async (event) => {
    const target = event.target as HTMLElement;
    const tab = target.closest('.yla-tab')?.getAttribute('data-tab') as TabId | null;
    if (!tab || tab === state.activeTab) return;
    state.activeTab = tab;
    rootEl?.querySelectorAll('.yla-tab').forEach((t) => {
      t.classList.toggle('yla-tab-active', (t as HTMLElement).dataset.tab === tab);
    });
    await refreshApiKeyStatus();
    renderActiveTab();
  });

  setupDrag();
}

function getTabContext() {
  return {
    videoId: state.videoId,
    videoTitle: state.videoTitle,
    hasApiKey: state.hasApiKey,
    onLoading: setLoading,
    seekToTimestamp: seekVideoToTimestamp,
  };
}

function renderActiveTab(): void {
  TABS.forEach((t) => {
    const panel = tabPanels[t.id];
    if (!panel) return;
    panel.style.display = t.id === state.activeTab ? '' : 'none';
  });

  const activePanel = tabPanels[state.activeTab];
  if (!activePanel) return;
  const ctx = {
    ...getTabContext(),
    container: activePanel,
  };

  if (renderedTabs.has(state.activeTab)) {
    return;
  }

  switch (state.activeTab) {
    case 'chat':
      renderChatTab(ctx);
      break;
    case 'quiz':
      renderQuizTab(ctx);
      break;
    case 'flashcards':
      renderFlashcardsTab(ctx);
      break;
    case 'notes':
      renderNotesTab(ctx);
      break;
  }

  renderedTabs.add(state.activeTab);
}

function openPanel(): void {
  state.isOpen = true;
  const panel = rootEl?.querySelector('#yla-panel') as HTMLElement;
  const fab = rootEl?.querySelector('#yla-fab');
  if (panel) panel.style.display = '';
  fab?.classList.add('yla-hidden');
}

function closePanel(): void {
  state.isOpen = false;
  const panel = rootEl?.querySelector('#yla-panel') as HTMLElement;
  const fab = rootEl?.querySelector('#yla-fab');
  if (panel) panel.style.display = 'none';
  fab?.classList.remove('yla-hidden');
}

function toggleCollapse(): void {
  state.isCollapsed = !state.isCollapsed;
  const body = rootEl?.querySelector('#yla-body') as HTMLElement;
  const panel = rootEl?.querySelector('#yla-panel');
  const collapseBtn = rootEl?.querySelector('#yla-collapse');
  if (body) body.style.display = state.isCollapsed ? 'none' : '';
  panel?.classList.toggle('yla-collapsed', state.isCollapsed);
  if (collapseBtn) collapseBtn.textContent = state.isCollapsed ? '+' : '−';
}

function setLoading(loading: boolean, statusText = ''): void {
  state.isLoading = loading;
  const statusBar = rootEl?.querySelector('#yla-status');
  if (statusBar) statusBar.textContent = statusText;

  rootEl?.querySelectorAll('.yla-action-btn, .yla-send-btn, .yla-input, .yla-notes-editor').forEach((el) => {
    (el as HTMLButtonElement).disabled = loading;
  });
}

async function checkApiKeyStatus(): Promise<void> {
  try {
    const status = await sendMessage({ type: 'GET_API_KEY_STATUS' });
    state.hasApiKey = status.hasKey;
    updateKeyBanner();
  } catch {
    const status = await getApiKeyStatus();
    state.hasApiKey = status.hasKey;
    updateKeyBanner();
  }
}

function updateKeyBanner(): void {
  if (!rootEl) return;
  let banner = rootEl.querySelector('.yla-no-key-banner');
  if (state.hasApiKey) {
    banner?.remove();
    return;
  }

  if (!banner) {
    const header = rootEl.querySelector('.yla-header');
    if (!header) return;
    const bannerHtml = document.createElement('div');
    bannerHtml.className = 'yla-no-key-banner';
    bannerHtml.innerHTML =
      'No API key set. <a id="yla-open-settings">Add your Gemini key in settings</a>';
    header.insertAdjacentElement('afterend', bannerHtml);
    bannerHtml.querySelector('#yla-open-settings')?.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
  }
}

function setupDrag(): void {
  const header = rootEl?.querySelector('#yla-header');
  const panel = rootEl?.querySelector('#yla-panel') as HTMLElement;
  if (!header || !panel) return;

  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let startRight = 0;
  let startBottom = 0;

  header.addEventListener('mousedown', (e) => {
    const ev = e as MouseEvent;
    if ((ev.target as HTMLElement).closest('.yla-icon-btn')) return;
    isDragging = true;
    startX = ev.clientX;
    startY = ev.clientY;
    const rect = panel.getBoundingClientRect();
    startRight = window.innerWidth - rect.right;
    startBottom = window.innerHeight - rect.bottom;
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const ev = e as MouseEvent;
    panel.style.right = `${Math.max(0, startRight - (ev.clientX - startX))}px`;
    panel.style.bottom = `${Math.max(0, startBottom - (ev.clientY - startY))}px`;
  });

  document.addEventListener('mouseup', () => {
    isDragging = false;
  });
}

function setupNavigationObserver(): void {
  let lastUrl = location.href;
  const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      const videoId = extractVideoId();
      if (videoId) updateVideoContext(videoId, getVideoTitle());
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

async function refreshApiKeyStatus(): Promise<void> {
  if (!rootEl) return;
  await checkApiKeyStatus();
}

function setupStorageListener(): void {
  if (storageListenerSetup) return;
  storageListenerSetup = true;
  chrome.storage.onChanged.addListener(async (changes) => {
    if ('gemini_api_key' in changes) {
      await refreshApiKeyStatus();
    }
  });
}

function extractVideoId(): string | null {
  return new URLSearchParams(window.location.search).get('v');
}

function getVideoTitle(): string {
  const titleEl =
    document.querySelector('h1.ytd-watch-metadata yt-formatted-string') ??
    document.querySelector('h1 yt-formatted-string') ??
    document.querySelector('h1');
  return titleEl?.textContent?.trim() ?? 'Untitled Video';
}

export { extractVideoId, getVideoTitle };
