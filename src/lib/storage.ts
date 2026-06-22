import type { StoredNote, Flashcard, QuizResult } from '../types';

const API_KEY_STORAGE_KEY = 'gemini_api_key';
const SETTINGS_STORAGE_KEY = 'settings';
const NOTES_STORAGE_KEY = 'notes';
const FLASHCARDS_STORAGE_KEY = 'flashcards';
const QUIZ_RESULTS_STORAGE_KEY = 'quiz_results';

export interface Settings {
  explainDepth: 'simple' | 'expert';
  preferredLanguage: string;
}

const DEFAULT_SETTINGS: Settings = {
  explainDepth: 'simple',
  preferredLanguage: 'en',
};

export async function getApiKey(): Promise<string | null> {
  const result = await chrome.storage.local.get(API_KEY_STORAGE_KEY);
  const key = result[API_KEY_STORAGE_KEY];
  return typeof key === 'string' && key.length > 0 ? key : null;
}

export async function setApiKey(apiKey: string): Promise<void> {
  await chrome.storage.local.set({ [API_KEY_STORAGE_KEY]: apiKey });
}

export async function clearApiKey(): Promise<void> {
  await chrome.storage.local.remove(API_KEY_STORAGE_KEY);
}

export async function getMaskedApiKey(): Promise<string | null> {
  const key = await getApiKey();
  if (!key) return null;
  if (key.length <= 4) return '••••';
  return '•'.repeat(Math.min(key.length - 4, 12)) + key.slice(-4);
}

export async function hasApiKey(): Promise<boolean> {
  const key = await getApiKey();
  return key !== null;
}

export async function getApiKeyStatus(): Promise<{ hasKey: boolean; maskedKey?: string }> {
  const key = await getApiKey();
  const maskedKey = await getMaskedApiKey();
  return { hasKey: key !== null, maskedKey: maskedKey ?? undefined };
}

export async function getSettings(): Promise<Settings> {
  const result = await chrome.storage.local.get(SETTINGS_STORAGE_KEY);
  return { ...DEFAULT_SETTINGS, ...result[SETTINGS_STORAGE_KEY] };
}

export async function saveSettings(settings: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  await chrome.storage.local.set({
    [SETTINGS_STORAGE_KEY]: { ...current, ...settings },
  });
}

export function maskApiKeyForDisplay(key: string): string {
  if (key.length <= 4) return '••••';
  return '•'.repeat(Math.min(key.length - 4, 12)) + key.slice(-4);
}

// --- Notes ---

export async function getNote(videoId: string): Promise<StoredNote | null> {
  const result = await chrome.storage.local.get(NOTES_STORAGE_KEY);
  const notes = (result[NOTES_STORAGE_KEY] ?? {}) as Record<string, StoredNote>;
  return notes[videoId] ?? null;
}

export async function saveNote(note: StoredNote): Promise<void> {
  const result = await chrome.storage.local.get(NOTES_STORAGE_KEY);
  const notes = (result[NOTES_STORAGE_KEY] ?? {}) as Record<string, StoredNote>;
  notes[note.videoId] = note;
  await chrome.storage.local.set({ [NOTES_STORAGE_KEY]: notes });
}

// --- Flashcards ---

export async function getFlashcardsForVideo(videoId: string): Promise<Flashcard[]> {
  const result = await chrome.storage.local.get(FLASHCARDS_STORAGE_KEY);
  const all = (result[FLASHCARDS_STORAGE_KEY] ?? []) as Flashcard[];
  return all.filter((c) => c.videoId === videoId);
}

export async function getAllFlashcards(): Promise<Flashcard[]> {
  const result = await chrome.storage.local.get(FLASHCARDS_STORAGE_KEY);
  return (result[FLASHCARDS_STORAGE_KEY] ?? []) as Flashcard[];
}

export async function addFlashcards(cards: Flashcard[]): Promise<void> {
  const existing = await getAllFlashcards();
  await chrome.storage.local.set({
    [FLASHCARDS_STORAGE_KEY]: [...existing, ...cards],
  });
}

export async function updateFlashcard(card: Flashcard): Promise<void> {
  const all = await getAllFlashcards();
  const index = all.findIndex((c) => c.id === card.id);
  if (index >= 0) {
    all[index] = card;
  } else {
    all.push(card);
  }
  await chrome.storage.local.set({ [FLASHCARDS_STORAGE_KEY]: all });
}

// --- Quiz results ---

export async function saveQuizResult(result: QuizResult): Promise<void> {
  const stored = await chrome.storage.local.get(QUIZ_RESULTS_STORAGE_KEY);
  const results = (stored[QUIZ_RESULTS_STORAGE_KEY] ?? []) as QuizResult[];
  results.push(result);
  await chrome.storage.local.set({ [QUIZ_RESULTS_STORAGE_KEY]: results });
}

export async function getQuizResultsForVideo(videoId: string): Promise<QuizResult[]> {
  const stored = await chrome.storage.local.get(QUIZ_RESULTS_STORAGE_KEY);
  const results = (stored[QUIZ_RESULTS_STORAGE_KEY] ?? []) as QuizResult[];
  return results.filter((r) => r.videoId === videoId);
}
