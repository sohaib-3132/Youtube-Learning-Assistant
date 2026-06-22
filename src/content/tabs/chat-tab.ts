import { sendMessage } from '../../lib/messaging';
import { renderMarkdown, linkifyTimestamps, parseTimestampToSeconds } from '../../lib/sanitize';
import { parseTimeRange } from '../../lib/time-range';

async function hasApiKey(): Promise<boolean> {
  try {
    const status = await sendMessage({ type: 'GET_API_KEY_STATUS' });
    return status.hasKey;
  } catch {
    return false;
  }
}

export interface ChatTabContext {
  videoId: string;
  videoTitle: string;
  hasApiKey: boolean;
  container: HTMLElement;
  onLoading: (loading: boolean, status?: string) => void;
  seekToTimestamp: (ts: string) => void;
}

let messagesEl: HTMLElement | null = null;
let inputEl: HTMLTextAreaElement | null = null;
let sendBtn: HTMLButtonElement | null = null;

export function renderChatTab(ctx: ChatTabContext): void {
  ctx.container.innerHTML = `
    <div class="yla-actions">
      <button class="yla-action-btn yla-primary" id="yla-summarize">Summarize</button>
    </div>
    <div class="yla-messages" id="yla-messages">
      <div class="yla-message yla-system">Ask anything about this video, or try "explain minute 5–10"</div>
    </div>
    <div class="yla-input-area">
      <textarea class="yla-input" id="yla-input" placeholder="Ask about this video…" rows="1"></textarea>
      <button class="yla-send-btn" id="yla-send">Send</button>
    </div>
  `;

  messagesEl = ctx.container.querySelector('#yla-messages');
  inputEl = ctx.container.querySelector('#yla-input');
  sendBtn = ctx.container.querySelector('#yla-send');

  ctx.container.querySelector('#yla-summarize')?.addEventListener('click', () => handleSummarize(ctx));
  sendBtn?.addEventListener('click', () => handleAsk(ctx));
  inputEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAsk(ctx);
    }
  });
  inputEl?.addEventListener('input', autoResizeInput);
  messagesEl?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target.classList.contains('yla-timestamp')) {
      ctx.seekToTimestamp(target.dataset.timestamp ?? '');
    }
  });
}

export function resetChatTab(): void {
  if (messagesEl) {
    messagesEl.innerHTML =
      '<div class="yla-message yla-system">Ask anything about this video, or try "explain minute 5–10"</div>';
  }
}

function autoResizeInput(): void {
  if (!inputEl) return;
  inputEl.style.height = 'auto';
  inputEl.style.height = Math.min(inputEl.scrollHeight, 80) + 'px';
}

function addMessage(
  text: string,
  role: 'user' | 'assistant' | 'error' | 'system',
  seekFn: (ts: string) => void
): void {
  if (!messagesEl) return;
  const el = document.createElement('div');
  el.className = `yla-message yla-${role}`;

  if (role === 'assistant') {
    el.innerHTML = linkifyTimestamps(renderMarkdown(text));
    el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.classList.contains('yla-timestamp')) {
        seekFn(target.dataset.timestamp ?? '');
      }
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'yla-copy-btn';
    copyBtn.title = 'Copy assistant response';
    copyBtn.textContent = '📋 Copy';
    copyBtn.addEventListener('click', async (event) => {
      event.stopPropagation();
      await copyText(text, copyBtn);
    });
    el.appendChild(copyBtn);
  } else {
    el.textContent = text;
  }

  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function copyText(text: string, button: HTMLButtonElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    const oldLabel = button.textContent;
    button.textContent = 'Copied';
    button.disabled = true;
    window.setTimeout(() => {
      button.textContent = oldLabel;
      button.disabled = false;
    }, 1200);
  } catch {
    button.textContent = 'Failed';
    window.setTimeout(() => {
      button.textContent = 'Copy';
    }, 1200);
  }
}

async function handleSummarize(ctx: ChatTabContext): Promise<void> {
  if (!(await hasApiKey())) {
    addMessage('Please add your Gemini API key in extension settings first.', 'error', ctx.seekToTimestamp);
    return;
  }

  ctx.onLoading(true, 'Fetching transcript and summarizing…');
  addMessage('Summarize this video', 'user', ctx.seekToTimestamp);

  try {
    const result = await sendMessage({
      type: 'SUMMARIZE',
      videoId: ctx.videoId,
      videoTitle: ctx.videoTitle,
    });
    if (result.success && result.text) {
      addMessage(result.text, 'assistant', ctx.seekToTimestamp);
    } else {
      addMessage(result.error ?? 'Summarization failed.', 'error', ctx.seekToTimestamp);
    }
  } catch {
    addMessage('Failed to connect to extension. Try reloading the page.', 'error', ctx.seekToTimestamp);
  } finally {
    ctx.onLoading(false);
  }
}

async function handleAsk(ctx: ChatTabContext): Promise<void> {
  if (!inputEl || !ctx.videoId) return;
  const question = inputEl.value.trim();
  if (!question) return;

  if (!(await hasApiKey())) {
    addMessage('Please add your Gemini API key in extension settings first.', 'error', ctx.seekToTimestamp);
    return;
  }

  const timeRange = parseTimeRange(question);
  inputEl.value = '';
  autoResizeInput();
  ctx.onLoading(true, timeRange ? 'Analyzing selected time range…' : 'Thinking…');
  addMessage(question, 'user', ctx.seekToTimestamp);

  try {
    const result = await sendMessage({
      type: 'ASK',
      videoId: ctx.videoId,
      videoTitle: ctx.videoTitle,
      question,
      timeRange: timeRange ?? undefined,
    });
    if (result.success && result.text) {
      addMessage(result.text, 'assistant', ctx.seekToTimestamp);
    } else {
      addMessage(result.error ?? 'Failed to get an answer.', 'error', ctx.seekToTimestamp);
    }
  } catch {
    addMessage('Failed to connect to extension. Try reloading the page.', 'error', ctx.seekToTimestamp);
  } finally {
    ctx.onLoading(false);
  }
}

export function seekVideoToTimestamp(timestamp: string): void {
  const seconds = parseTimestampToSeconds(timestamp);
  const video = document.querySelector('video');
  if (video) {
    video.currentTime = seconds;
    video.play().catch(() => {});
  }
}
