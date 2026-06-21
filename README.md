# AI YouTube Learning Assistant

A browser extension that helps you learn from YouTube videos using AI. Summarize videos, ask questions, and explore timestamp-specific content — all powered by your own Gemini API key.

**No backend. No servers. Your data stays on your device.**

## Features

### Phase 1 — MVP
- **Transcript extraction** from YouTube's timedtext API
- **Floating "Ask this video" panel** on YouTube watch pages
- **One-click summarization** of the full video
- **Timestamp-range Q&A** — e.g. "explain minute 5–10"
- **Options page** with masked API key input and live validation
- **Clickable timestamp citations** in AI responses (seek the player)

### Phase 2 — Study Tools
- **Quiz generator** — 5 questions (3 MCQ + 2 short answer) with scoring
- **Flashcard generator** — 8 cards with spaced-repetition review (Again/Hard/Good/Easy)
- **Notes panel** — AI-generated notes, user-editable, autosaved per video
- **Tabbed UI** — Chat, Quiz, Cards, Notes

## Architecture

- **Manifest V3** Chrome/Edge extension
- **TypeScript** + Vite + CRXJS
- **BYOK** — Bring Your Own Key (Gemini API)
- **chrome.storage.local** only — API key never synced to cloud
- API key touched **only** in the background service worker

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Build the extension

```bash
npm run build
```

For development with hot reload:

```bash
npm run dev
```

### 3. Load in Chrome/Edge

1. Open `chrome://extensions` (or `edge://extensions`)
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `dist` folder

### 4. Configure your API key

1. Click the extension icon → **Open Settings**
2. Get a free key from [Google AI Studio](https://aistudio.google.com/apikey)
3. Paste and click **Save & Validate**

### 5. Use on YouTube

Open any YouTube video with captions. Click the floating **AI** button to open the panel.

## Development

```bash
npm run dev      # Watch mode with HMR
npm run build    # Production build to dist/
npm run typecheck
npm test         # Run unit tests (37 tests)
npm run test:watch
```

## Security

- Host permissions scoped to `youtube.com` and `generativelanguage.googleapis.com`
- Network allowlist in background worker
- API key stored in `chrome.storage.local` only
- AI output sanitized with DOMPurify before rendering
- Rate limiting (3s between AI requests)

## Roadmap

### Phase 3
- Export (Markdown, PDF, Anki)
- Keyboard shortcuts
- Auto-chaptering
- Cross-video history
- Translation

## Privacy

This extension does not operate a server. Your API key and notes are stored only on your device. Video transcripts are sent directly from your browser to Google's Gemini API using your own API key.

## License

MIT
