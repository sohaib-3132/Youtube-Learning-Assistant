import type { ExtensionMessage } from '../types';
import { getTranscript } from '../lib/transcript';
import {
  callGemini,
  validateApiKey,
  buildSummarizePrompt,
  buildAskPrompt,
  buildQuizPrompt,
  buildFlashcardsPrompt,
  buildNotesPrompt,
  normalizeQuizQuestions,
  normalizeFlashcards,
} from '../lib/gemini';
import { parseJsonFromAi } from '../lib/json-parse';
import { createFlashcard } from '../lib/srs';
import {
  getApiKey,
  setApiKey,
  clearApiKey,
  getMaskedApiKey,
  getSettings,
  getNote,
  saveNote,
  getFlashcardsForVideo,
  addFlashcards,
  updateFlashcard,
  saveQuizResult,
} from '../lib/storage';
import { sanitizeError } from '../lib/security';
import { rateLimited } from '../lib/rate-limit';
import { sliceTranscriptByTime, formatMs } from '../lib/time-range';

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  const tabId = sender.tab?.id;
  handleMessage(message, tabId)
    .then(sendResponse)
    .catch((error) => {
      sendResponse({ success: false, error: sanitizeError(error) });
    });
  return true;
});

async function handleMessage(message: ExtensionMessage, tabId?: number) {
  switch (message.type) {
    case 'GET_TRANSCRIPT':
      return handleGetTranscript(message.videoId, tabId);

    case 'SUMMARIZE':
      return handleSummarize(message.videoId, message.videoTitle, tabId);

    case 'ASK':
      return handleAsk(
        message.videoId,
        message.videoTitle,
        message.question,
        message.timeRange,
        tabId
      );

    case 'GENERATE_QUIZ':
      return handleGenerateQuiz(message.videoId, message.videoTitle, tabId);

    case 'GENERATE_FLASHCARDS':
      return handleGenerateFlashcards(message.videoId, message.videoTitle, tabId);

    case 'GENERATE_NOTES':
      return handleGenerateNotes(message.videoId, message.videoTitle, tabId);

    case 'GET_NOTE':
      return handleGetNote(message.videoId);

    case 'SAVE_NOTE':
      return handleSaveNote(message.videoId, message.title, message.content);

    case 'GET_FLASHCARDS':
      return handleGetFlashcards(message.videoId);

    case 'UPDATE_FLASHCARD':
      return handleUpdateFlashcard(message.flashcard);

    case 'SAVE_QUIZ_RESULT':
      return handleSaveQuizResult(message.result);

    case 'VALIDATE_API_KEY':
      return handleValidateKey(message.apiKey);

    case 'GET_API_KEY_STATUS':
      return handleGetKeyStatus();

    case 'CLEAR_API_KEY':
      await clearApiKey();
      return { success: true };

    default:
      return { success: false, error: 'Unknown message type' };
  }
}

async function requireApiKey(): Promise<string | { success: false; error: string }> {
  const apiKey = await getApiKey();
  if (!apiKey) {
    return {
      success: false,
      error: 'No API key configured. Open extension settings to add your Gemini API key.',
    };
  }
  return apiKey;
}

async function handleGetTranscript(videoId: string, tabId?: number) {
  try {
    const transcript = await getTranscript(videoId, tabId);
    return { success: true, transcript };
  } catch (error) {
    return { success: false, error: sanitizeError(error) };
  }
}

async function handleSummarize(videoId: string, videoTitle: string, tabId?: number) {
  const keyResult = await requireApiKey();
  if (typeof keyResult !== 'string') return keyResult;

  return rateLimited(async () => {
    try {
      const transcript = await getTranscript(videoId, tabId);
      const settings = await getSettings();
      const { system, user } = buildSummarizePrompt(
        transcript.fullText,
        videoTitle,
        settings
      );
      const text = await callGemini({
        apiKey: keyResult,
        systemPrompt: system,
        userPrompt: user,
        settings,
      });
      return { success: true, text };
    } catch (error) {
      return { success: false, error: sanitizeError(error) };
    }
  });
}

async function handleAsk(
  videoId: string,
  videoTitle: string,
  question: string,
  timeRange?: { startMs: number; endMs: number },
  tabId?: number
) {
  const keyResult = await requireApiKey();
  if (typeof keyResult !== 'string') return keyResult;

  return rateLimited(async () => {
    try {
      const transcript = await getTranscript(videoId, tabId);
      const settings = await getSettings();

      let transcriptText = transcript.fullText;
      let timeSlice: string | undefined;

      if (timeRange) {
        transcriptText = sliceTranscriptByTime(transcript.segments, timeRange);
        timeSlice = `${formatMs(timeRange.startMs)} – ${formatMs(timeRange.endMs)}`;
        if (!transcriptText.trim()) {
          return {
            success: false,
            error: 'No transcript content found for the specified time range.',
          };
        }
      }

      const { system, user } = buildAskPrompt(
        transcriptText,
        videoTitle,
        question,
        timeSlice,
        settings
      );
      const text = await callGemini({
        apiKey: keyResult,
        systemPrompt: system,
        userPrompt: user,
        settings,
      });
      return { success: true, text };
    } catch (error) {
      return { success: false, error: sanitizeError(error) };
    }
  });
}

