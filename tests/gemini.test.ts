import { describe, it, expect } from 'vitest';
import {
  normalizeQuizQuestions,
  normalizeFlashcards,
  gradeMcqAnswer,
  gradeShortAnswer,
  buildQuizPrompt,
  buildFlashcardsPrompt,
} from '../src/lib/gemini';

describe('normalizeQuizQuestions', () => {
  it('normalizes MCQ and short questions', () => {
    const result = normalizeQuizQuestions([
      { type: 'mcq', question: 'Q1?', options: ['A', 'B', 'C', 'D'], correctAnswer: '1' },
      { type: 'short', question: 'Q2?', correctAnswer: 'answer' },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].type).toBe('mcq');
    expect(result[0].id).toBe('q-0');
    expect(result[1].type).toBe('short');
  });

  it('defaults unknown type to mcq', () => {
    const result = normalizeQuizQuestions([
      { type: 'unknown', question: 'Q?', correctAnswer: '0' },
    ]);
    expect(result[0].type).toBe('mcq');
  });
});

describe('normalizeFlashcards', () => {
  it('filters empty cards', () => {
    const result = normalizeFlashcards([
      { question: 'Q1', answer: 'A1' },
      { question: '', answer: 'A2' },
      { question: 'Q3', answer: '  ' },
    ]);
    expect(result).toHaveLength(1);
  });
});

describe('gradeMcqAnswer', () => {
  it('grades correct index', () => {
    expect(gradeMcqAnswer(2, '2')).toBe(true);
    expect(gradeMcqAnswer(2, '1')).toBe(false);
  });
});

describe('gradeShortAnswer', () => {
  it('accepts exact match ignoring case', () => {
    expect(gradeShortAnswer('Photosynthesis', 'photosynthesis')).toBe(true);
  });

  it('accepts partial keyword match', () => {
    expect(gradeShortAnswer('mitochondria powerhouse', 'mitochondria is the powerhouse of the cell')).toBe(true);
  });

  it('rejects unrelated answers', () => {
    expect(gradeShortAnswer('banana', 'mitochondria')).toBe(false);
  });
});

describe('prompt builders', () => {
  it('buildQuizPrompt includes transcript', () => {
    const { user } = buildQuizPrompt('transcript text', 'My Video');
    expect(user).toContain('My Video');
    expect(user).toContain('transcript text');
  });

  it('buildFlashcardsPrompt requests JSON shape', () => {
    const { system } = buildFlashcardsPrompt('text', 'Video');
    expect(system).toContain('flashcards');
    expect(system).toContain('8 flashcards');
  });
});
