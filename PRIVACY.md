# Privacy Policy — AI YouTube Learning Assistant

**Last updated:** June 21, 2025

## Summary

This extension does not operate a server. Your API key, notes, and preferences are stored only on your device. Video transcripts and your questions are sent directly from your browser to Google's Gemini API using your own API key.

## Data We Collect

**We do not collect any data.** This extension has no backend, no analytics, and no telemetry.

## Data Stored Locally

The following is stored in `chrome.storage.local` on your device only:

- Your Gemini API key (encrypted at rest by the browser's storage layer)
- Extension preferences (explanation style, language)
- Notes, flashcards, and quiz history (as features are added)

This data is never synced to cloud storage via this extension. We deliberately do not use `chrome.storage.sync` for API keys.

## Data Sent to Third Parties

When you use AI features, the extension sends:

- Video transcript text
- Your question or summarization request
- Video title

…directly to **Google's Gemini API** (`generativelanguage.googleapis.com`), authenticated with **your own API key**. This transmission is governed by [Google's Privacy Policy](https://policies.google.com/privacy).

When fetching transcripts, the extension contacts **YouTube** (`youtube.com`) to retrieve publicly available caption data for the video you are watching.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Save your API key and preferences locally |
| `activeTab` | Interact with the current YouTube tab |
| `scripting` | Inject the learning panel on YouTube watch pages |
| `youtube.com` | Read video pages and fetch captions |
| `generativelanguage.googleapis.com` | Send AI requests with your API key |

## Your Control

- **Clear your API key** at any time via the extension settings page
- **Uninstall** the extension to remove all locally stored data
- **Revoke** your API key at [Google AI Studio](https://aistudio.google.com/apikey)

## Contact

For questions about this privacy policy, open an issue on the project repository.
