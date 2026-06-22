import { sendMessage } from '../../lib/messaging';
import { gradeMcqAnswer, gradeShortAnswer } from '../../lib/gemini';
import type { Quiz, QuizQuestion } from '../../types';

async function hasApiKey(): Promise<boolean> {
  try {
    const status = await sendMessage({ type: 'GET_API_KEY_STATUS' });
    return status.hasKey;
  } catch {
    return false;
  }
}

export interface QuizTabContext {
  videoId: string;
  videoTitle: string;
  hasApiKey: boolean;
  container: HTMLElement;
  onLoading: (loading: boolean, status?: string) => void;
}

interface QuizState {
  quiz: Quiz | null;
  currentIndex: number;
  score: number;
  answered: boolean;
  selectedOption: number | null;
  shortAnswer: string;
  showExplanation: boolean;
  finished: boolean;
}

let state: QuizState = {
  quiz: null,
  currentIndex: 0,
  score: 0,
  answered: false,
  selectedOption: null,
  shortAnswer: '',
  showExplanation: false,
  finished: false,
};

export function resetQuizTab(): void {
  state = {
    quiz: null,
    currentIndex: 0,
    score: 0,
    answered: false,
    selectedOption: null,
    shortAnswer: '',
    showExplanation: false,
    finished: false,
  };
}

export function renderQuizTab(ctx: QuizTabContext): void {
  if (state.finished && state.quiz) {
    renderResults(ctx);
    return;
  }
  if (state.quiz) {
    renderQuestion(ctx);
    return;
  }
  renderStart(ctx);
}

function renderStart(ctx: QuizTabContext): void {
  ctx.container.innerHTML = `
    <div class="yla-tab-panel-inner">
      <p class="yla-tab-desc">Generate a 5-question quiz (3 multiple choice, 2 short answer) from this video's transcript.</p>
      <button class="yla-action-btn yla-primary yla-full-width" id="yla-gen-quiz">Generate Quiz</button>
    </div>
  `;
  ctx.container.querySelector('#yla-gen-quiz')?.addEventListener('click', () => generateQuiz(ctx));
}

async function generateQuiz(ctx: QuizTabContext): Promise<void> {
  if (!(await hasApiKey())) {
    ctx.container.innerHTML = `<div class="yla-message yla-error">Add your Gemini API key in settings first.</div>`;
    return;
  }

  ctx.onLoading(true, 'Generating quiz…');
  try {
    const result = await sendMessage({
      type: 'GENERATE_QUIZ',
      videoId: ctx.videoId,
      videoTitle: ctx.videoTitle,
    });
    if (result.success && result.quiz) {
      state.quiz = result.quiz;
      state.currentIndex = 0;
      state.score = 0;
      state.finished = false;
      renderQuestion(ctx);
    } else {
      ctx.container.innerHTML = `<div class="yla-message yla-error">${result.error ?? 'Failed to generate quiz.'}</div>`;
    }
  } catch {
    ctx.container.innerHTML = `<div class="yla-message yla-error">Failed to connect to extension.</div>`;
  } finally {
    ctx.onLoading(false);
  }
}

function renderQuestion(ctx: QuizTabContext): void {
  const quiz = state.quiz!;
  const q = quiz.questions[state.currentIndex];
  const progress = `${state.currentIndex + 1} / ${quiz.questions.length}`;

  if (q.type === 'mcq') {
    renderMcq(ctx, q, progress);
  } else {
    renderShort(ctx, q, progress);
  }
}

