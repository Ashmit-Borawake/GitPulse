import { db } from "@/server/db";
import { Octokit } from "octokit";
import { aiSummariseCommits } from "./gemini";

// The global octokit instance is removed to ensure we select the token dynamically.

type Response = {
    commitHash: string;
    commitMessage: string;
    commitAuthorName: string;
    commitAuthorAvatar: string;
    commitDate: string;
};



/** Parses `owner`/`repo` from a GitHub URL and returns an authenticated Octokit client. */
export const createOctokitAndRepo = (githubUrl: string, githubToken?: string) => {
    const urlParts = githubUrl.replace(/\/+$/, "").replace(/\.git$/, "").split("/");
    const owner = urlParts[urlParts.length - 2];
    const repo = urlParts[urlParts.length - 1];

    if (!owner || !repo) {
        throw new Error("Invalid github url");
    }

    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    const token = githubToken || process.env.GITHUB_TOKEN;
    const octokit = new Octokit({
        ...(token ? { auth: token } : {}),
    });

    return { octokit, owner, repo };
};

// Fetches and returns the top 10 most recent commits from a given GitHub repository URL.
export const getCommitHashes = async (
    githubUrl: string,
    githubToken?: string
): Promise<Response[]> => {
    const { octokit, owner, repo } = createOctokitAndRepo(githubUrl, githubToken);

    const { data } = await octokit.rest.repos.listCommits({
        owner,
        repo,
    });

    const sortedCommits = data.sort(
        (a, b) =>
            new Date(b.commit.author?.date ?? "").getTime() -
            new Date(a.commit.author?.date ?? "").getTime()
    );

    return sortedCommits.slice(0, 10).map((commit) => ({
        commitHash: commit.sha,
        commitMessage: commit.commit.message ?? "",
        commitAuthorName: commit.commit.author?.name ?? "",
        commitAuthorAvatar: commit.author?.avatar_url ?? "",
        commitDate: commit.commit.author?.date ?? "",
    }));
};

// Retrieves the GitHub repository URL for a specific project from the database.
export const fetchProjectGithubUrl = async (projectId: string) => {
    const project = await db.project.findUnique({
        where: { id: projectId },
        select: { githubUrl: true, githubToken: true },
    });

    if (!project?.githubUrl) {
        throw new Error("Project has no github url");
    }

    return { project, githubUrl: project.githubUrl };
};

// Filters a list of commits to return only those that haven't been saved to the database yet.
export const filterUnprocessedCommits = async (
    projectId: string,
    commitHashes: Response[]
) => {
    const processedCommits = await db.commit.findMany({
        where: { projectId },
    });

    const processedHashes = new Set(
        processedCommits.map((record) => record.commitHash)
    );

    return commitHashes.filter(
        (ghCommit) => !processedHashes.has(ghCommit.commitHash)
    );
};

// Fetches the raw .diff content for a single commit via the GitHub REST API (supports private repos).
const fetchCommitDiff = async (
    githubUrl: string,
    commitHash: string,
    githubToken?: string
): Promise<string> => {
    const { octokit, owner, repo } = createOctokitAndRepo(githubUrl, githubToken);

    const { data } = await octokit.rest.repos.getCommit({
        owner,
        repo,
        ref: commitHash,
        mediaType: {
            format: "diff",
        },
    });

    return typeof data === "string" ? data : "";
};

// Tracks active pollCommits executions per project to prevent duplicate concurrent runs.
const inFlightPolls = new Map<string, Promise<unknown>>();

