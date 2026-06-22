import { sendMessage } from '../../lib/messaging';
import { applySrsRating, isDue, sortByReviewPriority } from '../../lib/srs';
import type { Flashcard, SrsRating } from '../../types';

async function hasApiKey(): Promise<boolean> {
  try {
    const status = await sendMessage({ type: 'GET_API_KEY_STATUS' });
    return status.hasKey;
  } catch {
    return false;
  }
}

export interface FlashcardsTabContext {
  videoId: string;
  videoTitle: string;
  hasApiKey: boolean;
  container: HTMLElement;
  onLoading: (loading: boolean, status?: string) => void;
}

interface ReviewState {
  cards: Flashcard[];
  currentIndex: number;
  flipped: boolean;
  mode: 'list' | 'review';
}

let state: ReviewState = {
  cards: [],
  currentIndex: 0,
  flipped: false,
  mode: 'list',
};

export function resetFlashcardsTab(): void {
  state = { cards: [], currentIndex: 0, flipped: false, mode: 'list' };
}

export async function renderFlashcardsTab(ctx: FlashcardsTabContext): Promise<void> {
  if (state.mode === 'review' && state.cards.length > 0) {
    renderReview(ctx);
    return;
  }
  await renderList(ctx);
}

async function renderList(ctx: FlashcardsTabContext): Promise<void> {
  ctx.onLoading(true, 'Loading flashcards…');
  try {
    const result = await sendMessage({ type: 'GET_FLASHCARDS', videoId: ctx.videoId });
    state.cards = result.flashcards ?? [];
    const due = state.cards.filter((c) => isDue(c));

    ctx.container.innerHTML = `
      <div class="yla-tab-panel-inner">
        <p class="yla-tab-desc">
          ${state.cards.length} card${state.cards.length !== 1 ? 's' : ''} saved
          ${due.length > 0 ? `· <strong>${due.length} due for review</strong>` : ''}
        </p>
        <div class="yla-actions yla-actions-stack">
          <button class="yla-action-btn yla-primary" id="yla-gen-cards">Generate Flashcards</button>
          ${due.length > 0 ? '<button class="yla-action-btn" id="yla-review-cards">Review Due Cards</button>' : ''}
        </div>
        ${state.cards.length > 0 ? renderCardList(state.cards) : ''}
      </div>
    `;

    ctx.container.querySelector('#yla-gen-cards')?.addEventListener('click', () => generateCards(ctx));
    ctx.container.querySelector('#yla-review-cards')?.addEventListener('click', () => startReview(ctx, due));
  } catch {
    ctx.container.innerHTML = `<div class="yla-message yla-error">Failed to load flashcards.</div>`;
  } finally {
    ctx.onLoading(false);
  }
}

function renderCardList(cards: Flashcard[]): string {
  const items = cards
    .slice(0, 5)
    .map((c) => `<li class="yla-card-preview">${escapeHtml(c.question)}</li>`)
    .join('');
  const more = cards.length > 5 ? `<li class="yla-card-preview yla-muted">+${cards.length - 5} more</li>` : '';
  return `<ul class="yla-card-list">${items}${more}</ul>`;
}

async function generateCards(ctx: FlashcardsTabContext): Promise<void> {
  if (!(await hasApiKey())) {
    ctx.container.innerHTML = `<div class="yla-message yla-error">Add your Gemini API key in settings first.</div>`;
    return;
  }

  ctx.onLoading(true, 'Generating flashcards…');
  try {
    const result = await sendMessage({
      type: 'GENERATE_FLASHCARDS',
      videoId: ctx.videoId,
      videoTitle: ctx.videoTitle,
    });
    if (result.success) {
      await renderList(ctx);
    } else {
      ctx.container.innerHTML = `<div class="yla-message yla-error">${result.error ?? 'Failed to generate.'}</div>`;
    }
  } catch {
    ctx.container.innerHTML = `<div class="yla-message yla-error">Failed to connect.</div>`;
  } finally {
    ctx.onLoading(false);
  }
}

function startReview(ctx: FlashcardsTabContext, due?: Flashcard[]): void {
  const cards = due ?? state.cards.filter((c) => isDue(c));
  if (cards.length === 0) return;
  state.cards = sortByReviewPriority(cards);
  state.currentIndex = 0;
  state.flipped = false;
  state.mode = 'review';
  renderReview(ctx);
}

function renderReview(ctx: FlashcardsTabContext): void {
  const card = state.cards[state.currentIndex];
  const progress = `${state.currentIndex + 1} / ${state.cards.length}`;

  ctx.container.innerHTML = `
    <div class="yla-tab-panel-inner">
      <div class="yla-quiz-progress">Card ${progress}</div>
      <div class="yla-flashcard ${state.flipped ? 'yla-flipped' : ''}" id="yla-flashcard">
        <div class="yla-flashcard-face yla-flashcard-front">
          <p>${escapeHtml(card.question)}</p>
          <span class="yla-flip-hint">Click to flip</span>
        </div>
        <div class="yla-flashcard-face yla-flashcard-back">
          <p>${escapeHtml(card.answer)}</p>
        </div>
      </div>
      ${state.flipped ? `
        <div class="yla-srs-buttons">
          <button class="yla-srs-btn yla-srs-again" data-rating="again">Again</button>
          <button class="yla-srs-btn yla-srs-hard" data-rating="hard">Hard</button>
          <button class="yla-srs-btn yla-srs-good" data-rating="good">Good</button>
          <button class="yla-srs-btn yla-srs-easy" data-rating="easy">Easy</button>
        </div>
      ` : ''}
      <button class="yla-action-btn yla-text-btn" id="yla-end-review">End review</button>
    </div>
  `;

  ctx.container.querySelector('#yla-flashcard')?.addEventListener('click', () => {
    state.flipped = true;
    renderReview(ctx);
  });

  ctx.container.querySelectorAll('.yla-srs-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const rating = (btn as HTMLElement).dataset.rating as SrsRating;
      await rateCard(ctx, card, rating);
    });
  });

  ctx.container.querySelector('#yla-end-review')?.addEventListener('click', () => {
    state.mode = 'list';
    renderList(ctx);
  });
}

async function rateCard(
  ctx: FlashcardsTabContext,
  card: Flashcard,
  rating: SrsRating
): Promise<void> {
  const updated = applySrsRating(card, rating);
  await sendMessage({ type: 'UPDATE_FLASHCARD', flashcard: updated });

  if (state.currentIndex < state.cards.length - 1) {
    state.currentIndex++;
    state.flipped = false;
    renderReview(ctx);
  } else {
    state.mode = 'list';
    ctx.container.innerHTML = `
      <div class="yla-tab-panel-inner yla-quiz-results">
        <h3 class="yla-results-title">Review Complete!</h3>
        <p class="yla-tab-desc">You reviewed ${state.cards.length} card${state.cards.length !== 1 ? 's' : ''}.</p>
        <button class="yla-action-btn yla-primary yla-full-width" id="yla-back-cards">Back to Cards</button>
      </div>
    `;
    ctx.container.querySelector('#yla-back-cards')?.addEventListener('click', () => renderList(ctx));
  }
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
