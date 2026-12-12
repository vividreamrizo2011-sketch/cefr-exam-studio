# CEFR Multilevel Exam Studio

A CEFR B1–C1 English exam simulator with **100 sequential full exam collections**. Every collection contains proctored Reading, Listening, Writing and Speaking papers, free AI examiner feedback, a smart dictionary reader, a free AI chat/voice tutor, and an optional account-based leaderboard. Collection 1 starts open; passing it at B1 or above unlocks Collection 2, and so on through Collection 100.

The exam works without signing in. Accounts only add cross-device score sync and the public ranking.

**Live site:** <https://cefr-exam-studio.onrender.com> — free Render service, so the first visit after a quiet period may take about a minute to wake.

**Static backup:** <https://multilevel-exam.netlify.app> — exam, dictionary and AI Tutor only; accounts and the leaderboard need the Render server.

## Exam at a glance

| Module | Format | Timing | Scoring |
| --- | --- | --- | --- |
| **Reading** | 5 parts · 35 questions: gap-fill, notice matching, heading matching, MCQ + True/False/Not Given, summary completion | 60:00 strict timer | /75 |
| **Listening** | 6 parts · 35 questions: short dialogues, notes, speaker matching, map labelling, MCQ, lecture summary. Collection 001 uses the bundled MP3; Collections 002–100 use browser voice playback | 2 plays + 2:00 transfer | /75 |
| **Writing** | 3 pages · Task 1.1 informal message (~50 words) · Task 1.2 formal email (120–150 words) · Task 2 essay (180–200+ words) | Untimed practice, 42 ruled lines per page | Free AI examiner /75 |
| **Speaking** | Part 1.1 personal questions · Part 1.2 visual comparison · Part 2 picture-set monologue · Part 3 discussion | Session-based | Free AI examiner /75, averaged across graded responses |
| **Collections** | 100 full four-skill papers with different topics, passages, listening scripts and writing/speaking prompts | Sequential unlocking | Per-collection four-skill profile |
| **Dictionary** | Meanings, phonetics, translation, examples, synonyms and an illustration; upload `.txt`, `.md`, `.pdf` or `.docx` | Always available | — |
| **AI Tutor** | Free text chat plus browser voice input and spoken replies | Always available | — |
| **Leaderboard** | Optional free account, four-skill average, public ranking | Always available | — |

Official band boundaries: **below 38 = Below B1**, **38–50 = B1**, **51–64 = B2**, **65–75 = C1**. The overall band is the average of the four skill scores and is shown on the overview dashboard.

**Collection progression:** Collection 1 is unlocked. Completing all four skills in a collection with an average of at least 38/75 (B1) unlocks the next collection. Scores, progress and the selected collection are stored per collection on the device, and sync to an optional account.

## Features

- Deadline-based timers and strict proctoring: switching tabs or windows during an active Reading, Listening, Writing or Speaking session triggers a warning, then auto-submits on a second violation.
- Gap-fill items use neutral placeholders only. No noun/verb/adjective word-class hints are shown.
- The complete listening recording is bundled and auto-loads. Controls lock once a play begins, seeking is blocked, and the paper plays twice before the two-minute answer-transfer window.
- Writing prompts stay pinned above a 42-line exam sheet on each of the three pages, with live word counts and AI feedback for all three tasks in one submission.
- Speaking records camera and microphone (or microphone only), builds a live transcript in the browser, and sends only the transcript text for CEFR evaluation. A running session average feeds the dashboard.
- If the free AI service is cooling down, Writing and Speaking fall back to a transparent local estimate instead of failing, so practice is never blocked.
- Dictionary uploads are parsed entirely in the browser: PDF text via PDF.js, Word text via Mammoth, plus plain text and Markdown. Files are never uploaded to the server.
- The AI Tutor supports free text chat and a voice mode that chains browser speech recognition → free Pollinations AI → browser speech synthesis. Conversations are saved locally.
- Optional accounts use scrypt-hashed passwords and signed 30-day sessions. Scores sync automatically after every module, and the leaderboard ranks learners who completed all four skills in a collection by that collection's overall average.
- Module scores persist in `localStorage` per collection whether or not an account is used. Legacy flat scores migrate automatically into Collection 001.
- Generated listening collections use the browser's speech synthesis instead of a large MP3. Chrome or Edge is recommended for reliable voice playback.