function renderMcq(ctx: QuizTabContext, q: QuizQuestion, progress: string): void {
  const options = q.options ?? [];
  const optionsHtml = options
    .map(
      (opt, i) => `
      <button class="yla-quiz-option ${state.selectedOption === i ? 'yla-selected' : ''} ${state.answered ? (gradeMcqAnswer(i, q.correctAnswer) ? 'yla-correct' : state.selectedOption === i ? 'yla-wrong' : '') : ''}"
        data-index="${i}" ${state.answered ? 'disabled' : ''}>
        <span class="yla-option-letter">${String.fromCharCode(65 + i)}</span> ${escapeHtml(opt)}
      </button>`
    )
    .join('');

  ctx.container.innerHTML = `
    <div class="yla-tab-panel-inner">
      <div class="yla-quiz-progress">Question ${progress}</div>
      <p class="yla-quiz-question">${escapeHtml(q.question)}</p>
      <div class="yla-quiz-options">${optionsHtml}</div>
      ${state.showExplanation && q.explanation ? `<div class="yla-quiz-explanation">${escapeHtml(q.explanation)}</div>` : ''}
      <div class="yla-quiz-actions">
        ${!state.answered ? '<button class="yla-action-btn yla-primary" id="yla-submit-mcq" disabled>Submit</button>' : ''}
        ${state.answered ? '<button class="yla-action-btn yla-primary" id="yla-next-q">Next</button>' : ''}
      </div>
    </div>
  `;

  ctx.container.querySelectorAll('.yla-quiz-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.answered) return;
      state.selectedOption = parseInt((btn as HTMLElement).dataset.index ?? '0', 10);
      renderQuestion(ctx);
      const submit = ctx.container.querySelector('#yla-submit-mcq') as HTMLButtonElement;
      if (submit) submit.disabled = false;
    });
  });

  ctx.container.querySelector('#yla-submit-mcq')?.addEventListener('click', () => {
    if (state.selectedOption === null) return;
    state.answered = true;
    state.showExplanation = true;
    if (gradeMcqAnswer(state.selectedOption, q.correctAnswer)) state.score++;
    renderQuestion(ctx);
  });

  ctx.container.querySelector('#yla-next-q')?.addEventListener('click', () => nextQuestion(ctx));
}

function renderShort(ctx: QuizTabContext, q: QuizQuestion, progress: string): void {
  const isCorrect =
    state.answered && gradeShortAnswer(state.shortAnswer, q.correctAnswer);

  ctx.container.innerHTML = `
    <div class="yla-tab-panel-inner">
      <div class="yla-quiz-progress">Question ${progress}</div>
      <p class="yla-quiz-question">${escapeHtml(q.question)}</p>
      <textarea class="yla-input yla-short-answer" id="yla-short-answer" placeholder="Type your answer…" ${state.answered ? 'disabled' : ''}>${escapeHtml(state.shortAnswer)}</textarea>
      ${state.answered ? `
        <div class="yla-quiz-feedback ${isCorrect ? 'yla-correct-text' : 'yla-wrong-text'}">
          ${isCorrect ? '✓ Correct!' : `✗ Expected: ${escapeHtml(q.correctAnswer)}`}
        </div>
      ` : ''}
      ${state.showExplanation && q.explanation ? `<div class="yla-quiz-explanation">${escapeHtml(q.explanation)}</div>` : ''}
      <div class="yla-quiz-actions">
        ${!state.answered ? '<button class="yla-action-btn yla-primary" id="yla-submit-short">Submit</button>' : ''}
        ${state.answered ? '<button class="yla-action-btn yla-primary" id="yla-next-q">Next</button>' : ''}
      </div>
    </div>
  `;

  const textarea = ctx.container.querySelector('#yla-short-answer') as HTMLTextAreaElement;
  textarea?.addEventListener('input', () => {
    state.shortAnswer = textarea.value;
  });

  ctx.container.querySelector('#yla-submit-short')?.addEventListener('click', () => {
    state.shortAnswer = textarea?.value ?? '';
    state.answered = true;
    state.showExplanation = true;
    if (gradeShortAnswer(state.shortAnswer, q.correctAnswer)) state.score++;
    renderQuestion(ctx);
  });

  ctx.container.querySelector('#yla-next-q')?.addEventListener('click', () => nextQuestion(ctx));
}

function nextQuestion(ctx: QuizTabContext): void {
  const quiz = state.quiz!;
  if (state.currentIndex < quiz.questions.length - 1) {
    state.currentIndex++;
    state.answered = false;
    state.selectedOption = null;
    state.shortAnswer = '';
    state.showExplanation = false;
    renderQuestion(ctx);
  } else {
    state.finished = true;
    renderResults(ctx);
  }
}

function renderResults(ctx: QuizTabContext): void {
  const quiz = state.quiz!;
  const pct = Math.round((state.score / quiz.questions.length) * 100);

  ctx.container.innerHTML = `
    <div class="yla-tab-panel-inner yla-quiz-results">
      <h3 class="yla-results-title">Quiz Complete!</h3>
      <div class="yla-results-score">${state.score} / ${quiz.questions.length}</div>
      <div class="yla-results-pct">${pct}%</div>
      <button class="yla-action-btn yla-primary yla-full-width" id="yla-retry-quiz">Try Again</button>
    </div>
  `;

  sendMessage({
    type: 'SAVE_QUIZ_RESULT',
    result: {
      videoId: ctx.videoId,
      score: state.score,
      total: quiz.questions.length,
      completedAt: Date.now(),
    },
  });

  ctx.container.querySelector('#yla-retry-quiz')?.addEventListener('click', () => {
    resetQuizTab();
    renderStart(ctx);
  });
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
