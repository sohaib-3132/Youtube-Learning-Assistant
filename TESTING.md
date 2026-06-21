# Testing Guide

## Automated Tests

Run the full unit test suite:

```bash
npm test
```

**37 tests** cover:
- Time-range parsing (`minute 5-10`, clock formats)
- JSON extraction from AI responses
- Spaced-repetition scheduling (SM-2 inspired)
- Quiz grading (MCQ + short answer)
- Security allowlist and error sanitization
- Transcript XML parsing pattern

## Manual Testing Checklist

Load the extension from `dist/` in Chrome (`chrome://extensions` → Developer mode → Load unpacked).

### Prerequisites
- [ ] Gemini API key saved and validated in Settings
- [ ] YouTube video with captions open (e.g. a TED talk or educational video)

### Phase 1 — Chat Tab
- [ ] Blue **AI** FAB appears bottom-right on watch page
- [ ] Panel opens/closes, drags, collapses
- [ ] **Summarize** returns structured summary with bullet points
- [ ] Ask a general question → relevant answer from transcript
- [ ] Ask "explain minute 2–4" → answer scoped to that range
- [ ] Click a `[MM:SS]` timestamp in a response → player seeks there
- [ ] Without API key → clear error message, link to settings

### Phase 2 — Quiz Tab
- [ ] **Generate Quiz** creates 5 questions
- [ ] MCQ: select option, submit, see correct/wrong feedback + explanation
- [ ] Short answer: type answer, submit, see grading feedback
- [ ] Complete all questions → score screen (e.g. 4/5)
- [ ] **Try Again** resets quiz

### Phase 2 — Cards Tab
- [ ] **Generate Flashcards** creates 8 cards
- [ ] Card list shows preview of saved cards
- [ ] **Review Due Cards** opens review mode
- [ ] Click card to flip, rate with Again/Hard/Good/Easy
- [ ] Complete review → summary screen

### Phase 2 — Notes Tab
- [ ] **Generate Notes from Video** fills editor with Markdown notes
- [ ] Edit text manually → "Saved" appears after autosave
- [ ] Navigate to another video and back → notes persist per video

### Cross-cutting
- [ ] Navigate to different video (SPA) → panel updates context
- [ ] API key never visible in page DOM or console
- [ ] Rate limit: rapid clicks don't spam API (3s cooldown)

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Couldn't load transcript | Video may have no captions; try another video |
| API key errors | Re-validate key in Settings; ensure Gemini API is enabled |
| Panel doesn't appear | Refresh page; check content script in DevTools |
| Quiz/flashcards empty | Check service worker console for JSON parse errors |
