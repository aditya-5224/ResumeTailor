# AI Resume Tailor

Upload your details (any `.docx`), optionally paste a job description, and get a recruiter-grade, **ATS-safe** resume
you can **read, edit and score live before downloading** as PDF or Word.

## What's new in v2

| Feature | How it works |
| --- | --- |
| **Industry-standard templates** | Three single-column templates (Classic / Modern / Compact): standard headings, web-safe fonts (Times New Roman, Calibri, Arial), real bullets, selectable text, no tables/images/columns. |
| **Review before download** | After generation you land in a studio with a live, pixel-accurate A4 preview. The preview HTML comes from the same renderer as the PDF, so what you see is what you get. |
| **Edit everything** | Every field, entry and bullet is editable (add / delete / reorder). Section order and visibility, template and page limit are adjustable. Undo / redo and "Reset to AI version". |
| **Live ATS score** | Deterministic, explainable 0-100 score: keyword match vs the job description (alias-aware), sections and contact info, quantified impact, action verbs, length, wording hygiene. Updates as you type. |
| **PDF + Word export** | PDF via headless Chromium (text-based, links preserved). Native `.docx` with real Word bullets and heading styles. Both auto-fit to your page limit. |
| **Truthful tailoring** | The AI may reorder and reword using the job description's terminology, but never invents skills, metrics, dates or employers. Missing requirements are shown as "gaps" instead of being added. |

## Running locally

```bash
npm run install:all          # installs root, frontend, backend (Puppeteer downloads Chromium)
cp backend/.env.example backend/.env   # then set GEMINI_API_KEY
npm start                    # backend :5000 + frontend :3000
npm run test:smoke           # renders sample PDFs/DOCX into backend/test/out and prints an ATS score (no API key needed)
```

In VS Code, open the Run and Debug panel and choose **Run frontend (Vite)** to start the frontend and open it in your browser, **Debug backend (backend/.env)** to run the backend with variables from `backend/.env`, or **Run app (backend + frontend)** to start both. Keep API keys in that ignored local environment file; do not add them to frontend code or commit them.

Docker: `docker compose up --build` (the backend image bundles Chromium and metric-compatible fonts).

### API (new)

- `POST /api/tailor-resume` `{ resumeText, jobDescription?, settings? }` returns structured resume, keywords, gaps, ATS score
- `POST /api/resume/preview` returns the preview HTML
- `POST /api/resume/ats-score` returns a live score for an edited resume
- `POST /api/resume/pdf` and `POST /api/resume/docx` return the downloads

---


AI Resume Tailor is now an AI career platform with two core capabilities:

- Resume tailoring and PDF export
- AI-powered job discovery and ranking

The platform is built with a modular backend architecture and production-grade reliability features.

## 1) Platform Capabilities

- Upload `.docx` resume and extract plain text in browser using Mammoth.
- Tailor resume to a target job description with Gemini.
- Render tailored resume as HTML preview and export as PDF.
- Discover jobs from an Apify dataset, page results in batches of 10, and normalize them for display.
- Rank jobs against resume profile with lightweight resume-aware scoring.
- Bookmark and filter jobs on frontend.

## 2) Architecture Overview

```mermaid
flowchart LR
  U[User Browser] --> FE[React + Vite Frontend]
  FE -->|POST /api/tailor-resume| BE[Express Backend]
  FE -->|POST /api/jobs/search| BE
  FE -->|POST /api/download-resume-pdf| BE
  BE -->|Gemini prompting/ranking| GEM[Google Gemini API]
  BE -->|Apify dataset paging| APIFY[Apify Dataset API]
  BE -->|Cache| REDIS[(Redis)]
  BE -->|Fallback cache| MEM[(In-memory)]
  BE -->|Cron warmup| CRON[node-cron]
```

## 3) Backend Folder Structure

```text
backend/
  server.js
  resumeTemplate.js
  src/
    config/
      env.js
    infra/
      http/
        app.js
        server.js
      providers/
        gemini.provider.js
        redis.provider.js
        serp.provider.js
    middlewares/
      rate-limit.js
      request-logger.js
      timeout.js
    modules/
      ai/
        ai.service.js
      resume/
        resume.controller.js
        resume.prompt.js
        resume.service.js
        resume.utils.js
        resume.validator.js
      jobs/
        jobs.controller.js
        jobs.cron.js
        jobs.provider.js
        jobs.service.js
        jobs.utils.js
        jobs.validator.js
    routes/
      index.js
      jobs.routes.js
      resume.routes.js
    shared/
      errors/
      logger/
      utils/
```

