# Two-Way Demo

A small Node-based demo that serves a mobile-style single page app for family communication tools, local account/session storage, connection management, history, and AI-assisted dialogue features.

## Run locally

1. Open a terminal in this folder.
2. Run `npm start`.
3. Open http://localhost:3000.

## Environment variables

- `PORT` (optional): HTTP port for the Node server. Defaults to `3000`.
- `GEMINI_API_KEY` (optional for local demo, recommended for deployment): Enables live Gemini responses for `/api/ai`. If omitted, the server returns deterministic demo responses so the UI remains functional.
- `ENABLE_MONETIZATION` (optional, default disabled): Leave unset for current deployments so every account can access every feature. Set to `true` only when paid tiers are intentionally re-enabled.

## Browser permissions and manual configuration

- Microphone speech-to-text uses the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`). It requires a supported browser such as Chrome, Edge, or Safari, a secure context for deployed sites (`https://`), and user microphone permission.
- The app uses browser `localStorage` for the current token/user cache and pending signup/reset email state.
- The demo database is `db.json`; deployers should replace this file-backed store before production use.

## Files

- `index.html`: the page UI shell
- `style.css`: page styling
- `script.js`: client-side SPA routing, API calls, and browser integrations
- `server.js`: Node server for static files, auth/profile/connections/history APIs, and the AI proxy
- `db.json`: local file-backed demo database
