import type {
  ExtensionMessage,
  TranscriptResponse,
  AiResponse,
  ApiKeyStatusResponse,
  ValidateKeyResponse,
  QuizResponse,
  FlashcardsResponse,
  NoteResponse,
  FlashcardsListResponse,
  GenericSuccessResponse,
} from '../types';

type ResponseMap = {
  GET_TRANSCRIPT: TranscriptResponse;
  SUMMARIZE: AiResponse;
  ASK: AiResponse;
  GENERATE_QUIZ: QuizResponse;
  GENERATE_FLASHCARDS: FlashcardsResponse;
  GENERATE_NOTES: AiResponse;
  GET_NOTE: NoteResponse;
  SAVE_NOTE: GenericSuccessResponse;
  GET_FLASHCARDS: FlashcardsListResponse;
  UPDATE_FLASHCARD: GenericSuccessResponse;
  SAVE_QUIZ_RESULT: GenericSuccessResponse;
  VALIDATE_API_KEY: ValidateKeyResponse;
  GET_API_KEY_STATUS: ApiKeyStatusResponse;
  CLEAR_API_KEY: { success: boolean };
};

export function sendMessage<T extends ExtensionMessage['type']>(
  message: Extract<ExtensionMessage, { type: T }>
): Promise<ResponseMap[T]> {
  return new Promise<ResponseMap[T]>((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(message, (resp) => {
        const err = chrome.runtime.lastError;
        if (err) {
          reject(err);
        } else {
          resolve(resp as ResponseMap[T]);
        }
      });
    } catch (e) {
      reject(e);
    }
  });
}
