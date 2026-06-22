import { sendMessage } from '../../lib/messaging';

async function hasApiKey(): Promise<boolean> {
  try {
    const status = await sendMessage({ type: 'GET_API_KEY_STATUS' });
    return status.hasKey;
  } catch {
    return false;
  }
}

export interface NotesTabContext {
  videoId: string;
  videoTitle: string;
  hasApiKey: boolean;
  container: HTMLElement;
  onLoading: (loading: boolean, status?: string) => void;
  seekToTimestamp: (ts: string) => void;
}

let saveTimeout: ReturnType<typeof setTimeout> | null = null;
let currentContent = '';

export function resetNotesTab(): void {
  currentContent = '';
  if (saveTimeout) clearTimeout(saveTimeout);
}

export async function renderNotesTab(ctx: NotesTabContext): Promise<void> {
  ctx.onLoading(true, 'Loading notes…');

  let content = '';
  try {
    const result = await sendMessage({ type: 'GET_NOTE', videoId: ctx.videoId });
    content = result.note?.content ?? '';
    currentContent = content;
  } catch {
    content = '';
  } finally {
    ctx.onLoading(false);
  }

  ctx.container.innerHTML = `
    <div class="yla-tab-panel-inner yla-notes-panel">
      <div class="yla-actions yla-actions-stack yla-notes-actions">
        <button class="yla-action-btn yla-primary" id="yla-gen-notes">Generate Notes from Video</button>
        <button class="yla-copy-btn-secondary" id="yla-copy-notes" type="button">📋 Copy Notes</button>
      </div>
      <textarea class="yla-notes-editor" id="yla-notes-editor" placeholder="Your notes for this video…">${escapeHtml(content)}</textarea>
      <div class="yla-notes-footer">
        <span id="yla-save-status" class="yla-save-status"></span>
      </div>
    </div>
  `;

  const editor = ctx.container.querySelector('#yla-notes-editor') as HTMLTextAreaElement;
  const saveStatus = ctx.container.querySelector('#yla-save-status');
  const copyNotesBtn = ctx.container.querySelector('#yla-copy-notes') as HTMLButtonElement;

  editor?.addEventListener('input', () => {
    currentContent = editor.value;
    if (saveStatus) saveStatus.textContent = 'Unsaved…';
    scheduleSave(ctx, editor.value, saveStatus);
  });

  copyNotesBtn?.addEventListener('click', async () => {
    if (!editor) return;
    await copyText(editor.value, copyNotesBtn);
  });

  ctx.container.querySelector('#yla-gen-notes')?.addEventListener('click', () => generateNotes(ctx, editor, saveStatus));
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
      button.textContent = 'Copy Notes';
    }, 1200);
  }
}

async function generateNotes(
  ctx: NotesTabContext,
  editor: HTMLTextAreaElement | null,
  saveStatus: Element | null
): Promise<void> {
  if (!(await hasApiKey())) {
    if (saveStatus) saveStatus.textContent = 'Add API key in settings first.';
    return;
  }

  ctx.onLoading(true, 'Generating notes…');
  try {
    const result = await sendMessage({
      type: 'GENERATE_NOTES',
      videoId: ctx.videoId,
      videoTitle: ctx.videoTitle,
    });
    if (result.success && result.text) {
      if (editor) editor.value = result.text;
      currentContent = result.text;
      if (saveStatus) saveStatus.textContent = 'Saved';
    } else if (saveStatus) {
      saveStatus.textContent = result.error ?? 'Generation failed.';
    }
  } catch {
    if (saveStatus) saveStatus.textContent = 'Failed to connect.';
  } finally {
    ctx.onLoading(false);
  }
}

function scheduleSave(
  ctx: NotesTabContext,
  content: string,
  saveStatus: Element | null
): void {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      await sendMessage({
        type: 'SAVE_NOTE',
        videoId: ctx.videoId,
        title: ctx.videoTitle,
        content,
      });
      if (saveStatus) saveStatus.textContent = 'Saved';
    } catch {
      if (saveStatus) saveStatus.textContent = 'Save failed';
    }
  }, 800);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
