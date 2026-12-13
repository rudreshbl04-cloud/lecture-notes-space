# Lecture to Notes

> Turn classroom recordings and audio into structured study notes, active-recall practice questions, searchable transcripts, and formatted PDF handouts.

[![Live Demo](https://img.shields.io/badge/Live-lecture--notes--space.vercel.app-1F2A5A?style=flat-square)](https://lecture-notes-space.vercel.app)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.4-black?style=flat-square)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-2F7D5B?style=flat-square)](./LICENSE)

**Live Deployment:** [lecture-notes-space.vercel.app](https://lecture-notes-space.vercel.app)

---

## Overview

**Lecture to Notes** is a full-stack Next.js study workspace designed for students and educators. Upload recorded classes (`MP3`, `WAV`, `M4A`, `WEBM`, `OGG` up to 200 MB), record live in the browser with real-time waveform visualization and optional speech capture, or paste lecture notes to generate:

- **Timestamped Markdown Notes** — Sectioned with `[N min]` anchors, instructor-emphasis callouts (`(STRESSED)`), comparison tables, inline Markdown editing, and a section-titled table of contents.
- **Editable Study Questions & Flashcards** — Short-answer, explanation, and comparison questions with type filters, inline add/edit/delete controls, keyboard-driven flashcard Study Mode (`←`, `→`, `Space`), persisted mastery progress, and clickable source timestamps.
- **Editable Cleaned & Original Transcripts** — Toggle between cleaned prose and verbatim segments, edit segment text or toggle stressed emphasis marks inline, highlight search matches, scrub emphasized moments on the minimap, and copy timestamped text.
- **Editable Lecture Metadata** — Update lecture title, subject, language, and domain keywords at any time via `PATCH /api/lectures/:id`.
- **Real PDF & Markdown Export** — Server-generated multi-page PDF study packets (`pdf-lib`), one-click `.md` download, and clean `@media print` styling.
- **Persistent Searchable Library** — Stored in **Neon Postgres** (with automatic schema initialization and curated multilingual sample lectures in English and Kannada), filterable by status, subject, search query (`⌘K` / `Ctrl+K`), and sort order.

---

## Architecture

```text
app/
  page.tsx                              New lecture capture & overview
  library/page.tsx                      Searchable, filterable lecture archive
  lectures/[id]/page.tsx                Lecture detail (Notes, Questions, Transcript)
  lectures/[id]/processing/page.tsx     Processing pipeline & retry view
  privacy/page.tsx                      Privacy & data handling disclosure
  not-found.tsx / error.tsx             Custom 404 & error boundary pages
  manifest.ts / robots.ts / sitemap.ts  PWA manifest & SEO routes
  opengraph-image.tsx                   Dynamic Open Graph social card
  api/
    health/route.ts                     Database, AI gateway, and storage health check
    uploads/presign/route.ts            Direct-to-S3 presigned upload URL generator
    lectures/route.ts                   List & create lectures (JSON or multipart)
    lectures/[id]/route.ts              Get, update (PATCH), or delete a lecture
    lectures/[id]/status/route.ts       Job status polling endpoint
    lectures/[id]/process/route.ts      AI transcription & study material generation
    lectures/[id]/retry/route.ts        Retry failed processing jobs
    lectures/[id]/pdf/route.ts          Server-side PDF generator (application/pdf)
components/                             UI views, recorder, waveform, command palette, footer
lib/
  api.ts                                Unified client API adapter (same-origin or external)
  types.ts                              Shared TypeScript data contracts
  sample-lectures.ts                    Curated sample lectures & fallback synthesis
  utils.ts                              Formatting, section parsing, and cover utilities
  server/
    store.ts                            Neon Postgres persistence + session fallback
    ai.ts                               Neon AI Gateway / OpenAI multimodal synthesis
    storage.ts                          S3-compatible object storage helpers
    pdf.ts                              Multi-page PDF generation with pdf-lib
```

---

## Tech Stack

- **Framework:** Next.js 16 App Router, React 19, TypeScript 5
- **Styling & UI:** Tailwind CSS 4, Base UI, Framer Motion, Lucide Icons, Sonner, `next-themes`
- **Database:** Neon Serverless Postgres (`@neondatabase/serverless`)
- **AI Processing:** Neon AI Gateway / OpenAI-compatible multimodal & chat completions
- **Object Storage:** S3-compatible presigned uploads (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
- **PDF Export:** `pdf-lib`
- **Analytics:** Vercel Web Analytics

---

## Local Development

### Prerequisites

- **Node.js** 22+ (Node 24 recommended)
- **pnpm** 12+ (`corepack enable`)

### Setup

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/rudreshbl04-cloud/lecture-notes-space.git
   cd lecture-notes-space
   pnpm install
   ```

2. Create a local environment file from `.env.example`:

   ```bash
   cp .env.example .env.local
   ```

   Without external credentials, the app still runs cleanly with an in-memory session store, curated sample lectures, structured fallback synthesis, and real server-generated PDF downloads. Adding `DATABASE_URL` and AI/S3 keys enables full persistence and AI processing.

3. Start the development server:

   ```bash
   pnpm dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

### Verification Commands

```bash
pnpm typecheck
pnpm build
pnpm start
```

---

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Optional | Canonical origin for metadata, `robots.txt`, and `sitemap.xml`. |
| `NEXT_PUBLIC_API_URL` | Optional | External backend base URL; leave empty to use built-in `/api/*` routes. |
| `NEXT_PUBLIC_USE_MOCK` | Optional | Set to `true` only to force client-only demo mode. |
| `DATABASE_URL` | Recommended | Neon Postgres connection string for durable lecture storage. |
| `GEMINI_API_KEY` | Recommended | Google Gemini API key for native multimodal audio transcription & synthesis. |
| `GROQ_API_KEY` | Optional | Groq API key for Whisper Large v3 transcription & Llama 3.3 synthesis. |
| `OPENAI_API_KEY` | Optional | Direct OpenAI key (`whisper-1` + `gpt-4o-mini`) fallback. |
| `NEON_AI_GATEWAY_BASE_URL` | Optional | Neon AI Gateway host (requires AI Gateway enabled on your Neon plan). |
| `NEON_AI_GATEWAY_TOKEN` | Optional | Bearer token for Neon AI Gateway. |
| `AWS_ENDPOINT_URL_S3` | Optional | S3-compatible endpoint for presigned large-file audio uploads. |
| `AWS_REGION` | Optional | S3 region (defaults to `auto`). |
| `AWS_ACCESS_KEY_ID` | Optional | S3 access key ID. |
| `AWS_SECRET_ACCESS_KEY` | Optional | S3 secret access key. |
| `AWS_S3_BUCKET` | Optional | Target S3 bucket name (auto-discovers first accessible bucket if omitted). |

---

## API Reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Reports database, AI gateway, and S3 storage readiness. |
| `POST` | `/api/uploads/presign` | Returns a presigned S3 `PUT` URL for large audio files. |
| `GET` | `/api/lectures?q=` | Lists and searches lectures (`LectureSummary[]`). |
| `POST` | `/api/lectures` | Creates a lecture from multipart audio, presigned key, or transcript text. |
| `GET` | `/api/lectures/:id` | Fetches full lecture notes, questions, and transcripts. |
| `PATCH` | `/api/lectures/:id` | Saves inline edits to title, subject, language, keywords, notes, questions, or transcript. |
| `DELETE` | `/api/lectures/:id` | Deletes a completed or failed lecture. |
| `GET` | `/api/lectures/:id/status` | Polls processing status and progress (`0` to `1`). |
| `POST` | `/api/lectures/:id/process` | Executes AI transcription and study material generation. |
| `POST` | `/api/lectures/:id/retry` | Re-queues a failed lecture for processing. |
| `GET` | `/api/lectures/:id/pdf` | Streams a formatted multi-page PDF handout (`application/pdf`). |

---

## Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines. Released under the [MIT License](./LICENSE).
