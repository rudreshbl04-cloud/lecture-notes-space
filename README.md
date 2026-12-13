# Lecture to Notes

Lecture to Notes is a web application for turning classroom recordings into study material. A student can upload an audio file or record in the browser, add course context, follow processing progress, and review a transcript, organized notes, and practice questions in a searchable lecture library.

> **Current status:** this repository is a Next.js frontend with demo mode enabled by default. The included demo simulates processing; it does not transcribe uploaded audio or provide durable storage. Real processing requires a compatible backend service. This README distinguishes implemented frontend behavior from work delegated to that backend.

## How the application works

1. **Capture:** The new-lecture screen accepts MP3, WAV, M4A, WEBM, or OGG files up to 200 MB, or records audio in the browser. The form can include a title, subject, language selection, and vocabulary terms.
2. **Submit:** The client validates the file and required title. In backend mode, it sends multipart form data to the configured API and reports upload progress. In demo mode, it uses the mock adapter instead and does not send the recording to a server.
3. **Process:** The processing screen reads job status and progress. It represents the stages checking, transcribing, cleaning, writing notes, and making questions. Backend mode polls the status endpoint every three seconds.
4. **Review:** A completed lecture can show notes, transcript segments, and short-answer, explanation, and comparison questions with source timestamps. The library lists lectures and supports searching by title or subject.

In demo mode, sample lectures are bundled in `lib/mock.ts`. New demo results are simulated from the lecture title and subject, rather than derived from the audio. Demo state lives in browser memory and resets after a full page reload or when the tab closes.

## What is implemented

The repository contains the capture, upload/recording, processing-status, lecture detail, transcript, notes, questions, and library interfaces. It includes client-side file checks, progress reporting, abort handling, API error handling, simulated records and processing, and Vercel Web Analytics integration.

The frontend does not include the audio transcription or note-generation service, a database, user accounts, or durable lecture storage. Those production capabilities must be provided by the backend and infrastructure configured for the deployment.

## Architecture and source layout

```text
app/
  page.tsx                         New lecture screen
  library/page.tsx                 Lecture library
  lectures/[id]/page.tsx           Lecture detail
  lectures/[id]/processing/page.tsx Processing status
  layout.tsx                       Shared shell, metadata, providers, analytics
  globals.css                      Global design system and styles
components/                        Capture, recorder, library, notes, transcript,
                                   questions, processing, navigation, and UI components
lib/
  api.ts                           Demo/backend adapter and HTTP requests
  mock.ts                          Sample data and in-memory simulated processing
  types.ts                         Frontend/backend data contracts
  utils.ts                         Shared formatting and validation helpers
```

The UI calls the API adapter in `lib/api.ts`; components do not need separate mock-versus-backend implementations. The adapter selects mock mode from configuration and validates progress values returned by the real service. Shared TypeScript shapes in `lib/types.ts` describe health, lecture summaries, full lectures, transcript segments, questions, and processing status.

## Technology

- Next.js 16 App Router, React 19, and TypeScript
- Tailwind CSS 4 and project CSS
- Base UI, Framer Motion, and Lucide icons
- pnpm for dependency management
- Vercel Web Analytics, enabled for the linked Vercel project and mounted in the root layout

## Develop and build

The repository declares pnpm 12.3.4 in `package.json` and uses Node.js 24 in the Vercel workspace. From the repository root:

```bash
pnpm install
pnpm dev
```

The development server runs at `http://localhost:3000`. Type-check and create a production build with:

```bash
pnpm exec tsc --noEmit
pnpm build
```

Run the production build locally with `pnpm start` after `pnpm build`. The package currently defines `dev`, `build`, and `start` scripts; it does not define a dedicated test or lint script.

## Configuration

Demo mode works without a backend. For backend mode, configure the following **public** variables in the deployment environment or a local `.env.local` file:

```dotenv
NEXT_PUBLIC_USE_MOCK=false
NEXT_PUBLIC_API_URL=http://localhost:8000
```

`NEXT_PUBLIC_USE_MOCK` defaults to `true`; only the exact value `false` selects the backend. `NEXT_PUBLIC_API_URL` defaults to `http://localhost:8000`. Because these variables are exposed to browser code, never put credentials or secrets in them. For a deployed frontend, set the API URL to the backend's HTTPS origin and configure that backend to allow the frontend origin through CORS.

## Backend contract

When mock mode is disabled, the frontend expects these routes under `NEXT_PUBLIC_API_URL`:

| Method | Path | Expected behavior |
| --- | --- | --- |
| `GET` | `/api/health` | Return service health using the `Health` shape in `lib/types.ts`. |
| `GET` | `/api/lectures?q=<query>` | Return matching `LectureSummary[]` records. |
| `POST` | `/api/lectures` | Accept multipart fields `file`, `title`, `subject`, `language`, and `vocab`; return a `Lecture`. |
| `GET` | `/api/lectures/{id}` | Return the full lecture, including notes, questions, and transcript segments. |
| `GET` | `/api/lectures/{id}/status` | Return status, processing stage, progress from `0` to `1`, and an optional error. |
| `POST` | `/api/lectures/{id}/retry` | Retry a failed job and return the updated lecture. |
| `DELETE` | `/api/lectures/{id}` | Delete a lecture; return a successful HTTP response. |
| `GET` | `/api/lectures/{id}/pdf` | Return the generated PDF as a binary response. |

A lecture contains its ID, title, subject, creation time, duration, language, status, processing stage, progress, notes, questions, and transcript data. Transcript segments carry start/end times and text; questions carry a type, prompt, answer, and source time. The canonical TypeScript definitions are in `lib/types.ts`.

## Privacy and production readiness

In demo mode, audio is not uploaded to a backend, and generated demo text is not based on the recording. In backend mode, the recording is sent to the configured API server; that service is responsible for processing, storage, access controls, retention, and deletion. Review the backend's security and privacy policies before using real or sensitive recordings. This frontend currently has no authentication layer, so a deployed backend must enforce any access control required for user data.

Vercel Web Analytics is enabled on the linked project. Analytics collection begins on deployments that include this code; local development is not a source of production analytics data.

## Publishing workflow

The repository uses `main` as its default branch. A standard contribution flow is to create a focused feature branch, make a small reviewable change, run the type-check and production build, push the branch, and open a pull request against `main`. Merge reviewed changes through the pull request rather than pushing directly to the default branch. Vercel can deploy from the connected GitHub branch; configure public environment values in Vercel and keep secrets in the backend or server-only environment variables. For a production release, confirm the deployed frontend is connected to a real backend—merging the frontend alone does not add transcription or persistent storage.
