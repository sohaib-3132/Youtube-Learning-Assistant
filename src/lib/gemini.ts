import { allowedFetch, sanitizeError } from './security';
import type { Settings } from './storage';
import type { RawQuizQuestion, RawFlashcard, QuizQuestion, QuizQuestionType } from '../types';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-2.5-flash';

export interface GeminiRequest {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  settings?: Settings;
  jsonMode?: boolean;
}

export async function callGemini(req: GeminiRequest): Promise<string> {
  const url = `${GEMINI_BASE}/${DEFAULT_MODEL}:generateContent`;

  const generationConfig: Record<string, unknown> = {
    temperature: req.jsonMode ? 0.3 : 0.4,
    maxOutputTokens: 8192,
  };
  if (req.jsonMode) {
    generationConfig.responseMimeType = 'application/json';
  }

  const response = await allowedFetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': req.apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${req.systemPrompt}\n\n${req.userPrompt}` }],
        },
      ],
      generationConfig,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    if (response.status === 400 && body.includes('API_KEY')) {
      throw new Error('Invalid API key. Please check your Gemini API key in settings.');
    }
    if (response.status === 429) {
      throw new Error('API quota exceeded. Please try again later.');
    }
    if (response.status === 403) {
      throw new Error('API access denied. Ensure the Gemini API is enabled for your key.');
    }
    throw new Error(`Gemini API error (${response.status})`);
  }

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string };
  };

  if (data.error?.message) {
    throw new Error(data.error.message);
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('No response generated. The video may be too long or the request was blocked.');
  }

  return text;
}

export async function validateApiKey(apiKey: string): Promise<{ valid: boolean; error?: string }> {
  try {
    if (!apiKey || apiKey.length < 20) {
      return { valid: false, error: 'API key appears too short. Gemini keys are typically 39 characters.' };
    }

    await callGemini({
      apiKey,
      systemPrompt: 'You are a test endpoint.',
      userPrompt: 'Reply with exactly the word OK and nothing else.',
    });

    return { valid: true };
  } catch (error) {
    return { valid: false, error: sanitizeError(error) };
  }
}

function depthInstruction(settings?: Settings): string {
  return settings?.explainDepth === 'expert'
    ? 'Use precise, expert-level language.'
    : 'Use clear, accessible language suitable for learners.';
}

export function buildSummarizePrompt(
  transcript: string,
  videoTitle: string,
  settings?: Settings
): { system: string; user: string } {
  const depth =
    settings?.explainDepth === 'expert'
      ? 'Provide a detailed, expert-level analysis with technical terminology where appropriate.'
      : 'Explain clearly and accessibly, as if teaching someone new to the topic.';

  return {
    system: `You are a YouTube learning assistant. ${depth}
Summarize the video transcript below. Structure your response with:
- A brief overview (2-3 sentences)
- Key points (bullet list)
- Main takeaways
Include timestamp references like [MM:SS] when citing specific moments.
Do not invent information not present in the transcript.`,
    user: `Video title: "${videoTitle}"\n\nTranscript:\n${transcript}`,
  };
}

export function buildAskPrompt(
  transcript: string,
  videoTitle: string,
  question: string,
  timeSlice?: string,
  settings?: Settings
): { system: string; user: string } {
  const depth =
    settings?.explainDepth === 'expert'
      ? 'Answer at an expert level with precise terminology.'
      : 'Explain simply and clearly, avoiding unnecessary jargon.';

  const scope = timeSlice
    ? `Answer ONLY based on this excerpt from the video (timestamps ${timeSlice}):\n${transcript}`
    : `Answer based on the full transcript below:\n${transcript}`;

  return {
    system: `You are a YouTube learning assistant. ${depth}
Answer the user's question about the video. Include relevant timestamp references like [MM:SS].
If the answer isn't in the transcript, say so honestly. Do not make up information.`,
    user: `Video title: "${videoTitle}"\n\n${scope}\n\nQuestion: ${question}`,
  };
}

export function buildQuizPrompt(
  transcript: string,
  videoTitle: string,
  settings?: Settings
): { system: string; user: string } {
  return {
    system: `You are a YouTube learning assistant. ${depthInstruction(settings)}
Generate a quiz from the video transcript. Return JSON with this exact shape:
{
  "questions": [
    {
      "type": "mcq",
      "question": "Question text?",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "0",
      "explanation": "Why this is correct"
    },
    {
      "type": "short",
      "question": "Question text?",
      "correctAnswer": "Expected answer",
      "explanation": "Grading guidance"
    }
  ]
}
Rules:
- Generate exactly 5 questions: 3 MCQ and 2 short-answer
- For MCQ, correctAnswer is the 0-based index as a string ("0", "1", "2", or "3")
- Base all questions ONLY on the transcript content
- Do not invent facts`,
    user: `Video title: "${videoTitle}"\n\nTranscript:\n${transcript}`,
  };
}

export function buildFlashcardsPrompt(
  transcript: string,
  videoTitle: string,
  settings?: Settings
): { system: string; user: string } {
  return {
    system: `You are a YouTube learning assistant. ${depthInstruction(settings)}
Generate flashcards from the video transcript. Return JSON:
{
  "flashcards": [
    { "question": "Front of card", "answer": "Back of card" }
  ]
}
Rules:
- Generate exactly 8 flashcards
- Each card tests one key concept from the video
- Questions should be concise; answers should be 1-3 sentences
- Base content ONLY on the transcript`,
    user: `Video title: "${videoTitle}"\n\nTranscript:\n${transcript}`,
  };
}

export function buildNotesPrompt(
  transcript: string,
  videoTitle: string,
  settings?: Settings
): { system: string; user: string } {
  return {
    system: `You are a YouTube learning assistant. ${depthInstruction(settings)}
Create structured study notes from the video transcript. Use Markdown format with:
- A title heading
- Section headings for main topics
- Bullet points for key details
- Timestamp references like [MM:SS] for important moments
Do not invent information not in the transcript.`,
    user: `Video title: "${videoTitle}"\n\nTranscript:\n${transcript}`,
  };
}

export function normalizeQuizQuestions(raw: RawQuizQuestion[]): QuizQuestion[] {
  return raw.map((q, i) => {
    const type: QuizQuestionType = q.type === 'short' ? 'short' : 'mcq';
    return {
      id: `q-${i}`,
      type,
      question: q.question,
      options: type === 'mcq' ? q.options?.slice(0, 4) : undefined,
      correctAnswer: String(q.correctAnswer).trim(),
      explanation: q.explanation,
    };
  });
}

export function normalizeFlashcards(raw: RawFlashcard[]): { question: string; answer: string }[] {
  return raw
    .filter((c) => c.question?.trim() && c.answer?.trim())
    .map((c) => ({ question: c.question.trim(), answer: c.answer.trim() }));
}

export function gradeShortAnswer(userAnswer: string, correctAnswer: string): boolean {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .trim();
  const user = normalize(userAnswer);
  const correct = normalize(correctAnswer);
  if (!user || !correct) return false;
  if (user === correct) return true;
  if (correct.includes(user) && user.length >= correct.length * 0.6) return true;
  if (user.includes(correct) && correct.length >= user.length * 0.6) return true;
  const correctWords = correct.split(/\s+/).filter((w) => w.length > 3);
  if (correctWords.length === 0) return false;
  const matched = correctWords.filter((w) => user.includes(w));
  return matched.length / correctWords.length >= 0.6;
}

export function gradeMcqAnswer(selectedIndex: number, correctAnswer: string): boolean {
  return String(selectedIndex) === correctAnswer.trim();
}