async function handleGenerateQuiz(videoId: string, videoTitle: string, tabId?: number) {
  const keyResult = await requireApiKey();
  if (typeof keyResult !== 'string') return keyResult;

  return rateLimited(async () => {
    try {
      const transcript = await getTranscript(videoId, tabId);
      const settings = await getSettings();
      const { system, user } = buildQuizPrompt(
        transcript.fullText,
        videoTitle,
        settings
      );
      const raw = await callGemini({
        apiKey: keyResult,
        systemPrompt: system,
        userPrompt: user,
        settings,
        jsonMode: true,
      });
      const parsed = parseJsonFromAi<{ questions: Parameters<typeof normalizeQuizQuestions>[0] }>(raw);
      const questions = normalizeQuizQuestions(parsed.questions ?? []);

      if (questions.length === 0) {
        return { success: false, error: 'No quiz questions were generated.' };
      }

      return {
        success: true,
        quiz: {
          videoId,
          videoTitle,
          questions,
          createdAt: Date.now(),
        },
      };
    } catch (error) {
      return { success: false, error: sanitizeError(error) };
    }
  });
}

async function handleGenerateFlashcards(videoId: string, videoTitle: string, tabId?: number) {
  const keyResult = await requireApiKey();
  if (typeof keyResult !== 'string') return keyResult;

  return rateLimited(async () => {
    try {
      const transcript = await getTranscript(videoId, tabId);
      const settings = await getSettings();
      const { system, user } = buildFlashcardsPrompt(
        transcript.fullText,
        videoTitle,
        settings
      );
      const raw = await callGemini({
        apiKey: keyResult,
        systemPrompt: system,
        userPrompt: user,
        settings,
        jsonMode: true,
      });
      const parsed = parseJsonFromAi<{ flashcards: Parameters<typeof normalizeFlashcards>[0] }>(raw);
      const normalized = normalizeFlashcards(parsed.flashcards ?? []);

      if (normalized.length === 0) {
        return { success: false, error: 'No flashcards were generated.' };
      }

      const cards = normalized.map((c) => createFlashcard(videoId, c.question, c.answer));
      await addFlashcards(cards);
      return { success: true, flashcards: cards };
    } catch (error) {
      return { success: false, error: sanitizeError(error) };
    }
  });
}

async function handleGenerateNotes(videoId: string, videoTitle: string, tabId?: number) {
  const keyResult = await requireApiKey();
  if (typeof keyResult !== 'string') return keyResult;

  return rateLimited(async () => {
    try {
      const transcript = await getTranscript(videoId, tabId);
      const settings = await getSettings();
      const { system, user } = buildNotesPrompt(
        transcript.fullText,
        videoTitle,
        settings
      );
      const text = await callGemini({
        apiKey: keyResult,
        systemPrompt: system,
        userPrompt: user,
        settings,
      });

      const note = {
        videoId,
        title: videoTitle,
        content: text,
        updatedAt: Date.now(),
      };
      await saveNote(note);
      return { success: true, text };
    } catch (error) {
      return { success: false, error: sanitizeError(error) };
    }
  });
}

async function handleGetNote(videoId: string) {
  try {
    const note = await getNote(videoId);
    return { success: true, note };
  } catch (error) {
    return { success: false, error: sanitizeError(error) };
  }
}

async function handleSaveNote(videoId: string, title: string, content: string) {
  try {
    await saveNote({ videoId, title, content, updatedAt: Date.now() });
    return { success: true };
  } catch (error) {
    return { success: false, error: sanitizeError(error) };
  }
}

async function handleGetFlashcards(videoId: string) {
  try {
    const flashcards = await getFlashcardsForVideo(videoId);
    return { success: true, flashcards };
  } catch (error) {
    return { success: false, error: sanitizeError(error) };
  }
}

async function handleUpdateFlashcard(flashcard: Parameters<typeof updateFlashcard>[0]) {
  try {
    await updateFlashcard(flashcard);
    return { success: true };
  } catch (error) {
    return { success: false, error: sanitizeError(error) };
  }
}

async function handleSaveQuizResult(result: Parameters<typeof saveQuizResult>[0]) {
  try {
    await saveQuizResult(result);
    return { success: true };
  } catch (error) {
    return { success: false, error: sanitizeError(error) };
  }
}

async function handleValidateKey(apiKey: string) {
  const result = await validateApiKey(apiKey);
  if (result.valid) {
    await setApiKey(apiKey);
  }
  return result;
}

async function handleGetKeyStatus() {
  const hasKey = (await getApiKey()) !== null;
  const maskedKey = await getMaskedApiKey();
  return { hasKey, maskedKey: maskedKey ?? undefined };
}
