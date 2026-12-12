# CEFR Multilevel Exam Studio

A full-length CEFR B1–C1 English exam simulator with proctored Reading, Listening, Writing and Speaking papers, free AI examiner feedback, and a smart dictionary reader. Every paper loads automatically — no uploads, account or API key needed to sit an exam.

**Live site:** <https://multilevel-exam.netlify.app>

## Exam at a glance

| Module | Format | Timing | Scoring |
| --- | --- | --- | --- |
| **Reading** | 5 parts · 35 questions: gap-fill, notice matching, heading matching, MCQ + True/False/Not Given, summary completion | 60:00 strict timer | /75 |
| **Listening** | 6 parts · 35 questions: short dialogues, notes, speaker matching, map labelling, MCQ, lecture summary | 2 plays of the full recording + 2:00 transfer | /75 |
| **Writing** | 3 pages · Task 1.1 informal message (~50 words) · Task 1.2 formal email (120–150 words) · Task 2 essay (180–200+ words) | Untimed practice, 42 ruled lines per page | Free AI examiner /75 |
| **Speaking** | Part 1.1 personal questions · Part 1.2 visual comparison · Part 2 picture-set monologue · Part 3 discussion | Session-based | Free AI examiner /75, averaged across graded responses |
| **Dictionary** | Meanings, phonetics, translation, examples, synonyms and an illustration | Always available | — |

Official band boundaries: **below 38 = Below B1**, **38–50 = B1**, **51–64 = B2**, **65–75 = C1**. The overall band is the average of the four skill scores and is shown on the overview dashboard.

## Features

- Deadline-based timers and strict proctoring: switching tabs or windows during an active Reading, Listening, Writing or Speaking session triggers a warning, then auto-submits on a second violation.
- The complete listening recording is bundled and auto-loads. Controls lock once a play begins, seeking is blocked, and the paper plays twice before the two-minute answer-transfer window.
- Writing prompts stay pinned above a 42-line exam sheet on each of the three pages, with live word counts and AI feedback for all three tasks in one submission.
- Speaking records camera and microphone (or microphone only), builds a live transcript in the browser, and sends only the transcript text for CEFR evaluation. A running session average feeds the dashboard.
- If the free AI service is cooling down, Writing and Speaking fall back to a transparent local estimate instead of failing, so practice is never blocked.
- Dictionary reader highlights unknown words persistently in amber, stores them locally, and splits the screen between the source document and the lookup panel. Lookups combine open dictionary data, translation, phonetics and Wikimedia Commons images.
- Module scores persist in `localStorage`, so the overview dashboard keeps the latest Reading, Listening, Writing and Speaking results after a refresh.

## Requirements

- Node.js 20 or newer for local development
- A modern browser with camera/microphone permission for Speaking
- Chrome or Edge recommended for live speech transcription
- No API key, account or database is required. The production build is served by `server.mjs`, a small Node server that sleeps when idle.

Reading and Listening work fully offline apart from loading the site. Writing, Speaking and the Dictionary need an internet connection for their free public services; the local fallbacks still produce feedback when AI is rate-limited.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the app:

   ```bash
   npm run dev
   ```

3. Open <http://localhost:5173>.

There is nothing to configure and no `.env` file to create.

## Deployment

The production site runs on Render's free web-service tier. Free services sleep after 15 minutes without a visitor and wake on the next request, which takes about a minute. `render.yaml` defines the service, `server.mjs` serves the built site, and `npm start` runs it.

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint**, select the repository, and apply `render.yaml`.
3. Render builds with `npm ci --include=dev && npm run build` and starts with `npm start`.

The Netlify static build is still supported. `netlify.toml` sets the build command, publish directory, SPA fallback, and long-lived caching for hashed assets, audio and images. Drag the generated `dist/` folder onto <https://app.netlify.com/drop>, or run `npx netlify-cli deploy --prod` after logging in. No environment variables or server functions are needed.

## Free services used

| Service | Used for | Key needed |
| --- | --- | --- |
| [Pollinations text API](https://text.pollinations.ai) | CEFR writing and speaking grading in the browser | No |
| [dictionaryapi.dev](https://dictionaryapi.dev) | Definitions, phonetics, examples and synonyms | No |
| [MyMemory](https://mymemory.translated.net) | English → Uzbek word translation | No |
| [Wikimedia Commons](https://commons.wikimedia.org) | Dictionary illustrations | No |
| Browser Web Speech API | Live Speaking transcript in Chrome/Edge | No |

Pollinations' free tier allows roughly one text request every 45 seconds and 100 requests per day per IP. The app handles rate limits gracefully with a local estimate and an explanatory notice, so a second submission may need a short wait for full AI feedback.

## Privacy

- Speaking video and audio stay in the browser; they are not uploaded.
- Only the recognised transcript text is sent to the free AI examiner.
- Browser speech recognition may use the browser vendor's speech service (Chrome/Edge), so treat microphone use accordingly.
- No accounts, cookies for tracking, or analytics are included.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Preview the production build with Vite |
| `npm start` | Serve the production build with the Node server |
| `npm run lint` | Type-check with TypeScript |
| `npm test` | Run the exam-logic unit tests |
| `npm run clean` | Remove `dist/` |

## Project structure

```text
server.mjs                Node static server with SPA fallback and caching
render.yaml               Render Blueprint for the free sleep-on-idle service
Dockerfile                Optional container image for other hosts
netlify.toml              Static hosting option with SPA fallback
src/
  components/             Module UIs, exam toolbar, proctoring modals,
                          results dashboard, dictionary reader
  data/                   Original full-length paper content and prompts
  hooks/                  Deadline timer, strict proctoring, score storage
  types/                  Shared exam and scoring types
  utils/
    examLogic.ts          /75 scaling, band thresholds, gap matching, tests
    freeAi.ts             Keyless Pollinations grading with local fallbacks
    dictionaryLookup.ts   Dictionary, translation and image lookup
public/
  audio/                  Bundled full listening recording (9:27.5)
  images/                 SVG visuals for the speaking paper
```

## Notes

- All reading, listening, writing and speaking content is original, past-paper-style material written for this project.
- The bundled listening MP3 is generated speech. It is 9:27.5 long; two plays plus the two-minute transfer window produce a 20:55 exam.
- AI bands are practice estimates, not official exam results.
- No paid API key or Netlify server function is involved anywhere in the app.