## 4) Layered Design

Each module follows:

`controller -> service -> provider/repository -> external API`

- Controllers: HTTP and validation orchestration.
- Services: business logic and flow composition.
- Providers: external API interactions (Gemini, SERP, Redis).
- Shared utils: retry, timeout, cache abstraction, standardized responses.

## 5) End-to-End Resume Workflow

1. Frontend reads `.docx`, extracts `resumeText`.
2. Frontend sends `resumeText` and `jobDescription` to `/api/tailor-resume`.
3. Backend resume service builds strict prompt and calls Gemini with retry.
4. Backend parses JSON-like model output and injects fields into HTML template.
5. Response returns unchanged legacy shape:

```json
{
  "tailoredResume": "<html>...</html>",
  "fields": { "NAME": "...", "SKILLS": "..." }
}
```

6. Frontend renders tailored output in `/results`.
7. PDF endpoint rebuilds template and returns binary PDF.

## 6) End-to-End Job Discovery Workflow

1. Frontend sends:

```json
{
  "fields": {},
  "resumeText": "..."
}
```

to `POST /api/jobs/search`.

2. Jobs service extracts role, skills, and experience level from resume data.
3. Backend reads the Apify dataset URL from `APIFY_JOBS_DATASET_URL`.
4. Jobs are fetched in paged batches using `offset` and `limit`.
5. Results are normalized, deduplicated by URL, and scored against the resume profile.
6. The backend returns a paged response with `jobs` and `meta.hasMore`.
7. Frontend renders the first 10 jobs inline and loads more on demand.

```json
{
  "success": true,
  "data": {
    "jobs": [
      {
        "title": "...",
        "company": "...",
        "location": "...",
        "matchScore": 0.87,
        "reason": "...",
        "url": "..."
      }
    ],
    "meta": {}
  },
  "error": null
}
```

## 7) Reliability and Performance Features

- Centralized error middleware with structured payloads.
- Legacy error compatibility retained for existing resume endpoints.
- Request logging with request IDs.
- Rate limiting on API routes.
- Timeout protection for external calls.
- Exponential backoff retry for Gemini and SERP network failures.
- Cache abstraction with Redis-first mode and in-memory fallback.
- Cron-based jobs cache warmup (`node-cron`).

## 8) API Endpoints

### `GET /api/test`

Health check.

### `POST /api/tailor-resume`

Resume tailoring. Legacy response shape preserved.

### `POST /api/download-resume-pdf`

PDF generation. Returns binary PDF.

### `POST /api/jobs/search`

AI job discovery and ranking with standardized response envelope.

## 9) Frontend Routes

- `/` resume upload and tailoring
- `/results` tailored resume view
- `/jobs` job discovery cards, match badges, filters, bookmarking
- `/about`, `/contact`

## 10) Environment Configuration

Backend `backend/.env`:

```env
GEMINI_API_KEY=your_gemini_api_key
APIFY_JOBS_DATASET_URL=https://api.apify.com/v2/datasets/your-dataset-id/items?signature=your_signature
JOBS_PAGE_SIZE=10

PORT=5000
NODE_ENV=development
LOG_LEVEL=info
REQUEST_TIMEOUT_MS=120000
JOBS_CACHE_TTL_MS=300000

# Optional Redis (fallback is in-memory cache)
REDIS_URL=redis://localhost:6379

# Cron cache warmup
JOBS_REFRESH_ENABLED=true
JOBS_REFRESH_CRON=*/30 * * * *
```

If Google reports `API_KEY_INVALID`, replace `GEMINI_API_KEY` in `backend/.env` with an active Gemini API key and restart the backend. The VS Code debugger configuration reads the same file.

Frontend `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
```

## 11) Run and Build

From repository root:

```bash
npm run install:all
npm start
```

Frontend build check:

```bash
cd frontend
npm run build
```

## 12) Docker

Production:

```bash
docker-compose up --build -d
```

Development:

```bash
docker-compose -f docker-compose.dev.yml up --build
```

## 13) Migration Note

The backend has been refactored into modular architecture without changing the existing resume API output contract. Existing frontend resume behavior remains compatible.

## License

MIT