## Requirements

- Node.js 22.9 or newer (Node 24 recommended for local development)
- A modern browser with camera/microphone permission for Speaking and voice chat
- Chrome or Edge recommended for speech recognition
- No API key is required
- No database is required to sit exams; a free Postgres database is recommended for permanent accounts and leaderboard data

Reading and Listening work fully offline apart from loading the site. Writing, Speaking, the Dictionary and the AI Tutor need an internet connection for their free public services; local fallbacks still produce feedback when AI is rate-limited.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the Vite frontend:

   ```bash
   npm run dev
   ```

3. Open <http://localhost:5173>.

To use accounts and the leaderboard in development, copy `.env.example` to `.env`, then run the API in a second terminal:

```bash
npm run dev:api
```

The Vite dev server proxies `/api` to `http://127.0.0.1:8787`. `dev:api` and `npm start` load `.env` automatically when the file exists.

To test the exact production build locally:

```bash
npm run build
npm start
```

Then open <http://localhost:3000>. Without `AUTH_SECRET`, sessions reset whenever the server restarts; without `DATABASE_URL`, accounts use the local JSON store. `npm start` and `npm run dev:api` load `.env.local` (written by the Neon CLI) and then `.env`.

## Deployment

The production server is `server.mjs`, a small Express app that serves the built site and the account API. It is designed for Render's free web-service tier. Free services sleep after 15 minutes without a visitor and wake on the next request, which takes about a minute.

1. Push this repository to GitHub.
2. Apply the Blueprint with the one-click link <https://render.com/deploy?repo=https://github.com/vividreamrizo2011-sketch/cefr-exam-studio> or in Render choose **New → Blueprint**, select the repository, and apply `render.yaml`.
3. Render builds with `npm ci --include=dev && npm run build` and starts with `npm start`.
4. Render generates `AUTH_SECRET` automatically. Do not change it after users sign up, or existing sessions will be invalidated.
5. `DATABASE_URL` is optional at this point. You can leave it blank to get the site live, then add a free Postgres URL from the section below.

### Permanent accounts and leaderboard (recommended)

Without a database, the server falls back to `data/studio-data.json`. That is fine for local development, but Render's free filesystem is temporary, so accounts may reset when the service restarts. The leaderboard page shows a warning when this fallback is active.

For free persistent storage:

