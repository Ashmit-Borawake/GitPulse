# GitPulse — Project Structure Reference

> **Document status:** Current state as of the full RAG Q&A pipeline + file-filtering system (Phase 6 complete).
> This document describes what **actually exists** in the repository right now.
> It will need to be updated when new phases (Q&A answer display, file-reference panel, credits system, etc.) are implemented.

---

## Table of Contents

1. [Folder Tree](#1-folder-tree)
2. [Folder Responsibilities](#2-folder-responsibilities)
3. [Important Files](#3-important-files)
4. [Architecture Overview](#4-architecture-overview)
5. [Technology Stack](#5-technology-stack)
6. [UI Architecture](#6-ui-architecture)
7. [Authentication — Current Status](#7-authentication--current-status)
8. [Database — Current Status](#8-database--current-status)
9. [Configuration Files](#9-configuration-files)
10. [Environment Variables](#10-environment-variables)
11. [Planned Next Steps](#11-planned-next-steps)

---

## 1. Folder Tree

The following tree reflects the **actual repository contents** at this point in development.
Generated files (`.next/`, `node_modules/`, `tsconfig.tsbuildinfo`) are omitted for clarity.

```text
GitPulse/                          ← Monorepo root
│
├── Documents/                     ← Project documentation (not deployed)
│   ├── 01_PROJECT_BLUEPRINT.md
│   ├── 02_UI_DESIGN_SYSTEM.md
│   ├── 03_PAGE_IMPLEMENTATION.md
│   ├── 04_BACKEND_AND_RAG.md
│   ├── BETTER_AUTH_FLOW.md
│   ├── GITPULSE_PROJECT_STRUCTURE.md
│   ├── PROJECT_SUMMARY.md         ← High-level project overview & viva Q&A
│   ├── notes.txt
│   └── WhatCopilotCanntDo.txt
│
├── README.md                      ← Root-level placeholder README
│
└── gitpulse/                      ← Next.js application root
    │
    ├── prisma/
    │   └── schema.prisma          ← Prisma schema (PostgreSQL with auth, Project, Commit, and vector embeddings)
    │
    ├── public/
    │   └── GitPulseLogo.png       ← App logo & favicon
    │
    ├── src/
    │   ├── env.js                 ← Validated environment variable schema
    │   ├── middleware.ts          ← Injects x-pathname header for /join/:path* invite redirects
    │   │
    │   ├── app/                   ← Next.js App Router
    │   │   ├── layout.tsx         ← Root layout (fonts, providers)
    │   │   ├── page.tsx           ← Home page (placeholder)
    │   │   │
    │   │   ├── auth/              ← Authentication pages
    │   │   │   ├── login/
    │   │   │   │   └── page.tsx   ← Login UI (Connected to authClient)
    │   │   │   └── signup/
    │   │   │       └── page.tsx   ← Signup UI (Connected to authClient)
    │   │   │
    │   │   ├── (protected)/       ← Protected area layout group
    │   │   │   ├── layout.tsx     ← Dashboard layout (AppSidebar + SearchBar + UserButton) + Session check
    │   │   │   ├── Analytics/
    │   │   │   │   └── page.tsx   ← Analytics placeholder page
    │   │   │   ├── billing/
    │   │   │   │   └── page.tsx   ← Billing placeholder page
    │   │   │   ├── join/
    │   │   │   │   └── [projectId]/
    │   │   │   │       └── page.tsx ← Invite handler: adds UserToProject membership & redirects to dashboard
    │   │   │   ├── profile/
    │   │   │   │   └── page.tsx   ← User profile page (avatar upload/remove, name edit, stats)
    │   │   │   ├── QA/
    │   │   │   │   └── page.tsx   ← Q&A page: AskQuestionCard + saved questions list + slide-over Sheet viewer
    │   │   │   ├── dashboard/
    │   │   │   │   ├── page.tsx              ← Dashboard main page (3-card row + CommitLog)
    │   │   │   │   ├── analytics-card.tsx    ← Dashboard Analytics pulse card (Merged/Open PRs, Total Commits)
    │   │   │   │   ├── archive-button.tsx    ← Archive project button with confirmation dialog
    │   │   │   │   ├── commit-log.tsx        ← UI component displaying AI summarized commits + sync status/retry
    │   │   │   │   ├── invite-button.tsx     ← Shareable /join/[projectId] invite modal with Copy Link button
    │   │   │   │   ├── saved-questions-card.tsx ← Dashboard Q&A History card linking to /QA
    │   │   │   │   ├── team-members.tsx      ← Team Members modal (Owner/You badges + invite trigger)
    │   │   │   │   ├── ask-question-card.tsx ← Q&A card: locks behind indexing progress ring, POSTs to /api/Q&A
    │   │   │   │   │                            with AbortController, streams answer, save-confirm dialog on close
    │   │   │   │   └── code-references.tsx   ← Component to display file references using Tabs
    │   │   │   └── create-project/
    │   │   │       └── page.tsx   ← Create project UI form
    │   │   │
    │   │   └── api/
    │   │       ├── auth/[...all]/route.ts  ← Better Auth Next.js API handler
    │   │       ├── profile/
    │   │       │   ├── route.ts            ← GET & PATCH user profile + binary avatar upload
    │   │       │   └── image/route.ts      ← GET & DELETE binary profile image in PostgreSQL
    │   │       ├── project/
    │   │       │   ├── route.ts            ← Project creation (POST), listing & team members (GET), rename/archive (PATCH);
    │   │       │   │                          triggers pollCommits & indexGithubRepo in background
    │   │       │   └── status/route.ts     ← GET ?projectId — live indexing & commit sync status
    │   │       ├── commits/route.ts        ← GET ?projectId — lists commits with ownership check
    │   │       ├── Q&A/route.ts            ← RAG Q&A API: validates request, calls gemini.ts,
    │   │       │                              returns streaming Response + X-File-References header
    │   │       ├── QuesSave/route.ts       ← GET ?projectId & POST — fetches/persists saved Q&A pairs
    │   │       └── References_code/route.ts ← GET ?projectId & filePath — reconstructs full file from embedding chunks
    │   │
    │   ├── components/
    │   │   ├── appsidebar.tsx     ← Dashboard Sidebar (logo, nav, project rename, bottom profile footer)
    │   │   ├── search-bar.tsx     ← Context-aware Command search (projects or saved Q&A)
    │   │   ├── user-button.tsx    ← User profile / Logout component
    │   │   ├── providers.tsx      ← Client providers (React Query)
    │   │   └── ui/                ← shadcn / Base UI component library
    │   │       ├── button.tsx
    │   │       ├── card.tsx
    │   │       ├── checkbox.tsx
    │   │       ├── command.tsx    ← Command palette (cmdk) used by search-bar.tsx
    │   │       ├── dialog.tsx     ← Dialog modal (used by ask-question-card.tsx)
    │   │       ├── input.tsx
    │   │       ├── input-group.tsx ← Input group primitives used by command.tsx
    │   │       ├── label.tsx
    │   │       ├── separator.tsx
    │   │       ├── sheet.tsx      ← Sheet / drawer (used by AppSidebar)
    │   │       ├── sidebar.tsx    ← shadcn Sidebar primitives
    │   │       ├── skeleton.tsx   ← Loading skeleton placeholder
    │   │       ├── tabs.tsx       ← Base UI tabs component
    │   │       ├── textarea.tsx   ← Textarea input (used by ask-question-card.tsx)
    │   │       └── tooltip.tsx    ← Tooltip primitives
    │   │
    │   ├── hooks/
    │   │   ├── use-mobile.ts      ← shadcn mobile hook
    │   │   ├── use-project.ts     ← React Query hook for projects
    │   │   └── use-refetch.ts     ← React Query invalidation hook
    │   │
    │   ├── lib/
    │   │   ├── utils.ts           ← cn() utility (clsx + tailwind-merge)
    │   │   ├── auth.ts            ← Better Auth server instance
    │   │   ├── auth-client.ts     ← Better Auth React client instance
    │   │   ├── github.ts          ← Octokit integration for fetching unprocessed commits & diffs
    │   │   ├── github-loader.ts   ← LangChain document loader (with default branch detection),
    │   │   │                        hybrid file-filtering, chunking, and RAG indexing orchestration
    │   │   ├── project-status.ts  ← In-memory runtime status for indexing & commit sync + error formatters
    │   │   └── gemini.ts          ← Google GenAI integration (diff budgeting/summarization, Embeddings, RAG Q&A)
    │   │
    │   ├── server/
    │   │   └── db.ts              ← Prisma client singleton
    │   │
    │   └── styles/
    │       └── globals.css        ← Global styles + design tokens
    │
    ├── .env                       ← Local secrets (gitignored)
    ├── .env.example               ← Env template (committed, no secrets)
    ├── .gitignore
    ├── components.json            ← shadcn CLI configuration
    ├── eslint.config.js
    ├── next.config.js
    ├── next-env.d.ts              ← Auto-generated Next.js types (do not edit)
    ├── package.json
    ├── postcss.config.js
    ├── prettier.config.js
    ├── start-database.sh          ← Docker helper script for local PostgreSQL
    └── tsconfig.json
```

---

## 2. Folder Responsibilities

### `Documents/`
Project documentation files — design system, blueprints, screenshots, and animation specs. These are reference documents only and are never deployed or imported by the application.

---

### `gitpulse/`
The Next.js application. Everything inside here is the actual codebase.

---

### `prisma/`
Holds the Prisma ORM schema. Configured for PostgreSQL and contains the Better Auth models (`user`, `session`, `account`, `verification`) as well as GitPulse models (`Project`, `Commit`, `SourceCodeEmbedding`, `Question`). The `User` model includes `credits` (Int, default 150), `firstName` (String?), `lastName` (String?), `profileImage` (Bytes?), and `profileImageType` (String?) fields. The Prisma client is generated into `node_modules/@prisma/client` during `postinstall`.

---

### `public/`
Static assets served directly by Next.js at the root URL. Currently contains `GitPulseLogo.png` (used as the app logo and favicon).

---

### `src/app/`
Next.js **App Router** directory. Every folder with a `page.tsx` inside it becomes a route.

| Subfolder | Route | Status |
|-----------|-------|--------|
| `app/` root | `/` | Placeholder page |
| `app/auth/login/` | `/auth/login` | ✅ Fully functional (Email + OAuth) |
| `app/auth/signup/` | `/auth/signup` | ✅ Fully functional (Email + password) |
| `app/(protected)/` | `/QA`, `/create-project`, `/join/[projectId]` | ✅ Protected layout group with Sidebar (`/QA` shows AskQuestionCard + saved Q&A Sheet; `/join/[projectId]` handles project invites) |
| `app/(protected)/dashboard/` | `/dashboard` | ✅ Dashboard with Commit Log + Ask Question card |
| `app/api/auth/[...all]/` | `/api/auth/*` | ✅ Better Auth API handler active |
| `app/api/project/` | `/api/project` | ✅ POST: create project + background commit sync & RAG indexing; GET: list active projects or team members (`?projectId`); PATCH: rename or archive project (`deletedAt`) |
| `app/api/project/status/` | `/api/project/status` | ✅ GET ?projectId — live indexing & commit sync progress (with DB fallback) |
| `app/api/commits/` | `/api/commits` | ✅ GET ?projectId — lists commits with membership ownership check |
| `app/api/Q&A/` | `/api/Q&A` | ✅ RAG Q&A API — validates request, calls `gemini.ts`, returns streaming text body + `X-File-References` header |
| `app/api/QuesSave/` | `/api/QuesSave` | ✅ GET ?projectId & POST — fetches and saves Q&A pairs + file references with membership & duplicate checks |
| `app/api/References_code/` | `/api/References_code` | ✅ GET ?projectId & filePath — returns reconstructed file from chunks |

---

### `src/app/auth/`
Contains the authentication UI pages (`login`, `signup`). They are fully connected to `authClient` and redirect to protected pages upon successful authentication.

---

### `src/components/`
Holds shared application components (like `AppSidebar` and `UserButton`).
The `ui/` subfolder holds all **shadcn** component files built on top of **Base UI**.

---

### `src/lib/`
Utility functions and singleton instances shared across the application.
- `utils.ts` — UI styling utilities.
- `auth.ts` — **Server-side** Better Auth configuration and instance.
- `auth-client.ts` — **Client-side** Better Auth configuration and instance.
- `github.ts` — Octokit integration for fetching and processing repository commits. Key internals:
  - `getCommitHashes()` — fetches the top-10 most recent commits via Octokit.
  - `filterUnprocessedCommits()` — filters out commits already in the DB.
  - `fetchCommitDiff()` — fetches raw `.diff` for a single commit via Octokit (`repos.getCommit` with `mediaType: { format: "diff" }`).
  - `pollCommits()` — top-level orchestrator guarded by an `inFlightPolls` Map to prevent duplicate concurrent runs per project. Fetches diffs via `Promise.allSettled`, summarizes sequentially in batches of 2 commits (`aiSummariseCommits`), and saves each batch via `db.commit.createMany({ skipDuplicates: true })`.
- `github-loader.ts` — LangChain document loading, **hybrid file-filtering system**, chunking, and RAG indexing orchestration. Delegates all Gemini API calls (embedding + 429/503 handling) to `gemini.ts`. Key internals:
  - `KNOWN_SOURCE_EXTENSIONS` — allowlist of ~40 source/config/doc extensions always indexed.
  - `KNOWN_BINARY_EXTENSIONS` — blocklist of binary extensions (images, fonts, audio, video, archives) always excluded.
  - `INDEXABLE_JSON_FILENAMES` — whitelist of specific JSON config filenames (`package.json`, `tsconfig.json`, etc.); all other `.json` files are excluded to prevent Lottie/data JSON from polluting the corpus.
  - `ASSET_PATH_SEGMENTS` — directory path segments (`/assets/`, `/static/`, `/images/`, etc.) that trigger exclusion before any extension check.
  - `looksLikeText()` — binary-detection heuristic for files with unknown extensions (samples first 4096 chars, excludes if >1% control/NUL chars).
  - `shouldIndexFile()` — hybrid 6-rule decision function implementing KNOWN GOOD / KNOWN BAD / UNKNOWN TEXT FALLBACK policy.
  - `loadGithubRepo()` — auto-detects `default_branch` via Octokit and runs `GithubRepoLoader` with comprehensive `ignoreFiles` + `ignorePaths` (first-pass load-time filter).
  - `generateEmbeddings()` — post-load filter → chunking (1500 chars, 150 overlap, MAX_EMBED_BATCH_SIZE=50) → pathological-file safeguard (>150 chunks/file → skip) → embedding batches with progress callbacks → `EmbeddingRecord[]`.
  - `indexGithubRepo()` — top-level orchestrator: load → embed → insert into `SourceCodeEmbedding` via Prisma + `$executeRaw` for the vector column while updating `project-status.ts`.
- `project-status.ts` — In-memory `ProjectRuntimeStatus` store tracking `indexing` stages (`loading_repo`, `chunking`, `embedding`, `saving`, `ready`, `empty`, `failed`) and `commits` sync state (`idle`, `syncing`, `completed`, `failed`), plus `formatCommitSyncError()` and `isGeminiQuotaExhaustedError()`.
- `gemini.ts` — Google GenAI integration. Contains:
  - `aiSummariseCommits()` — sequential 1–2 commit batch summarization via `gemini-3.5-flash-lite` with file-level diff filtering, a 200K token (`500K` char) diff budget, remaining-budget redistribution, and 60/40 head/tail truncation, protected by the Generative Key Pool.
  - `generateEmbedding()` — **6-key** round-robin embedding via `gemini-embedding-2` (`GEMINI_API_KEY_1` – `GEMINI_API_KEY_6`) with transparent 429 key rotation and 503 exponential backoff. Refined `isRateLimitError()` helper correctly distinguishes genuine quota 429s from auth failures and policy violations.
  - `retrieveRelevantCode()` *(private)* — formats the query text as `task: code retrieval | query: <question>`, embeds it, and runs a pgvector cosine-similarity search against `SourceCodeEmbedding.embedding` with a `0.5` threshold, `projectId` isolation, ordered DESC, limited to 10 results.
  - `buildCodeContext()` *(private)* — assembles retrieved chunks into a `source: / code content:` context string for the Gemini prompt.
  - `askQuestionWithContext()` *(exported)* — full RAG orchestrator. Uses the Generative Key Pool to stream the Gemini answer. Returns `{ stream: ReadableStream<Uint8Array>, filesReferences: FileReference[] }`. The stream is a native `ReadableStream` wrapping the `@google/genai` async iterable. File references contain only metadata — no source code, bypassing HTTP header limits.
  - `executeWithGenerationFailover()` *(private)* — dedicated generative helper employing round-robin selection, 429 quota failover, 65-second cooldowns (`COOLDOWN_MS = 65_000`), and 503 retry tracking (`GENERATION_503_MAX_RETRIES = 2`) with `AbortSignal` support.

---

### `src/server/`
All server-side code that **must not run in the browser**.
- `db.ts` — Prisma client singleton (instantiated once per server process, reused in dev to avoid connection pooling issues). Also used by Better Auth via the `prismaAdapter`.

---

### `src/styles/`
Contains `globals.css` — the single global stylesheet. This is where Tailwind CSS is imported and the design token system lives.

---

## 3. Important Files

### Application files

| File | Purpose |
|------|---------|
| `src/app/layout.tsx` | Root Next.js layout. Loads Geist and Space Grotesk fonts via `next/font/google`. |
| `src/app/(protected)/layout.tsx` | Protected dashboard layout containing Sidebar and Session check. |
| `src/components/providers.tsx` | TanStack React Query global provider wrapper. |
| `src/app/(protected)/create-project/page.tsx` | UI for creating a new project with form integration. |
| `src/app/(protected)/QA/page.tsx` | Q&A page: renders `AskQuestionCard`, fetches saved questions via React Query (`['questions', projectId]`), and opens a right-side `Sheet` (auto-scrolled to top) with Markdown answer + `CodeReferences`. |
| `src/app/(protected)/dashboard/ask-question-card.tsx` | Q&A card: locks behind indexing progress ring via `/api/project/status`, POSTs to `/api/Q&A` with abort support, reads `X-File-References` header, streams body, handles `429` quota errors, and saves answers via `POST /api/QuesSave`. |
| `src/app/(protected)/dashboard/archive-button.tsx` | Archive button with confirmation dialog calling `PATCH /api/project`. |
| `src/app/(protected)/dashboard/invite-button.tsx` | Shareable `/join/[projectId]` invite dialog with click-to-copy input and Copy Link button. |
| `src/app/(protected)/dashboard/team-members.tsx` | Team Members dialog fetching `GET /api/project?projectId=...` with Owner/You badges and controlled `InviteButton` trigger. |
| `src/app/(protected)/join/[projectId]/page.tsx` | Server page that adds the authenticated user to `UserToProject` and redirects to `/dashboard?projectId=...`. |
| `src/middleware.ts` | Forwards `x-pathname` header on `/join/:path*` so `(protected)/layout.tsx` preserves `callbackUrl` during auth redirects. |
| `src/app/api/auth/[...all]/route.ts` | The Better Auth API route handler. Automatically manages all auth requests. |
| `src/app/api/project/route.ts` | POST: creates project and triggers `pollCommits` + `indexGithubRepo` in background. GET: lists active projects or team members (`?projectId`). PATCH: renames or archives project (`deletedAt`). |
| `src/app/api/project/status/route.ts` | GET `?projectId` — returns live indexing & commit sync status from `project-status.ts` (with DB fallback). |
| `src/app/api/commits/route.ts` | GET `?projectId` — verifies project membership, optionally polls new commits, returns sorted commit list. |
| `src/env.js` | Type-safe environment variable validation using `@t3-oss/env-nextjs` and Zod. |
| `src/server/db.ts` | Exports the `db` Prisma client singleton. |
| `src/lib/auth.ts` | Better Auth server configuration. |
| `src/lib/auth-client.ts` | Better Auth React client. |

### Prisma & database

| File | Purpose |
|------|---------|
| `prisma/schema.prisma` | Defines the database schema. Contains auth models + `Project`, `UserToProject`, `Commit`, and `SourceCodeEmbedding` with `pgvector`. `User` model extended with `credits` (Int, default 150), `firstName` (String?), `lastName` (String?). `Commit` model has `@@unique([projectId, commitHash])` to prevent duplicate records. |

---

## 4. Architecture Overview

```text
Browser / Client
       │
       ├── authClient (src/lib/auth-client.ts)
       │       │
       │       ▼ (HTTP)
       │   Better Auth API (src/app/api/auth/[...all]/route.ts)
       │
       ├── Project Creation (src/app/(protected)/create-project/page.tsx)
       │       │
       │       ▼ (HTTP)
       │   Project API (src/app/api/project/route.ts)
       │       │
       │       ├── Async → Octokit + Gemini API (pollCommits)
       │       └── Async → LangChain + Gemini Embedding Pool (indexGithubRepo)
       │                        │
       │                        ├── GithubRepoLoader (ignoreFiles + ignorePaths — first-pass filter)
       │                        ├── shouldIndexFile() (hybrid 6-rule post-load filter)
       │                        ├── RecursiveCharacterTextSplitter (1500 chars / 150 overlap)
       │                        ├── Pathological-file safeguard (>150 chunks/file → skip)
       │                        ▼
       │                   gemini.ts — 6-Key Pool (GEMINI_API_KEY_1–GEMINI_API_KEY_6)
       │                        │  429 quota → isRateLimitError() → rotate key
       │                        │  503 → exponential backoff → rotate key
       │                        ▼
       │                   Gemini Embedding API (gemini-embedding-2, 768-d)
       │                        ▼
       │                   PostgreSQL SourceCodeEmbedding (Prisma + $executeRaw)
       │
       ├── Ask Question (dashboard/ask-question-card.tsx)
       │       │
       │       ▼ POST { question, projectId }
       │   Q&A API (src/app/api/Q&A/route.ts)
       │       │ validate → askQuestionWithContext()
       │       │
       │       ▼ (gemini.ts)
       │   Query Embedding → pgvector similarity search
       │       │ threshold > 0.5 | order DESC | limit 10 | projectId isolation
       │       ▼
       │   Top-10 source-code chunks
       │       │ ├──→ FileReference[] (fileName, filePath, chunkIndex, similarity)
       │       └──→ Context string → Gemini 3.5 Flash Lite (generateContentStream)
       │                               ▼
       │                    Response body: ReadableStream (text/plain)
       │                    Response header: X-File-References (JSON)
       │                               ▼
       │   ask-question-card.tsx reads header → setFilesReferences()
       │   ask-question-card.tsx reads stream → setAnswer()
       │
       ▼ (Prisma)
   Prisma Client (src/server/db.ts)
       │
       ▼
   PostgreSQL Database (with pgvector)
```

---

## 5. Technology Stack

### Authentication: Better Auth
GitPulse uses [Better Auth](https://better-auth.com/) for authentication. It manages user sessions using **HTTP-only cookies** and database session tables.

### Next.js 15 (App Router)
The full-stack React framework. Handles routing, server-side rendering, API routes, and static asset serving.

### React 19
The UI library. Next.js renders React components on the server (RSC) and hydrates them in the browser.

### Tailwind CSS v4
Utility-first CSS framework. Configured via `postcss.config.js`.

### TanStack React Query
Used for client-side data fetching, caching, and state synchronization (e.g., fetching user projects).

### shadcn / Base UI
Accessible UI components copied directly into `src/components/ui/`. Current components: `button`, `card`, `checkbox`, `dialog`, `input`, `label`, `separator`, `sheet`, `sidebar`, `skeleton`, `textarea`, `tooltip`.

### AI & Integrations
- **Google GenAI (`@google/genai`)**: Used for commit summarization and RAG Q&A (`gemini-3.5-flash-lite`) and 768-dimensional vector embeddings (`gemini-embedding-2`). Embedding calls use a **multi-key embedding pool** (up to 10 keys, 6 configured: `GEMINI_API_KEY_1` – `GEMINI_API_KEY_6`) with round-robin rotation and transparent 429/503 error handling. A **separate Generative Pool** is used by both `aiSummariseCommits` and `askQuestionWithContext` with round-robin load balancing, 429 failover, 65-second cooldowns (`COOLDOWN_MS = 65_000`), and 503 retries (`GENERATION_503_MAX_RETRIES = 2`) — all handled by `executeWithGenerationFailover()`. The `isRateLimitError()` helper ensures only genuine quota 429s trigger rotation.
- **LangChain (`@langchain/community`)**: Used for robust repository loading (`GithubRepoLoader`) and intelligent chunking (`RecursiveCharacterTextSplitter`).
- **Octokit (`octokit`)**: Used to interact directly with the GitHub API for fetching commits and diffs.

### Prisma 6 & PostgreSQL (pgvector)
ORM for PostgreSQL. The schema lives in `prisma/schema.prisma`. Uses `pgvector` for storing and querying AI embeddings.

---

## 6. UI Architecture

```text
src/styles/globals.css
       │
       ├── Tailwind CSS v4 imports
       ├── shadcn base theme variables (--background, --foreground, --primary, etc.)
       └── GitPulse Design System tokens (--gp-bg-base, --gp-text-primary, etc.)
```

> **Design System priority rule:** The GitPulse Design System (`--gp-*` tokens) and `Space Grotesk` global font takes priority over default shadcn styling for custom page layouts.

---

## 7. Authentication — Current Status

Authentication is **fully implemented and active** using Better Auth.

| Feature | Status | Implementation Details |
|---------|--------|------------------------|
| Email/Password Login | ✅ Active | Uses `authClient.signIn.email()` |
| Email/Password Signup | ✅ Active | Uses `authClient.signUp.email()` |
| Google OAuth | ✅ Active | Uses `authClient.signIn.social({ provider: "google" })` |
| GitHub OAuth | ✅ Active | Uses `authClient.signIn.social({ provider: "github" })` |
| Protected Routes | ✅ Active | `(protected)` layout uses `auth.api.getSession()` |
| Logout | ✅ Active | `<UserButton>` calls `authClient.signOut()` |

---

## 8. Database — Current Status

The database contains the core Better Auth models + standard GitPulse models:

- `User`, `Session`, `Account`, `Verification` — Better Auth internal tables
- `User` — Extended with `credits` (Int, default 150), `firstName` (String?), `lastName` (String?), `profileImage` (Bytes?), `profileImageType` (String?)
- `Project` — Custom GitPulse table for workspace projects (stores optional `githubToken` for private repo access and `deletedAt` for soft-delete archiving)
- `UserToProject` — Many-to-many junction table linking Users to Projects
- `Commit` — Stores individual Git commits with AI-generated summaries. Has `@@unique([projectId, commitHash])` to prevent duplicate insertions.
- `SourceCodeEmbedding` — Stores chunked repository code, `fileName`, `filePath`, `chunkIndex`, and `768`-dimensional pgvector embeddings. Has `onDelete: Cascade` from `Project`.
- `Question` — Stores saved Q&A pairs (`question`, `answer`, `filesReferences Json?`) linked to `Project` and `User`.

---

## 9. Configuration Files

See section 3 for details. The `dev` script in `package.json` is explicitly pinned to port 3001.

---

## 10. Environment Variables

The following environment variables are used at runtime. Variables marked ✅ are strictly validated by `src/env.js`. Gemini keys are accessed directly via `process.env` inside `gemini.ts` and are **not** in the Zod schema.

| Variable | Validated | Purpose |
|----------|-----------|--------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string (pooled). |
| `DIRECT_URL` | ✅ | PostgreSQL connection string for migrations (unpooled). |
| `BETTER_AUTH_SECRET` | ✅ | High-entropy secret for encrypting cookies. |
| `BETTER_AUTH_URL` | ✅ | Base URL of the application. |
| `GOOGLE_CLIENT_ID/SECRET` | ✅ | OAuth credentials for Google Sign-In. |
| `GITHUB_CLIENT_ID/SECRET` | ✅ | OAuth credentials for GitHub Sign-In. |
| `GITHUB_TOKEN` | — | Optional GitHub PAT for loading private repos / raising API rate limits. |
| `GEMINI_API_KEY_1` … `GEMINI_API_KEY_6` | — | Shared across both pools. **Embedding pool** uses all 6 keys with round-robin + 429/503 handling. **Generative pool** also uses all 6 keys for commit summarization and Q&A streaming with round-robin, 429 failover, smart cooldowns, and 503 retries via `executeWithGenerationFailover()`. Each key is from a separate GCP project with independent quotas. |
| `GEMINI_API_KEY` | — | Legacy single-key fallback. Used by both pools if no numbered keys are configured. |

---

## 11. Planned Next Steps

1. **Dashboard Data Integration** — ✅ Connect the `/create-project` form to a REST endpoint to insert into the `Project` database model.
2. **AI Commit Summarization** — ✅ End-to-end flow using Octokit + `gemini-3.5-flash-lite` to automatically index and summarize new project commits.
3. **Repository Vector Search (RAG)** — ✅ `indexGithubRepo` using LangChain to chunk and embed source code into `SourceCodeEmbedding` via pgvector.
4. **Gemini Embedding Key Rotation** — ✅ Multi-key (`GEMINI_API_KEY_1`–`GEMINI_API_KEY_10`, 6 configured) round-robin embedding pool in `gemini.ts` eliminating 429 TPM quota errors on large repos. Refined `isRateLimitError()` distinguishes genuine quota 429s from auth failures and policy violations. A **separate Generative Pool** with `executeWithGenerationFailover()` protects commit summarization and Q&A streaming with round-robin load balancing, 429 failover, 65-second cooldowns (`COOLDOWN_MS = 65_000`), and 503 retries (`GENERATION_503_MAX_RETRIES = 2`).
5. **File Filtering System** — ✅ Hybrid 6-rule `shouldIndexFile()` in `github-loader.ts`: extension allowlist (`KNOWN_SOURCE_EXTENSIONS`), binary blocklist (`KNOWN_BINARY_EXTENSIONS`), JSON special-casing (`INDEXABLE_JSON_FILENAMES`), asset-path segment exclusion, and binary-detection heuristic for unknown extensions.
6. **Q&A Backend (RAG retrieval + streaming)** — ✅ `POST /api/Q&A` validates request, calls `askQuestionWithContext()` in `gemini.ts`, which embeds the query, retrieves top-10 source-code chunks from pgvector, builds a grounded context, and streams the `gemini-3.5-flash-lite` answer as a native `ReadableStream`. File references are returned in the `X-File-References` response header.
7. **Ask Question UI (Frontend card)** — ✅ `ask-question-card.tsx` sends question + projectId to `/api/Q&A`, reads `X-File-References` header, consumes the streaming body via `getReader()` / `TextDecoder`, and stores the answer in state. Dialog opens on submit. Toasts show loading / success / error feedback.
8. **Pipeline Logging** — ✅ Detailed `[GitHub Loader]`, `[Filter]`, `[Chunking]`, `[Embedding]`, `[Database]`, `[API QA]`, `[Gemini Q&A]` console logs throughout the entire pipeline. Prisma query logs silenced to reduce noise.
9. **Q&A Answer Display** — ✅ Render the streamed `answer` inside the Dialog with Markdown rendering. Display retrieved `filesReferences` as a file-reference panel using Tabs to fetch and show source code.
10. **Saved Q&A History & `/QA` Page** — ✅ Added the `Question` Prisma model, `GET/POST /api/QuesSave` with membership & duplicate checks, the **Save Answer** button in `AskQuestionCard`, `useRefetch()` invalidating `['questions']`, and `/QA` displaying saved questions in a right-side `Sheet` (with auto scroll-to-top).
11. **Credits System** — `User.credits` field is in the schema (default 150); deduction logic and UI display not yet implemented.
12. **Dashboard Overview UI** — Expand dashboard data sections (Commit log and Ask Question card are complete; more sections to follow).
