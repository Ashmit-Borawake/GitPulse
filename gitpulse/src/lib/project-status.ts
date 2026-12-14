export type IndexingStage =
  | "idle"
  | "loading_repo"
  | "chunking"
  | "embedding"
  | "saving"
  | "ready"
  | "empty"
  | "failed";

export type CommitSyncStatus = "idle" | "syncing" | "completed" | "failed";

export type ProjectIndexingStatus = {
  stage: IndexingStage;
  totalChunks: number;
  embeddedChunks: number;
  insertedChunks: number;
  progressPercent: number;
  error: string | null;
};

export type ProjectRuntimeStatus = {
  indexing: ProjectIndexingStatus;
  commits: {
    status: CommitSyncStatus;
    error: string | null;
  };
  updatedAt: number;
};

const globalForStatus = globalThis as unknown as {
  __gitpulseProjectStatus?: Map<string, ProjectRuntimeStatus>;
};

const statusMap =
  (globalForStatus.__gitpulseProjectStatus ??=
    new Map<string, ProjectRuntimeStatus>());

function createDefaultStatus(): ProjectRuntimeStatus {
  return {
    indexing: {
      stage: "idle",
      totalChunks: 0,
      embeddedChunks: 0,
      insertedChunks: 0,
      progressPercent: 0,
      error: null,
    },
    commits: {
      status: "idle",
      error: null,
    },
    updatedAt: Date.now(),
  };
}

export function getProjectRuntimeStatus(
  projectId: string
): ProjectRuntimeStatus | undefined {
  return statusMap.get(projectId);
}

export function initProjectRuntimeStatus(projectId: string): void {
  statusMap.set(projectId, {
    indexing: {
      stage: "loading_repo",
      totalChunks: 0,
      embeddedChunks: 0,
      insertedChunks: 0,
      progressPercent: 0,
      error: null,
    },
    commits: {
      status: "syncing",
      error: null,
    },
    updatedAt: Date.now(),
  });
}

export function updateIndexingStatus(
  projectId: string,
  patch: Partial<ProjectIndexingStatus>
): void {
  const current = statusMap.get(projectId) ?? createDefaultStatus();
  const nextIndexing: ProjectIndexingStatus = {
    ...current.indexing,
    ...patch,
  };

  // Compute progressPercent smoothly across embedding (0-60%) and saving (60-100%)
  if (nextIndexing.stage === "ready") {
    nextIndexing.progressPercent = 100;
  } else if (nextIndexing.totalChunks > 0 && patch.progressPercent === undefined) {
    const embedRatio = Math.min(
      1,
      nextIndexing.embeddedChunks / nextIndexing.totalChunks
    );
    const insertRatio = Math.min(
      1,
      nextIndexing.insertedChunks / nextIndexing.totalChunks
    );
    nextIndexing.progressPercent = Math.round(
      embedRatio * 60 + insertRatio * 40
    );
  }

  statusMap.set(projectId, {
    ...current,
    indexing: nextIndexing,
    updatedAt: Date.now(),
  });
}

export const GEMINI_QUOTA_EXHAUSTED_MESSAGE =
  "API quota/usage for today is finished. Please try again tomorrow.";

export function isGeminiQuotaExhaustedError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.toLowerCase().includes("quota-exhausted");
}

export function formatCommitSyncError(pollError: unknown): string {
  if (isGeminiQuotaExhaustedError(pollError)) {
    return GEMINI_QUOTA_EXHAUSTED_MESSAGE;
  }

  const message =
    pollError instanceof Error ? pollError.message : String(pollError);
  if (message.includes("temporarily busy (503)")) {
    return message;
  }

  const err = pollError as {
    status?: number;
    response?: { headers?: Record<string, string> };
  };
  const isRateLimit =
    err?.status === 403 &&
    (err?.response?.headers?.["x-ratelimit-remaining"] === "0" ||
      message.toLowerCase().includes("rate limit"));
  const isAccessError =
    err?.status === 404 ||
    err?.status === 403 ||
    err?.status === 401 ||
    message.toLowerCase().includes("not found") ||
    message.toLowerCase().includes("bad credentials");

  if (isRateLimit) {
    return "GitHub API rate limit reached. Try again later or provide your own GitHub token.";
  }
  if (isAccessError) {
    return "Unable to access the GitHub repository. Check the repository URL or provide a GitHub token with access.";
  }
  return "We couldn't finish syncing commits for this repository. Please try again.";
}

export function updateCommitSyncStatus(
  projectId: string,
  status: CommitSyncStatus,
  error: string | null = null
): void {
  const current = statusMap.get(projectId) ?? createDefaultStatus();
  statusMap.set(projectId, {
    ...current,
    commits: { status, error },
    updatedAt: Date.now(),
  });
}
