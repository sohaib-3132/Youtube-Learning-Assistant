import type { Flashcard, SrsRating } from '../types';

const MIN_EASE = 1.3;
const DEFAULT_EASE = 2.5;
const MS_PER_DAY = 86_400_000;

export function createFlashcard(
  videoId: string,
  question: string,
  answer: string,
  id?: string
): Flashcard {
  return {
    id: id ?? crypto.randomUUID(),
    videoId,
    question,
    answer,
    nextReview: Date.now(),
    interval: 0,
    ease: DEFAULT_EASE,
  };
}

/** SM-2 inspired scheduling */
export function applySrsRating(card: Flashcard, rating: SrsRating): Flashcard {
  const updated = { ...card };

  switch (rating) {
    case 'again':
      updated.interval = 0;
      updated.ease = Math.max(MIN_EASE, updated.ease - 0.2);
      updated.nextReview = Date.now() + 60_000; // 1 minute
      break;
    case 'hard':
      updated.interval = Math.max(1, Math.round(updated.interval * 1.2));
      updated.ease = Math.max(MIN_EASE, updated.ease - 0.15);
      updated.nextReview = Date.now() + updated.interval * MS_PER_DAY;
      break;
    case 'good':
      updated.interval =
        updated.interval === 0 ? 1 : Math.round(updated.interval * updated.ease);
      updated.nextReview = Date.now() + updated.interval * MS_PER_DAY;
      break;
    case 'easy':
      updated.interval =
        updated.interval === 0 ? 2 : Math.round(updated.interval * updated.ease * 1.3);
      updated.ease = updated.ease + 0.15;
      updated.nextReview = Date.now() + updated.interval * MS_PER_DAY;
      break;
  }

  return updated;
}

export function isDue(card: Flashcard, now = Date.now()): boolean {
  return card.nextReview <= now;
}

export function sortByReviewPriority(cards: Flashcard[]): Flashcard[] {
  return [...cards].sort((a, b) => a.nextReview - b.nextReview);
}
