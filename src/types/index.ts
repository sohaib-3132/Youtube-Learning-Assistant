export interface TranscriptSegment {
  startMs: number;
  durationMs: number;
  text: string;
}

export interface TranscriptData {
  videoId: string;
  segments: TranscriptSegment[];
  fullText: string;
  language?: string;
}

export interface CaptionTrackInfo {
  baseUrl: string;
  languageCode: string;
  name?: string;
  kind?: string;
}

export interface VideoContext {
  videoId: string;
  title: string;
  channel: string;
}

export type TabId = 'chat' | 'quiz' | 'flashcards' | 'notes';

export type QuizQuestionType = 'mcq' | 'short';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation?: string;
}

export interface Quiz {
  videoId: string;
  videoTitle: string;
  questions: QuizQuestion[];
  createdAt: number;
}

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export type MessageType =
  | 'GET_TRANSCRIPT'
  | 'SUMMARIZE'
  | 'ASK'
  | 'GENERATE_QUIZ'
  | 'GENERATE_FLASHCARDS'
  | 'GENERATE_NOTES'
  | 'GET_NOTE'
  | 'SAVE_NOTE'
  | 'GET_FLASHCARDS'
  | 'UPDATE_FLASHCARD'
  | 'SAVE_QUIZ_RESULT'
  | 'VALIDATE_API_KEY'
  | 'GET_API_KEY_STATUS'
  | 'CLEAR_API_KEY';

export interface BaseMessage {
  type: MessageType;
}

export interface GetTranscriptMessage extends BaseMessage {
  type: 'GET_TRANSCRIPT';
  videoId: string;
}

export interface SummarizeMessage extends BaseMessage {
  type: 'SUMMARIZE';
  videoId: string;
  videoTitle: string;
}

export interface AskMessage extends BaseMessage {
  type: 'ASK';
  videoId: string;
  videoTitle: string;
  question: string;
  timeRange?: { startMs: number; endMs: number };
}

export interface GenerateQuizMessage extends BaseMessage {
  type: 'GENERATE_QUIZ';
  videoId: string;
  videoTitle: string;
}

export interface GenerateFlashcardsMessage extends BaseMessage {
  type: 'GENERATE_FLASHCARDS';
  videoId: string;
  videoTitle: string;
}

export interface GenerateNotesMessage extends BaseMessage {
  type: 'GENERATE_NOTES';
  videoId: string;
  videoTitle: string;
}

export interface GetNoteMessage extends BaseMessage {
  type: 'GET_NOTE';
  videoId: string;
}

export interface SaveNoteMessage extends BaseMessage {
  type: 'SAVE_NOTE';
  videoId: string;
  title: string;
  content: string;
}

export interface GetFlashcardsMessage extends BaseMessage {
  type: 'GET_FLASHCARDS';
  videoId: string;
}

export interface UpdateFlashcardMessage extends BaseMessage {
  type: 'UPDATE_FLASHCARD';
  flashcard: Flashcard;
}

export interface SaveQuizResultMessage extends BaseMessage {
  type: 'SAVE_QUIZ_RESULT';
  result: QuizResult;
}

export interface ValidateApiKeyMessage extends BaseMessage {
  type: 'VALIDATE_API_KEY';
  apiKey: string;
}

export interface GetApiKeyStatusMessage extends BaseMessage {
  type: 'GET_API_KEY_STATUS';
}

export interface ClearApiKeyMessage extends BaseMessage {
  type: 'CLEAR_API_KEY';
}

export type ExtensionMessage =
  | GetTranscriptMessage
  | SummarizeMessage
  | AskMessage
  | GenerateQuizMessage
  | GenerateFlashcardsMessage
  | GenerateNotesMessage
  | GetNoteMessage
  | SaveNoteMessage
  | GetFlashcardsMessage
  | UpdateFlashcardMessage
  | SaveQuizResultMessage
  | ValidateApiKeyMessage
  | GetApiKeyStatusMessage
  | ClearApiKeyMessage;

export interface TranscriptResponse {
  success: boolean;
  transcript?: TranscriptData;
  error?: string;
}

export interface AiResponse {
  success: boolean;
  text?: string;
  error?: string;
}

export interface QuizResponse {
  success: boolean;
  quiz?: Quiz;
  error?: string;
}

export interface FlashcardsResponse {
  success: boolean;
  flashcards?: Flashcard[];
  error?: string;
}

export interface NoteResponse {
  success: boolean;
  note?: StoredNote | null;
  error?: string;
}

export interface FlashcardsListResponse {
  success: boolean;
  flashcards?: Flashcard[];
  error?: string;
}

export interface GenericSuccessResponse {
  success: boolean;
  error?: string;
}

export interface ApiKeyStatusResponse {
  hasKey: boolean;
  maskedKey?: string;
}

export interface ValidateKeyResponse {
  valid: boolean;
  error?: string;
}

export interface StorageSettings {
  explainDepth: 'simple' | 'expert';
  preferredLanguage: string;
}

export interface StoredNote {
  videoId: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface Flashcard {
  id: string;
  videoId: string;
  question: string;
  answer: string;
  nextReview: number;
  interval: number;
  ease: number;
}

export interface QuizResult {
  videoId: string;
  score: number;
  total: number;
  completedAt: number;
}

/** Raw shape from Gemini before normalization */
export interface RawQuizQuestion {
  type: string;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation?: string;
}

export interface RawFlashcard {
  question: string;
  answer: string;
}
