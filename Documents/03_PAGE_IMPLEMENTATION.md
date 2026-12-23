# 03 — GitPulse Page Implementation

> **Document Status:** Reflects currently implemented routes, pages, and frontend components.
> This document is the frontend implementation reference. Visual design specification belongs in `02_UI_DESIGN_SYSTEM.md`. Backend implementation details belong in `04_BACKEND_AND_RAG.md`.

---

## Table of Contents

1. [Document Status](#1-document-status)
2. [Application Route Overview](#2-application-route-overview)
3. [Root Application Structure](#3-root-application-structure)
4. [Authentication Pages](#4-authentication-pages)
5. [Protected Application Shell](#5-protected-application-shell)
6. [Dashboard](#6-dashboard)
7. [Ask Question Feature](#7-ask-question-feature)
8. [Create Project Page](#8-create-project-page)
9. [Commit Log](#9-commit-log)
10. [Sidebar and Shared Components](#10-sidebar-and-shared-components)
11. [Frontend-to-API Integration](#11-frontend-to-api-integration)
12. [Client-Side Data Flow](#12-client-side-data-flow)
13. [Loading and Error Handling](#13-loading-and-error-handling)
14. [Current Page Implementation Status](#14-current-page-implementation-status)
15. [Known Future Frontend Work](#15-known-future-frontend-work)

---

## 1. Document Status

This document describes the **currently implemented** routes, pages, components, and frontend behavior.

It does **not** cover visual design (colors, typography, animations) — that is `02_UI_DESIGN_SYSTEM.md`.

It does **not** cover backend internals — that is `04_BACKEND_AND_RAG.md`.

---

## 2. Application Route Overview

| Route | File | Access | Purpose | Status |
|---|---|---|---|---|
| `/` | `src/app/page.tsx` | Public | Home/landing page | ✅ Placeholder page |
| `/auth/login` | `src/app/auth/login/page.tsx` | Public | User login | ✅ Implemented |
| `/auth/signup` | `src/app/auth/signup/page.tsx` | Public | User registration | ✅ Implemented |
| `/dashboard` | `src/app/(protected)/dashboard/page.tsx` | Protected | Main dashboard with Team Members, Invite Members, Archive, Ask Question, Q&A History, Analytics & Commit Log | ✅ Implemented |
| `/join/[projectId]` | `src/app/(protected)/join/[projectId]/page.tsx` | Protected | Accepts project invite links, adds `UserToProject` membership, and redirects to `/dashboard?projectId=...` | ✅ Implemented |
| `/create-project` | `src/app/(protected)/create-project/page.tsx` | Protected | Link a new GitHub repository | ✅ Implemented |
| `/QA` | `src/app/(protected)/QA/page.tsx` | Protected | Ask questions + browse/search saved Q&A history in a slide-over sheet | ✅ Implemented |
| `/profile` | `src/app/(protected)/profile/page.tsx` | Protected | User profile: avatar upload/remove, name editing, credits/history/projects links | ✅ Implemented |
| `/Analytics` | `src/app/(protected)/Analytics/page.tsx` | Protected | Analytics page | ✅ Placeholder (`To be implemented`) |
| `/billing` | `src/app/(protected)/billing/page.tsx` | Protected | Billing page | ✅ Placeholder (`To be implemented`) |
| `/api/auth/[...all]` | `src/app/api/auth/[...all]/route.ts` | — | Better Auth API handler | ✅ Implemented |
| `/api/project` | `src/app/api/project/route.ts` | Auth required | Create/list/rename/archive projects & fetch team members via `?projectId` (`POST`, `GET`, `PATCH`) | ✅ Implemented |
| `/api/project/status` | `src/app/api/project/status/route.ts` | Auth required | Live indexing & commit sync status (`GET`) | ✅ Implemented |
| `/api/profile` | `src/app/api/profile/route.ts` | Auth required | Fetch/update user profile & binary avatar (`GET`, `PATCH`) | ✅ Implemented |
| `/api/profile/image` | `src/app/api/profile/image/route.ts` | Auth required | Stream/delete binary profile image from PostgreSQL (`GET`, `DELETE`) | ✅ Implemented |
| `/api/commits` | `src/app/api/commits/route.ts` | Auth required | Fetch commits for a project | ✅ Implemented |
| `/api/Q&A` | `src/app/api/Q&A/route.ts` | Auth not checked (projectId validates scope) | RAG Q&A streaming endpoint | ✅ Implemented |
| `/api/QuesSave` | `src/app/api/QuesSave/route.ts` | Auth required | Fetch saved questions (GET) / Save Q&A pair (POST) | ✅ Implemented |
| `/api/References_code` | `src/app/api/References_code/route.ts` | Auth required | Fetch reconstructed source code for a file | ✅ Implemented |

---

## 3. Root Application Structure

### `src/app/layout.tsx`

Root Next.js layout. Applies globally to every page.

- Loads **Space Grotesk** (weights 300–700, via `Space_Grotesk` from `next/font/google`) and **Geist** (sans-serif, via `Geist` from `next/font/google`) fonts. Both are exposed as CSS variables.
- Sets the root `<html>` language, favicon (`/GitPulseLogo.png`), and applies both font CSS variables to the `<html>` tag.
- Wraps all children in `<Providers>`.
- Renders `<Toaster />` (Sonner) **inside the root layout** alongside `<Providers>` — not inside the Providers component itself.

### `src/components/providers.tsx`

Client-side provider wrapper. Currently wraps the app with:
- **TanStack React Query** `QueryClientProvider` — enables data fetching, caching, and invalidation across the app.

### `src/app/page.tsx`

Public home/landing page. Currently a placeholder — contains basic content but no full landing page implementation yet.

---

## 4. Authentication Pages

Authentication is fully implemented using **Better Auth**.

### Login — `/auth/login`

**File:** `src/app/auth/login/page.tsx`

**Purpose:** Allows existing users to log into their account.

**Behavior:**
- Email/password login form with `useState`, Remember Me checkbox, password visibility toggle, and "Forgot your password?" link (`/auth/forgot-password`)
- "Back to Home" link (`/`)
- Google OAuth button (calls `authClient.signIn.social({ provider: "google", callbackURL: safeCallbackUrl ?? "/dashboard" })`)
- GitHub OAuth button (calls `authClient.signIn.social({ provider: "github", callbackURL: safeCallbackUrl ?? "/dashboard" })`)
- Preserves safe relative `callbackUrl` query parameter (e.g., `/join/<projectId>`) across login, OAuth, and the `/auth/signup` link
- Successful authentication → redirected to `safeCallbackUrl ?? "/dashboard"`
- Errors displayed via Sonner `toast.error()` (including pre-check message `"Email not registered. Please sign up."` from `/api/auth/[...all]`)

**Integration:** Uses `authClient` from `src/lib/auth-client.ts` → communicates with `/api/auth/[...all]` → Better Auth API handler → session created in PostgreSQL.

---

### Signup — `/auth/signup`

**File:** `src/app/auth/signup/page.tsx`

**Purpose:** Allows new users to create an account.

**Behavior:**
- First name, last name, email, password, and confirm password fields with visibility toggles
- Uses React `useState` for form state and client-side validation (min 8-char password, matching confirm password)
- Automatically redirects authenticated users to `safeCallbackUrl ?? "/dashboard"` via `useSession()` (guarded by `isSigningUpRef` during active form submission)
- Calls `authClient.signUp.email({ name, firstName, lastName, email, password })` on submit
- Preserves safe relative `callbackUrl` query parameter across the `/auth/login` link
- Successful signup → session created → redirected to `safeCallbackUrl ?? "/create-project"`
- Validation and server errors shown via Sonner `toast.error()`

---

## 5. Protected Application Shell

### Protected Layout Group

**File:** `src/app/(protected)/layout.tsx`

All routes inside `(protected)/` use this layout. It:

1. `src/middleware.ts` (`matcher: ["/join/:path*"]`) forwards the `x-pathname` request header so server layouts can preserve invite destinations.
2. `(protected)/layout.tsx` calls `auth.api.getSession({ headers })` server-side to verify the session.
3. If no session → redirects to `/auth/login?callbackUrl=...` when `x-pathname` starts with `/join/`, or `/auth/login` otherwise.
4. If session valid → renders the full dashboard shell.
5. Renders the **AppSidebar** (with project rename dialog and bottom profile footer) and **top bar** (with context-aware `<SearchBar />` + `<UserButton />`).
6. Wraps content in a scrollable main area.

### Route Protection Mechanism

```
Request to /dashboard or /join/[projectId]
    ↓
middleware.ts (for /join/*) → sets x-pathname header
    ↓
(protected)/layout.tsx
    ↓
auth.api.getSession() → checks session cookie
    ↓ no session
Redirect → /auth/login (with ?callbackUrl=/join/... for invite links)

    ↓ valid session
Render sidebar + content
```

---

## 6. Dashboard

**File:** `src/app/(protected)/dashboard/page.tsx`

**Type:** Client component (`"use client"`)

### Purpose

Main workspace for an authenticated user. Displays:
- The linked GitHub repository URL as a banner
- The Ask Question card
- The Commit Log

### Data Source

Uses the `useProject()` hook (`src/hooks/use-project.ts`) to get the currently selected project from React Query cache.

### Component Hierarchy

```
DashboardPage
├── GitHub Repository Banner
│       └── Link to GitHub URL (ExternalLink icon)
├── Grid Layout (lg:grid-cols-12)
│   ├── AskQuestionCard    (lg:col-span-6)
│   │   ├── Markdown-rendered answer + CodeReferences
│   │   └── Unsaved-answer confirmation dialog on close
│   ├── SavedQuestionsCard (lg:col-span-3, links to /QA)
│   └── AnalyticsCard      (lg:col-span-3, links to /Analytics)
└── CommitLog
```

### Key Behaviors

- If `project` is null (no project selected), the banner URL is empty and Ask Question is non-functional (guards `if (!project?.id) return`).
- Dashboard is client-rendered with no SSR data fetching — all data comes from React Query hooks.
- `TeamMembers` (`src/app/(protected)/dashboard/team-members.tsx`) and `InviteButton` (`src/app/(protected)/dashboard/invite-button.tsx`) are implemented alongside `ArchiveButton` (`src/app/(protected)/dashboard/archive-button.tsx`) in the top-right header controls:
  - `TeamMembers` opens a Dialog fetching `GET /api/project?projectId=...`, showing each member's avatar/initial, full name, `"You"` badge, `"Owner"` badge (first member), and an `"Invite Members"` footer button that opens `InviteButton` in controlled mode.
  - `InviteButton` opens a Dialog displaying the shareable `${window.location.origin}/join/${projectId}` link with click-to-copy and a **Copy Link** button.
  - `ArchiveButton` allows users to soft-delete/archive a project via `PATCH /api/project` with confirmation.
- `WorkspaceCard` remains not yet implemented.

---

## 7. Ask Question Feature

**File:** `src/app/(protected)/dashboard/ask-question-card.tsx`

**Type:** Client component (`"use client"`)

This is the primary implemented AI interaction feature.

### Component State

| State | Type | Purpose |
|---|---|---|
| `open` | `boolean` | Controls the Dialog open/close |
| `question` | `string` | Text input controlled value |
| `loading` | `boolean` | Whether a Q&A request is in flight |
| `answer` | `string` | Accumulated streaming answer text |
| `filesReferences` | `{ fileName, filePath, chunkIndex, similarity }[]` | Parsed file references from response header |
| `saving` | `boolean` | Whether a Save Answer request is in flight |
| `saved` | `boolean` | Whether the current answer has already been saved |

### Key Enhancements (Live Lock, Abort & Quota Handling)

- **Save Confirmation & Input Reset:** Closing an unsaved completed answer prompts a **Save Answer?** dialog (**Don't Save** / **Save**); closing, saving, or discarding clears the question input.
- **Indexing Lock Overlay:** `AskQuestionCard` polls `GET /api/project/status?projectId=...` every 1.5s until both indexing and commit sync finish, locking the Q&A form behind a progress-ring overlay (`loading_repo`, `chunking`, `embedding`, `saving`, `empty`, `failed`) until `indexing.stage === "ready"`. Shows a success toast when transitioning to ready.
- **Request Cancellation:** Uses an `AbortController` (`req.signal`) so closing or cancelling an in-flight Q&A request aborts the Gemini stream cleanly.
- **Automatic Stream Retry:** If the response stream is interrupted mid-read, retries once from scratch (`MAX_STREAM_ATTEMPTS = 2`).
- **Quota Error State:** Displays a structured `answerError` card when `/api/Q&A` returns `429` (`QUOTA_EXHAUSTED`) or other errors (button label changes to `OK`).

### Submission Flow — Step by Step

```
User submits the form (onSubmit)
    ↓
e.preventDefault()
if (!project?.id) return   ← guard: no project selected
    ↓
setLoading(true)
setOpen(true)              ← Dialog opens immediately
setAnswer("")              ← clear previous answer
setFilesReferences([])     ← clear previous references
    ↓
toast.loading("GitPulse is thinking…")
    ↓
POST /api/Q&A
    body: { question: string, projectId: string }
    Content-Type: application/json
    ↓
if (!res.ok)
    → parse error body
    → throw Error with message
    ↓
Read X-File-References header
    res.headers.get("X-File-References")
    → JSON.parse() → setFilesReferences()
    → fallback: setFilesReferences([]) on parse failure
    ↓
if (!res.body) → throw Error("No response body")
    ↓
res.body.getReader()       ← ReadableStream reader
new TextDecoder()
    ↓
Loop:
    const { done, value } = await reader.read()
    if done → break
    const text = decoder.decode(value, { stream: true })
    setAnswer(prev => prev + text)    ← incremental append
    ↓
toast.success("Answer ready!")
    ↓
catch (error):
    toast.error(message)
    setOpen(false)
finally:
    setLoading(false)
```

### Current Dialog Content

The Dialog currently renders:
- A header with the GitPulse brand mark and a **Save Answer** button (`handleSaveAnswer` → `POST /api/QuesSave`, disabled while streaming/saving/saved, triggers `useRefetch()` on success).
- The streaming `answer` string formatted with Markdown (`@uiw/react-md-editor`'s `MDEditor.Markdown`).
- A `<CodeReferences>` component which displays a Base UI Tabs interface for the retrieved files.
- Selecting a file tab fetches its full reconstructed source code from `/api/References_code` and displays it in a syntax-highlighted block.

### Why the Header is Read Before the Body

The `X-File-References` header must be parsed **before** `res.body` is consumed. Once the stream starts being read, some browser implementations may not guarantee header availability. Reading the header immediately after checking `res.ok` ensures it is always available.

### Why `sourceCode` is NOT in the References

Source code from retrieved chunks can contain Unicode characters (em dashes, smart quotes, etc.) that exceed the ASCII/Latin-1 limit of HTTP header values. Including `sourceCode` caused a `ByteString` error (`character at index N has value > 255`). File references contain only lightweight metadata.

---

## 8. Create Project Page

**File:** `src/app/(protected)/create-project/page.tsx`

**Type:** Client component (`"use client"`)

### Form Fields

| Field | Input | Required | Notes |
|---|---|---|---|
| `projectName` | Text input | ✅ Yes | Display name for the project |
| `repoUrl` | URL input | ✅ Yes | Full GitHub repository URL |
| `githubToken` | Text input | ❌ Optional | PAT for private repos or higher rate limits |

**Form Library:** `react-hook-form` — handles registration, validation, and reset.

### Submission Flow

```
User fills form → submits
    ↓
handleSubmit(onSubmit) ← react-hook-form validates required fields
    ↓
setIsLoading(true) → button disabled + "Creating..." text
    ↓
axios.post("/api/project", { projectName, repoUrl, githubToken })
    ↓
await refetch()         ← invalidates React Query cache → sidebar refreshes
setProjectId(res.data.project.id)
toast.success("Project created successfully")
    ↓
reset()                 ← clears the form
router.push("/dashboard")
    ↓
catch (error):
    parse error body if AxiosError
    toast.error(message)
finally:
    setIsLoading(false)
```

### Important Behaviors

- Both `pollCommits` and `indexGithubRepo` run asynchronously in the background after project creation; the dashboard polls `/api/project/status` for live commit sync and indexing progress.
- Automatically selects the newly created project (`setProjectId`) and navigates to `/dashboard`.
- Empty string GitHub token is treated as `undefined` server-side.

---

## 9. Commit Log

**File:** `src/app/(protected)/dashboard/commit-log.tsx`

**Type:** Client component (`"use client"`)

### Purpose

Displays the AI-summarized commit history for the currently selected project.

### Data Fetching

Uses TanStack React Query (`useQuery`) to fetch commits:

```typescript
useQuery({
    queryKey: ["commits", projectId],
    queryFn: async () => {
        const response = await axios.get<Commit[]>("/api/commits", {
            params: { projectId },
        });
        return response.data;
    },
    enabled: !!projectId,   // only runs if a project is selected
})
```

Query key `["commits", projectId]` means commits refresh when the selected project changes.

### Rendered Commit Fields

| Field | Displayed As |
|---|---|
| `commitAuthorAvatar` | Circular author avatar image |
| `commitAuthorName` | Author name text |
| `commitHash` | Used to construct the GitHub commit link |
| `commitMessage` | Bold commit message |
| `summary` | Pre-formatted AI-generated bullet points |

### States

| State | Display |
|---|---|
| `Loading` | Spinner (`Loader2`) + `"Loading commits..."` while fetching or syncing |
| `Empty / Failed` | Error card with `AlertCircle`, formatted `commitSyncError` from `/api/project/status`, and a **Retry** button |
| `Data` | Vertical timeline list of commits |

### Commit Link

Each commit author links to `${project.githubUrl}/commit/${commit.commitHash}` — opens the GitHub commit page in a new tab.

### Summary Display

The `summary` field (AI-generated bullet points) is rendered inside a `<pre>` tag with `whitespace-pre-wrap` — preserves the `* bullet` line format from the Gemini summarization prompt.

---

## 10. Sidebar and Shared Components

### AppSidebar

**File:** `src/components/appsidebar.tsx`

The main collapsible navigation sidebar (`collapsible="icon"`, `variant="floating"`). Contains:
- GitPulse logo & expand/collapse toggle (`PanelLeftClose` / `PanelLeftOpen`)
- Navigation items: Dashboard (`/dashboard`), Q&A (`/QA`), Analytics (`/Analytics`), Billing (`/billing`) — project-required links show a toast if the user has 0 projects
- Project list with per-project **Rename** pencil button and Dialog (`PATCH /api/project` with `{ projectId, name }`)
- Create Project link (`/create-project`)
- Bottom **Profile footer** showing the user's avatar/initial and full name from `GET /api/profile`, with a `Pencil` edit icon on hover, linking to `/profile`

Uses shadcn `Sidebar` primitives from `src/components/ui/sidebar.tsx`.

### SearchBar

**File:** `src/components/search-bar.tsx`

Context-aware `Ctrl+K` / `Cmd+K` command palette (`cmdk`) in the top bar:
- On `/QA`: searches saved questions for the active project (`GET /api/QuesSave`) and navigates to `/QA?questionId=<id>` to open the detail `Sheet`.
- On other protected routes: searches the user's projects, sets `projectId`, and navigates to `/dashboard`.

### UserButton

**File:** `src/components/user-button.tsx`

Displayed in the top bar. Renders an outline **Logout** button that calls `signOut()`, clears `gitpulse-projects` and `gitpulse-project-id` from `localStorage`, and redirects to `/auth/login`.

### useProject Hook

**File:** `src/hooks/use-project.ts`

Manages project selection state backed by `useLocalStorage('gitpulse-project-id', '', { initializeWithValue: false })` with hydration safety:
- Fetches active projects from `GET /api/project` via React Query (`['projects']`).
- Reads `?projectId=` from the URL on hydration (used by `/join/[projectId]` redirects), selects that project if valid, and cleans the query string via `window.history.replaceState`.
- Auto-selects the first valid project when none is selected or the stored ID is no longer valid.
- Redirects to `/create-project` if the user has 0 projects while visiting `/dashboard`, `/QA`, or `/Analytics`.
- Returns `{ projects, project, projectId, setProjectId, isLoading }`.

### useRefetch Hook

**File:** `src/hooks/use-refetch.ts`

Provides a `refetch()` function that refetches React Query `['projects']` and `['questions']` queries in parallel (used after project creation or saving a Q&A answer).

### UI Components (`src/components/ui/`)

All from **shadcn** — copied directly into the project:

| Component | Used In |
|---|---|
| `button.tsx` | All forms and actions |
| `card.tsx` | AskQuestionCard, dashboard sections |
| `checkbox.tsx` | Forms |
| `command.tsx` | Command palette (`cmdk`) used by `SearchBar` |
| `dialog.tsx` | Q&A answer dialog, rename/archive dialogs |
| `input.tsx` | Forms |
| `input-group.tsx` | Input group primitives used by `command.tsx` |
| `label.tsx` | Forms |
| `separator.tsx` | Layout |
| `sheet.tsx` | Mobile sidebar drawer, `/QA` saved-question detail sheet |
| `sidebar.tsx` | AppSidebar primitives |
| `skeleton.tsx` | Loading states |
| `tabs.tsx` | Base UI tabs used for file references |
| `textarea.tsx` | Q&A question input |
| `tooltip.tsx` | Hover hints |

---

## 11. Frontend-to-API Integration

| Frontend Component | API Route | Method | Purpose |
|---|---|---|---|
| Login page | `/api/auth/[...all]` | POST | Better Auth sign-in |
| Signup page | `/api/auth/[...all]` | POST | Better Auth sign-up |
| UserButton | `/api/auth/[...all]` | POST | Better Auth sign-out |
| Create Project page | `/api/project` | POST | Create project + trigger commit sync + background indexing |
| AppSidebar / useProject hook | `/api/project` | GET | Fetch user's projects |
| TeamMembers | `/api/project` | GET `?projectId` | Fetch ordered team members for the selected project |
| CommitLog | `/api/commits` | GET `?projectId` | Fetch commits for selected project |
| AskQuestionCard | `/api/Q&A` | POST | Submit question, receive stream + file references |
| AskQuestionCard | `/api/QuesSave` | POST | Save question, answer, and file references to PostgreSQL |
| Q&A Page (`/QA`) | `/api/QuesSave` | GET `?projectId` | Fetch saved questions for the selected project |
| Profile page (`/profile`) & AppSidebar footer | `/api/profile` | GET | Fetch user profile, credits, saved Q&A count, and active project count |
| Profile page (`/profile`) | `/api/profile` | PATCH | Update `firstName`/`lastName` or upload binary `profileImage` (`multipart/form-data`) |
| Profile page (`/profile`) | `/api/profile/image` | DELETE | Remove binary profile image from PostgreSQL |
| AppSidebar (rename dialog) | `/api/project` | PATCH | Rename project (`{ projectId, name }`) |
| ArchiveButton | `/api/project` | PATCH | Soft-delete/archive project (`{ projectId }`) |
| AskQuestionCard / CommitLog | `/api/project/status` | GET `?projectId` | Poll live indexing & commit sync status |
| SearchBar (on `/QA`) | `/api/QuesSave` | GET `?projectId` | Search saved questions and jump to `/QA?questionId=...` |
| CodeReferences | `/api/References_code` | GET `?projectId&filePath` | Fetch reconstructed source code |

---

## 12. Client-Side Data Flow

### Project Selection Flow

```
App mounts
    ↓
useProject() → React Query fetches GET /api/project
    ↓
Projects stored in Query cache
    ↓
AppSidebar renders project list
User selects a project
    ↓
projectId stored in hook state
    ↓
CommitLog useQuery: enabled when projectId exists
    → GET /api/commits?projectId=...
    ↓
Commits rendered in timeline
```

### Q&A Data Flow

```
User types question → setQuestion(value)
    ↓
User submits form → onSubmit()
    ↓
setLoading(true), setOpen(true), setAnswer(""), setFilesReferences([])
    ↓
fetch POST /api/Q&A { question, projectId }
    ↓
Response arrives (header first)
    ↓
Parse X-File-References → setFilesReferences(parsed)
    ↓
Read body stream incrementally
    for each chunk:
        setAnswer(prev => prev + decoded_text)
    ↓
Dialog displays answer as it streams
    ↓
Stream ends → toast.success()
```

### Project Creation Data Flow

```
User fills Create Project form
    ↓
handleSubmit → axios.post("/api/project", data)
    ↓
API returns 201 { success, project }
    ↓
refetch() → invalidates useProject query → sidebar refreshes
setProjectId(project.id) → router.push("/dashboard")
    ↓
toast.success()
    ↓
reset() → form cleared
```

---

## 13. Loading and Error Handling

### Loading States

| Component | Loading Behavior |
|---|---|
| Create Project form | Button disabled + text "Creating..." |
| CommitLog | Spinner + "Loading commits..." while syncing |
| AskQuestionCard | Progress-ring lock overlay during indexing; `toast.loading("GitPulse is thinking…")` during stream |
| Sidebar project list | React Query loading state (no explicit skeleton currently) |

### Error Handling

| Scenario | Behavior |
|---|---|
| Login failure | Inline error message from Better Auth |
| Signup failure | Inline error message |
| Project creation API error | `toast.error(message)` from error response body |
| Commit sync failure | `CommitLog` reads `/api/project/status` and displays formatted error + Retry button |
| Q&A: non-OK / 429 quota response | Displays `answerError` in Dialog or `toast.error(message)` |
| Q&A: stream missing body | `throw new Error("No response body")` → `toast.error` |
| Q&A: header parse failure | Caught silently → `setFilesReferences([])` fallback |
| Q&A: general error | `toast.error(message)`, `setOpen(false)` |

---

## 14. Current Page Implementation Status

| Page / Feature | Status | Notes |
|---|---|---|
| Landing page (`/`) | 🟡 Placeholder | Basic content, no full landing page |
| Login page | ✅ Implemented | Email + Google + GitHub OAuth |
| Signup page | ✅ Implemented | Email/password |
| Protected layout | ✅ Implemented | Session check + redirect |
| AppSidebar | ✅ Implemented | Navigation + project list |
| Dashboard page | ✅ Implemented | Banner + grid layout |
| Ask Question card | ✅ Implemented | Form + streaming dialog |
| Q&A Dialog | ✅ Implemented | Styled markdown answer |
| Commit Log | ✅ Implemented | Timeline with AI summaries |
| Create Project page | ✅ Implemented | Form with optional token |
| QA page (`/QA`) | ✅ Implemented | AskQuestionCard + saved questions list + slide-over `Sheet` with Markdown answer, `CodeReferences`, and auto scroll-to-top |
| Save Answer feature | ✅ Implemented | Persists Q&A pairs + file references to `Question` table via `/api/QuesSave` |
| Markdown rendering | ✅ Implemented | Used in Q&A Dialog |
| File reference panel | ✅ Implemented | Tabs showing reconstructed source code |
| Credits display | ⚪ Not implemented | Planned |
| Team members | ✅ Implemented | `team-members.tsx` + `GET /api/project?projectId=...` (Owner & You badges, invite shortcut) |
| Invite button | ✅ Implemented | `invite-button.tsx` + `/join/[projectId]` route with copy-to-clipboard link |
| Join project route (`/join/[projectId]`) | ✅ Implemented | Adds `UserToProject` membership and redirects to `/dashboard?projectId=...` |
| Archive project | ✅ Implemented | `archive-button.tsx` + `PATCH /api/project` soft-delete (`deletedAt`) |
| Workspace card | ⚪ Not implemented | Component commented out |

---

## 15. Known Future Frontend Work

### Immediate Next Steps

- **Q&A Dialog polish:** Add copy-to-clipboard for answers.

### Medium-Term

- **Credits display:** Show `User.credits` in the sidebar or top bar.
- **Full landing page:** Implement the design from `02_UI_DESIGN_SYSTEM.md`.
- **Workspace module:** PR list, issue list, AI summaries for PRs and issues.
- **Loading skeletons:** Replace plain text loading states with skeleton components.

### Longer-Term

- **Multi-project Q&A:** Ask questions across multiple linked repositories.
- **Project settings:** Manage linked GitHub token, rename project, delete project.
- **Responsive mobile improvements:** Full mobile-first layout review.