1. Create a free [Neon](https://neon.tech) project (no credit card required). Supabase or any PostgreSQL provider also works. This repository is already linked to a Neon project via the Neon CLI (`neon.ts` + `.env.local`).
2. Copy the Postgres connection string (or let `neon init` pull it into `.env.local`).
3. In Render, open the service → **Environment** → add `DATABASE_URL` with that connection string.
4. Redeploy or restart the service. The server creates its tables automatically.

If your provider requires a certificate exception, the server already uses SSL with `rejectUnauthorized: false`. For a local Postgres without SSL, set `PGSSL=disable`.

Render's own free Postgres is an option for a quick test, but Render free databases expire after 30 days. A free Neon/Supabase database is a better long-term choice.

### Netlify

The Netlify static build still works for the exam, dictionary and AI Tutor, but it has no account API. The accounts and leaderboard pages show a clear message and need the Node server. `netlify.toml` remains available as an exam-only static fallback.

## Free services used

| Service | Used for | Key needed |
| --- | --- | --- |
| [Pollinations text API](https://text.pollinations.ai) | Writing/speaking grading and AI Tutor chat | No |
| [dictionaryapi.dev](https://dictionaryapi.dev) | Definitions, phonetics, examples and synonyms | No |
| [MyMemory](https://mymemory.translated.net) | English → Uzbek word translation | No |
| [Wikimedia Commons](https://commons.wikimedia.org) | Dictionary illustrations | No |
| Browser Web Speech API | Speech recognition and spoken tutor replies in Chrome/Edge | No |

Pollinations' free tier allows roughly one text request every 45 seconds and 100 requests per day per IP. Writing, Speaking and the AI Tutor handle rate limits gracefully with a local estimate or a Retry button.

## Accounts and privacy

- Accounts store only a username, display name, scrypt password hash and per-collection module scores. No email address is collected.
- Passwords are hashed with a random salt; plaintext passwords are never stored.
- Sessions use HMAC-signed bearer tokens with a 30-day expiry. The token is stored in `localStorage`.
- The public leaderboard exposes the display name, username, the ranked collection's four skill scores, overall score and completion date. It never exposes password hashes or session tokens.
- Signing out keeps local scores on the device. Signing in again merges local and remote scores by their latest update time.
- Speaking video and audio stay in the browser; only the recognised transcript is sent to the AI examiner.
- AI Tutor messages are sent to Pollinations. Voice audio is handled by the browser's speech-recognition service; the app itself does not upload microphone audio.
- No analytics or tracking cookies are included.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run dev:api` | Start the account/leaderboard API on port 8787 |
| `npm run build` | Build the static site into `dist/` |
| `npm start` | Serve the production build and API with Node |
| `npm run preview` | Preview the production build with Vite |
| `npm run lint` | Type-check with TypeScript |
| `npm test` | Run the exam-logic unit tests |
| `npm run clean` | Remove `dist/` |

## Project structure

```text
server.mjs                Express server: static site, SPA fallback, account API
server/api.mjs            Auth, score-sync and leaderboard routes
server/auth.mjs           scrypt passwords, signed session tokens, validation
server/store.mjs          Postgres storage with local JSON fallback
dev-api.mjs               API-only development server for Vite
render.yaml               Render Blueprint for the free sleep-on-idle service
Dockerfile                Optional container image for other hosts
netlify.toml              Static hosting option (exam only, no accounts)
src/
  components/             Module UIs, Collection Hub, AI tutor, leaderboard, dictionary reader
  data/                   Collection 001 papers, 100-topic catalog and collection factory
  hooks/                  Deadline timer, proctoring, local/remote score sync
  types/                  Shared exam, account and speech types
  utils/
    examLogic.ts          /75 scaling, band thresholds, gap matching, tests
    progression.ts        Collection completion, pass threshold and unlock chain
    freeAi.ts             Keyless Pollinations grading with local fallbacks
    aiChat.ts             Free tutor chat prompts and request handling
    browserSpeech.ts      Speech recognition and spoken-reply helpers
    accountApi.ts         Browser client for the account/leaderboard API
    dictionaryLookup.ts   Dictionary, translation and image lookup
    documentParsing.ts    Lazy PDF/DOCX/TXT/Markdown text extraction
public/
  audio/                  Bundled full listening recording (9:27.5)
  images/                 SVG visuals for the speaking paper
```

## Notes

- All reading, listening, writing and speaking content is original, past-paper-style material written for this project. The 100 collections use original exam-style mock papers, not copied official past papers.
- Collection 001's bundled listening MP3 is generated speech. It is 9:27.5 long; two plays plus the two-minute transfer window produce a 20:55 exam. Collections 002–100 are played by the browser's speech synthesis, with the timer based on the script length.
- Collections are generated deterministically from 100 topic profiles, so every collection has a complete 35-question Reading paper, a 35-question Listening paper, three Writing tasks and four Speaking parts.
- AI bands are practice estimates, not official exam results.
- PDF and DOCX files are processed locally in the browser and are not stored or sent anywhere.
