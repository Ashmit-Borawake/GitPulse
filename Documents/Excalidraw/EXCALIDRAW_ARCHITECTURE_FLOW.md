# GitPulse — Excalidraw Mermaid Flow (Create Project, Commit Summarization, Embedding & Q&A)

> **Scope:** Simplified single-key flow (`GEMINI_API_KEY`) for diagramming in Excalidraw. Multi-key pools, key rotation, 429/503 failover, and quota-driven batching are intentionally omitted.

---

## Quick Reference (Libraries, Models, Routes & Tables)

| Component | Exact Name / Value in Codebase |
|---|---|
| **API Routes** | `POST /api/project`, `GET /api/commits`, `POST /api/Q&A` |
| **Auth** | `Better Auth` (`auth.api.getSession`) |
| **Database & ORM** | `PostgreSQL` + `pgvector` extension, `Prisma` (`@prisma/client`) |
| **DB Models** | `Project`, `UserToProject`, `Commit`, `SourceCodeEmbedding` (`vector(768)`), `Question` |
| **GitHub Client** | `Octokit` (`octokit`) — `listCommits`, `getCommit` (`format: "diff"`), `repos.get` |
| **Repo Loader & Splitter** | `LangChain`: `GithubRepoLoader` (`@langchain/community`), `RecursiveCharacterTextSplitter` (`@langchain/textsplitters`) |
| **Chunking Config** | `chunkSize: 1500` chars, `chunkOverlap: 150` chars, safeguard `> 150` chunks/file skipped |
| **AI SDK & Key** | `@google/genai` (`GoogleGenAI`) using `GEMINI_API_KEY` |
| **Gemini Models** | `gemini-3.5-flash-lite` (Commit Summarization & Q&A), `gemini-embedding-2` (768-d vectors) |

---

## Final Excalidraw Mermaid Flow

```mermaid
flowchart TD

    %% PROJECT CREATION

    UI(["User Creates Project<br/>projectName, repoUrl, optional githubToken"])
    UI -->|"POST /api/project"| Auth["Better Auth<br/>auth.api.getSession()"]

    Auth -->|"Valid Session"| DBProj["Prisma ORM and PostgreSQL<br/>Create Project and UserToProject"]

    DBProj -->|"201 Created<br/>Start Two Background Jobs"| Fork{"Background Pipelines"}

    %% PIPELINE 1: COMMIT SUMMARIZATION

    Fork -->|"1. Commit Summarization<br/>pollCommits()"| OctoCommits["Octokit<br/>repos.listCommits()<br/>Fetch Top 10 Recent Commits"]

    OctoCommits -->|"Filter Existing Hashes via Prisma"| OctoDiff["Octokit<br/>repos.getCommit()<br/>Fetch Raw Diff for Each New Commit"]

    OctoDiff -->|"filterCommitDiff()<br/>200K Token Budget"| GemSum["Google GenAI<br/>Model: gemini-3.5-flash-lite<br/>generateContent()<br/>Structured JSON Summaries"]

    GemSum -->|"Match by commitHash"| DBCommit["Prisma ORM and PostgreSQL<br/>db.commit.createMany()"]

    DBCommit -->|"GET /api/commits"| UICommit(["Dashboard CommitLog"])

    %% PIPELINE 2: REPOSITORY INDEXING

    Fork -->|"2. Codebase Embedding<br/>indexGithubRepo()"| OctoBranch["Octokit<br/>repos.get()<br/>Detect Default Branch"]

    OctoBranch -->|"Pass 1: ignoreFiles and ignorePaths"| LCLoad["LangChain GithubRepoLoader<br/>Load Repository Files"]

    LCLoad -->|"Pass 2: shouldIndexFile()"| LCSplit["LangChain RecursiveCharacterTextSplitter<br/>Chunk Size: 1500 Characters<br/>Overlap: 150 Characters<br/>Skip Files Above 150 Chunks"]

    LCSplit -->|"Format and Prepare Text"| GemEmbed["Google GenAI<br/>Model: gemini-embedding-2<br/>embedContent()<br/>Generate 768-D Vectors"]

    GemEmbed -->|"Prisma Create and Raw SQL"| DBVec["PostgreSQL and pgvector<br/>SourceCodeEmbedding Table<br/>embedding: vector(768)"]

    %% PIPELINE 3: RAG QUESTION AND ANSWER

    DBVec -.->|"Indexing Complete"| AskUI(["User Asks a Question"])

    AskUI -->|"POST /api/Q&A"| QueryFmt["Format Query<br/>task: code retrieval<br/>query: user question"]

    QueryFmt -->|"embedContent()"| GemQEmbed["Google GenAI<br/>Model: gemini-embedding-2<br/>Generate 768-D Query Vector"]

    GemQEmbed -->|"Cosine Similarity Search<br/>Threshold: 0.5, Top 10"| PgSearch["PostgreSQL and pgvector<br/>Prisma $queryRaw<br/>Retrieve Relevant Code Chunks"]

    PgSearch -->|"Top 10 Chunks and File References"| Prompt["Build Grounded Prompt<br/>Retrieved Context and User Question"]

    Prompt -->|"generateContentStream()"| GemQA["Google GenAI<br/>Model: gemini-3.5-flash-lite<br/>Generate AI Answer"]

    GemQA -->|"ReadableStream and text/plain"| StreamUI(["Streamed Markdown Answer<br/>File Reference Tabs"])
```
