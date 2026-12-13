"use client";

import React from "react";
import { useProject } from "@/hooks/use-project";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { AlertCircle, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProjectRuntimeStatus } from "@/lib/project-status";

type Commit = {
  id: string;
  createdAt: string;
  updatedAt: string;
  projectId: string;
  commitMessage: string;
  commitHash: string;
  commitAuthorName: string;
  commitAuthorAvatar: string;
  commitDate: string;
  summary: string;
};

const COMMIT_POLL_INTERVAL_MS = 2_000;

export default function CommitLog() {
  const { projectId, project } = useProject();

  const { data: runtimeStatus, refetch: refetchStatus } = useQuery({
    queryKey: ["project-status", projectId],
    queryFn: async () => {
      const response = await axios.get<ProjectRuntimeStatus>(
        "/api/project/status",
        { params: { projectId } }
      );
      return response.data;
    },
    enabled: !!projectId,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 1500;
      const indexingDone =
        data.indexing.stage === "ready" ||
        data.indexing.stage === "empty" ||
        data.indexing.stage === "failed";
      const commitsDone =
        data.commits.status === "completed" ||
        data.commits.status === "failed" ||
        data.commits.status === "idle";
      return indexingDone && commitsDone ? false : 1500;
    },
  });

  const commitSyncFailed = runtimeStatus?.commits.status === "failed";
  const commitSyncError = runtimeStatus?.commits.error ?? null;

  const {
    data: commits,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["commits", projectId],
    queryFn: async () => {
      const response = await axios.get<Commit[]>("/api/commits", {
        params: { projectId },
      });
      return response.data;
    },
    enabled: !!projectId,
    refetchInterval: (query) => {
      const list = query.state.data;
      if (list && list.length > 0) return false;
      if (commitSyncFailed) return false;
      return COMMIT_POLL_INTERVAL_MS;
    },
  });

  const hasCommits = !!commits && commits.length > 0;

  const handleRetry = () => {
    void refetch();
    void refetchStatus();
  };

  if (!hasCommits && (isLoading || !commitSyncFailed)) {
    return (
      <div className="flex items-center gap-3 rounded-md bg-white p-4 ring-1 ring-gray-200 ring-inset">
        <Loader2 className="text-primary size-5 shrink-0 animate-spin" />
        <div>
          <p className="text-sm font-medium text-gray-900">
            Loading commits...
          </p>
          <p className="text-muted-foreground text-xs">
            Fetching and summarizing the latest commits from GitHub.
          </p>
        </div>
      </div>
    );
  }

  if (!hasCommits) {
    return (
      <div className="rounded-md bg-white p-4 ring-1 ring-gray-200 ring-inset">
        <div className="flex items-start gap-3">
          <AlertCircle className="text-destructive mt-0.5 size-5 shrink-0" />
          <div className="flex-1 space-y-1">
            <p className="text-sm font-semibold text-gray-900">
              No commits found
            </p>
            <p className="text-muted-foreground text-sm">
              {commitSyncError ??
                "We couldn't sync commits for this repository. Please try again."}
            </p>
            <div className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRetry}
                className="gap-1.5"
              >
                <RefreshCw className="size-3.5" />
                Retry
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ul className="space-y-6">
      {commits.map((commit, commitIdx) => {
        return (
          <li key={commit.id} className="relative flex gap-x-4">
            <div
              className={cn(
                commitIdx === commits.length - 1 ? "h-6" : "-bottom-6",
                "absolute top-0 left-0 flex w-6 justify-center"
              )}
            >
              <div className="w-px translate-x-1 bg-gray-200"></div>
            </div>

            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={commit.commitAuthorAvatar}
                alt="commit avatar"
                className="relative mt-4 size-8 flex-none rounded-full bg-gray-50"
              />
              <div className="flex-auto rounded-md bg-white p-3 ring-1 ring-gray-200 ring-inset">
                <div className="flex justify-between gap-x-4">
                  <Link
                    target="_blank"
                    href={`${project?.githubUrl}/commit/${commit.commitHash}`}
                    className="py-0.5 text-xs leading-5 text-gray-500"
                  >
                    <span className="font-medium text-gray-900">
                      {commit.commitAuthorName}
                    </span>{" "}
                    <span className="inline-flex items-center">
                      committed
                      <ExternalLink className="ml-1 size-4" />
                    </span>
                  </Link>
                </div>
                <span className="font-semibold">{commit.commitMessage}</span>
                <pre className="mt-2 text-sm leading-6 whitespace-pre-wrap text-gray-500">
                  {commit.summary}
                </pre>
              </div>
            </>
          </li>
        );
      })}
    </ul>
  );
}