// Orchestrates: fetch commits → filter unprocessed → fetch all diffs → ONE Gemini call → save to DB.
export const pollCommits = async (projectId: string, githubToken?: string) => {
    if (inFlightPolls.has(projectId)) {
        console.log(`[GitHub Commits] pollCommits already in-flight for project ${projectId}, awaiting existing run.`);
        return inFlightPolls.get(projectId);
    }

    const pollPromise = (async () => {
        const { githubUrl, project } = await fetchProjectGithubUrl(projectId);

        // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
        const tokenToUse = githubToken || project.githubToken || undefined;

        const commitHashes = await getCommitHashes(githubUrl, tokenToUse);

        const unprocessedCommits = await filterUnprocessedCommits(
            projectId,
            commitHashes
        );

        console.log(`[GitHub Commits] Found ${commitHashes.length} commits in repo, ${unprocessedCommits.length} are new.`);

        if (unprocessedCommits.length === 0) {
            console.log("[GitHub Commits] No new commits to process.");
            return [];
        }

        console.log(`[GitHub Commits] Fetching diffs for ${unprocessedCommits.length} commits...`);

        // Fetch each commit's diff from GitHub (multiple GitHub requests — this is fine).
        const diffResults = await Promise.allSettled(
            unprocessedCommits.map(async (commit) => {
                const diff = await fetchCommitDiff(githubUrl, commit.commitHash, tokenToUse);
                return { commitHash: commit.commitHash, diff };
            })
        );

        // Keep only successfully fetched diffs; warn on failures.
        const commitDiffs: { commitHash: string; diff: string }[] = [];
        for (const result of diffResults) {
            if (result.status === "fulfilled") {
                commitDiffs.push(result.value);
            } else {
                console.error("[GitHub Commits] Failed to fetch a commit diff:", result.reason);
            }
        }

        if (commitDiffs.length === 0) {
            console.error("[GitHub Commits] No diffs could be fetched; skipping Gemini call.");
            return [];
        }

        console.log(`[GitHub Commits] Successfully fetched ${commitDiffs.length} diffs. Summarizing sequentially in batches of 2...`);

        const BATCH_SIZE = 2;
        const commitByHash = new Map(
            unprocessedCommits.map((commit) => [commit.commitHash, commit])
        );
        let totalInserted = 0;
        let lastBatchError: Error | null = null;

        for (let i = 0; i < commitDiffs.length; i += BATCH_SIZE) {
            const batch = commitDiffs.slice(i, i + BATCH_SIZE);
            const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
            const totalBatches = Math.ceil(commitDiffs.length / BATCH_SIZE);

            try {
                console.log(`[GitHub Commits] Processing batch ${batchNumber}/${totalBatches} (${batch.length} commit(s))...`);
                const summaries = await aiSummariseCommits(batch);

                // Build a lookup map so we match by commitHash — not by array index.
                const summaryByHash = new Map(
                    summaries.map((s) => [s.commitHash, s.summary])
                );

                // Build DB records for this batch, only for commits with a valid summary.
                const records = batch.flatMap(({ commitHash }) => {
                    const commit = commitByHash.get(commitHash);
                    const summary = summaryByHash.get(commitHash);
                    if (!commit || !summary) {
                        console.warn(`[GitHub Commits] No summary returned for commit ${commitHash}; skipping.`);
                        return [];
                    }
                    return [
                        {
                            projectId,
                            commitHash: commit.commitHash,
                            commitMessage: commit.commitMessage,
                            commitAuthorName: commit.commitAuthorName,
                            commitAuthorAvatar: commit.commitAuthorAvatar,
                            commitDate: commit.commitDate,
                            summary,
                        },
                    ];
                });

                if (records.length > 0) {
                    const saved = await db.commit.createMany({
                        data: records,
                        skipDuplicates: true,
                    });
                    totalInserted += saved.count;
                    console.log(`[Database] Saved ${saved.count} commit(s) from batch ${batchNumber}/${totalBatches}.`);
                }
            } catch (batchErr) {
                lastBatchError = batchErr instanceof Error
                    ? batchErr
                    : new Error("Failed to summarize commit batch.");
                console.error(`[GitHub Commits] Batch ${batchNumber}/${totalBatches} failed:`, batchErr);
            }
        }

        if (totalInserted === 0 && lastBatchError) {
            throw lastBatchError;
        }

        console.log(`[Database] Inserted ${totalInserted} total commit records.`);
        return { count: totalInserted };
    })();

    inFlightPolls.set(projectId, pollPromise);
    try {
        return await pollPromise;
    } finally {
        inFlightPolls.delete(projectId);
    }
};
