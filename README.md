# Lecture to Notes

Lecture to Notes is a web application for turning classroom recordings into study material. Students can upload an audio file or make a browser recording, add course context, follow the processing stages, and review a transcript, structured notes, and practice questions in a searchable lecture library.

## Project status

The repository currently defaults to **demo mode**. It provides sample lectures and simulates upload and processing in the browser; recordings are not transcribed, and demo data exists only in browser memory, so it resets on a full page reload or when the tab closes. Real lecture processing requires a compatible backend. When demo mode is disabled, audio is sent to the configured API server.

## What is included

- Audio upload and in-browser recording, with file type and size checks.
- Optional lecture title, subject, language, and vocabulary context.
- A processing view for queued, transcribing, note-writing, complete, and failed states.
- Lecture detail views for notes, transcript, and review questions.
- A searchable lecture library with retry and delete actions where supported by the backend.
- Vercel Web Analytics integration for deployments of this application.

## Technology

The interface uses Next.js 16 App Router, React 19, and TypeScript. Styling is built with Tailwind CSS 4 and project CSS; Base UI, Framer Motion, and Lucide provide accessible primitives, animation, and icons. The application uses a small API adapter in `lib/api.ts` to switch between demo data and an external lecture-processing service. Vercel Web Analytics is mounted in the root layout.

## Repository structure

```text
app/                         Next.js routes, root layout, and global styles
  lectures/[id]/              Lecture detail route
  lectures/[id]/processing/   Processing status route
  library/                    Lecture library route
components/                   Capture, library, processing, transcript, and notes UI
lib/api.ts                    Backend adapter and request handling
lib/mock.ts                   In-memory demo records and simulated processing
lib/types.ts                  Shared API and domain types
```

## Develop and build

Requirements: Node.js 24 or newer and pnpm 12.3.4 (the package manager version declared in `package.json`). From the repository root:

```bash
pnpm install
pnpm dev
```

The development server runs on `http://localhost:3000`. Run the production checks with:

```bash
pnpm exec tsc --noEmit
pnpm build
pnpm start
```

`pnpm start` serves the production build and should be run after `pnpm build`.

## Configuration

The app works in demo mode without a backend. To configure a compatible backend, set these public environment variables for the relevant environment:

```dotenv
NEXT_PUBLIC_USE_MOCK=false
NEXT_PUBLIC_API_URL=http://localhost:8000
```

`NEXT_PUBLIC_USE_MOCK` defaults to `true`; set it to the exact string `false` to use the backend. `NEXT_PUBLIC_API_URL` defaults to `http://localhost:8000`. These values are bundled for browser use, so do not put secrets in them.

When demo mode is disabled, the frontend expects the backend to provide:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Backend and model health |
| `GET` | `/api/lectures?q=<query>` | List and search lectures |
| `POST` | `/api/lectures` | Create a lecture from multipart form data (`file`, `title`, `subject`, `language`, `vocab`) |
| `GET` | `/api/lectures/{id}` | Read transcript, notes, and questions |
| `GET` | `/api/lectures/{id}/status` | Read processing status and progress |
| `POST` | `/api/lectures/{id}/retry` | Retry a failed lecture |
| `DELETE` | `/api/lectures/{id}` | Delete a lecture |
| `GET` | `/api/lectures/{id}/pdf` | Download lecture notes as a PDF |

The expected response shapes are defined in `lib/types.ts`. The backend must also allow requests from the frontend origin when they are hosted on different domains.

## Analytics

The Vercel project has Web Analytics enabled, and the app includes `@vercel/analytics` in its root layout. Collection begins on Vercel deployments that include this integration; local development does not represent production analytics data.
