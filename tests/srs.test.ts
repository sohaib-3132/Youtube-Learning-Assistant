import { describe, it, expect } from 'vitest';
import { createFlashcard, applySrsRating, isDue, sortByReviewPriority } from '../src/lib/srs';
import type { Flashcard } from '../src/types';

describe('SRS', () => {
  const base = createFlashcard('vid1', 'Q?', 'A.');

  it('creates flashcard with defaults', () => {
    expect(base.interval).toBe(0);
    expect(base.ease).toBe(2.5);
    expect(base.nextReview).toBeLessThanOrEqual(Date.now());
  });

  it('again resets interval and schedules soon', () => {
    const rated = applySrsRating({ ...base, interval: 5, ease: 2.5 }, 'again');
    expect(rated.interval).toBe(0);
    expect(rated.nextReview).toBeLessThanOrEqual(Date.now() + 60_000);
  });

  it('good increases interval', () => {
    const rated = applySrsRating(base, 'good');
    expect(rated.interval).toBeGreaterThanOrEqual(1);
    expect(rated.nextReview).toBeGreaterThan(Date.now());
  });

  it('easy increases interval more than good', () => {
    const good = applySrsRating(base, 'good');
    const easy = applySrsRating(base, 'easy');
    expect(easy.interval).toBeGreaterThanOrEqual(good.interval);
  });

  it('isDue returns true for past reviews', () => {
    const card: Flashcard = { ...base, nextReview: Date.now() - 1000 };
    expect(isDue(card)).toBe(true);
  });

  it('isDue returns false for future reviews', () => {
    const card: Flashcard = { ...base, nextReview: Date.now() + 86_400_000 };
    expect(isDue(card)).toBe(false);
  });

  it('sortByReviewPriority orders by nextReview ascending', () => {
    const a: Flashcard = { ...base, id: 'a', nextReview: 100 };
    const b: Flashcard = { ...base, id: 'b', nextReview: 50 };
    const sorted = sortByReviewPriority([a, b]);
    expect(sorted[0].id).toBe('b');
  });
});
