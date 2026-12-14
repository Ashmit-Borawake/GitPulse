"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useProject } from "@/hooks/use-project";
import { useRefetch } from "@/hooks/use-refetch";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Lock } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import MDEditor from "@uiw/react-md-editor";
import CodeReferences, { type CodeFileReference } from "./code-references";
import type { ProjectRuntimeStatus } from "@/lib/project-status";

export default function AskQuestionCard() {
  const { project, projectId } = useProject();
  const refetch = useRefetch();
  const [open, setOpen] = React.useState(false);
  const [question, setQuestion] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [answer, setAnswer] = React.useState("");
  const [filesReferences, setFilesReferences] = React.useState<
    CodeFileReference[]
  >([]);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = React.useState(false);
  const [answerError, setAnswerError] = React.useState<{
    title: string;
    message: string;
  } | null>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);
  const loadingToastIdRef = React.useRef<string | number | null>(null);

  const { data: runtimeStatus, isLoading: statusLoading } = useQuery({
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

  const indexing = runtimeStatus?.indexing;
  const isReady = indexing?.stage === "ready";
  const isLocked = !!projectId && (statusLoading || !isReady);

  const lockedProjectRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!projectId) {
      lockedProjectRef.current = null;
      return;
    }
    if (!statusLoading && indexing) {
      if (!isReady) {
        lockedProjectRef.current = projectId;
      } else if (lockedProjectRef.current === projectId) {
        lockedProjectRef.current = null;
        toast.success("GitPulse is ready to answer your questions!");
      }
    }
  }, [projectId, statusLoading, indexing, isReady]);

  const progressPercent = indexing?.progressPercent ?? 0;
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (progressPercent / 100) * ringCircumference;
  const isIndeterminate =
    statusLoading ||
    !indexing ||
    indexing.stage === "idle" ||
    indexing.stage === "loading_repo" ||
    indexing.stage === "chunking";

  const getLockStatusText = () => {
    if (statusLoading || !indexing || indexing.stage === "idle") {
      return {
        title: "Preparing repository...",
        detail: "Checking codebase indexing status.",
      };
    }
    switch (indexing.stage) {
      case "loading_repo":
        return {
          title: "Loading repository...",
          detail: "Fetching source files from GitHub.",
        };
      case "chunking":
        return {
          title: "Chunking source code...",
          detail: "Filtering and splitting files into chunks.",
        };
      case "embedding":
        return {
          title: `Processing chunks (${indexing.progressPercent}%)`,
          detail: `Generating embeddings: ${indexing.embeddedChunks} / ${indexing.totalChunks} chunks`,
        };
      case "saving":
        return {
          title: `Saving to database (${indexing.progressPercent}%)`,
          detail: `Inserting chunks: ${indexing.insertedChunks} / ${indexing.totalChunks} chunks`,
        };
      case "empty":
        return {
          title: "Ask a Question is locked",
          detail: "No indexable source files found in this repository",
        };
      case "failed":
        return {
          title: "Indexing failed",
          detail:
            indexing.error ??
            "We couldn't finish indexing this repository for Q&A.",
        };
      default:
        return {
          title: "Indexing repository...",
          detail: "Please wait until all chunks are processed.",
        };
    }
  };

  const lockStatus = getLockStatusText();

  const handleSaveAnswer = async (): Promise<boolean> => {
    if (!project?.id) {
      toast.error("No project selected.");
      return false;
    }

    if (!question.trim() || !answer.trim()) {
      toast.error("The question and answer are required.");
      return false;
    }

    if (loading || saving || saved) return saved;

    setSaving(true);
    try {
      const res = await fetch("/api/QuesSave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          question: question.trim(),
          answer,
          filesReferences,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Failed to save answer."
        );
      }

      setSaved(true);
      toast.success("Answer saved successfully!");
      void refetch();
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to save answer.";
      console.error("[AskQuestionCard] Save failed:", error);
      toast.error(message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const closeAndResetDialog = () => {
    abortControllerRef.current?.abort();
    if (loadingToastIdRef.current !== null) {
      toast.dismiss(loadingToastIdRef.current);
    }
    setQuestion("");
    setOpen(false);
    setConfirmCloseOpen(false);
    setAnswer("");
    setAnswerError(null);
    setFilesReferences([]);
    setSaved(false);
  };

  const handleRequestClose = () => {
    if (!saved && !loading && !answerError && answer.trim()) {
      setConfirmCloseOpen(true);
      return;
    }
    closeAndResetDialog();
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!project?.id || !isReady) return;
    if (!question.trim()) {
      toast.error("Please enter a question before asking!");
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setOpen(true);
    setAnswer("");
    setAnswerError(null);
    setFilesReferences([]);
    setSaved(false);

    const loadingToastId = toast.loading("GitPulse is thinking…");
    loadingToastIdRef.current = loadingToastId;

    const MAX_STREAM_ATTEMPTS = 2;

    try {
      for (let attempt = 1; attempt <= MAX_STREAM_ATTEMPTS; attempt++) {
        if (controller.signal.aborted) return;

        if (attempt > 1) {
          setAnswer("");
          setFilesReferences([]);
          toast.loading("Stream interrupted, retrying from start…", {
            id: loadingToastId,
          });
        }

        const res = await fetch("/api/Q&A", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question,
            projectId: project.id,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as Record<
            string,
            unknown
          >;
          const errMsg =
            (errBody.error as string | undefined) ??
            `Request failed (${res.status})`;

          const isQuota =
            errBody.code === "QUOTA_EXHAUSTED" || res.status === 429;
          setAnswerError({
            title: isQuota ? "API Quota Limit Reached" : "Unable to Generate Answer",
            message: errMsg,
          });
          toast.error(errMsg, { id: loadingToastId });
          return;
        }

        // Read file references from the response header BEFORE consuming the body.
        // Falls back to empty array if the header is missing or cannot be parsed.
        const referencesHeader = res.headers.get("X-File-References");
        try {
          const parsed = (
            referencesHeader ? JSON.parse(referencesHeader) : []
          ) as unknown;
          setFilesReferences(
            Array.isArray(parsed)
              ? (parsed as CodeFileReference[])
              : [],
          );
        } catch {
          setFilesReferences([]);
        }

        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const text = decoder.decode(value, { stream: true });
            setAnswer((ans) => ans + text);
          }

          toast.success("Answer ready!", { id: loadingToastId });
          return;
        } catch (streamErr) {
          if (streamErr instanceof DOMException && streamErr.name === "AbortError") {
            throw streamErr;
          }
          if (attempt < MAX_STREAM_ATTEMPTS) {
            console.warn(
              `[AskQuestionCard] Stream interrupted on attempt ${attempt}/${MAX_STREAM_ATTEMPTS}, retrying...`,
              streamErr,
            );
            continue;
          }
          throw streamErr;
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        toast.dismiss(loadingToastId);
        return;
      }
      const message =
        error instanceof Error ? error.message : "Something went wrong.";
      setAnswerError({
        title: "Unable to Generate Answer",
        message,
      });
      toast.error(message, { id: loadingToastId });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      loadingToastIdRef.current = null;
      setLoading(false);
    }
  };

  return (
    <>
      <Dialog 
        open={open} 
        onOpenChange={(nextOpen) => {
          if (nextOpen) {
            setOpen(true);
          } else {
            handleRequestClose();
          }
        }}
        disablePointerDismissal
      >
        <DialogContent className="sm:max-w-[90vw] max-h-[90vh] border-2 border-black p-0 overflow-hidden block">
          <div className="w-full max-h-[90vh] overflow-y-auto p-4 grid gap-4 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-gray-300 dark:[&::-webkit-scrollbar-thumb]:bg-gray-700">
          <DialogHeader>
            <div className="flex items-center justify-between gap-4">
              <DialogTitle>
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/GitPulseLogo.png"
                    alt="GitPulse"
                    className="h-8 w-8 rounded-md object-cover"
                  />
                  <span className="text-base font-semibold">GitPulse</span>
                </div>
              </DialogTitle>

              <Button
                type="button"
                disabled={
                  loading ||
                  saving ||
                  saved ||
                  !!answerError ||
                  !answer.trim() ||
                  !project?.id
                }
                onClick={handleSaveAnswer}
                className="mr-10 bg-black text-white hover:bg-black/90 cursor-pointer"
              >
                {saving ? "Saving…" : saved ? "Saved" : "Save Answer"}
              </Button>
            </div>
          </DialogHeader>

          {/* Answer area — loader until first chunk arrives */}
          {loading && !answer && !answerError ? (
            <div className="flex items-center justify-center py-10">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                <div className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                <div className="h-2 w-2 animate-bounce rounded-full bg-primary" />
              </div>
            </div>
          ) : answerError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p className="font-semibold">{answerError.title}</p>
              <p className="mt-1">{answerError.message}</p>
            </div>
          ) : (
            <div data-color-mode="light">
              <MDEditor.Markdown
                source={answer}
                className="w-full rounded-lg p-4 text-sm"
              />
            </div>
          )}

          {/* Code references — shown only after streaming is complete */}
          {!loading && filesReferences.length > 0 && project?.id && (
            <CodeReferences
              filesReferences={filesReferences}
              projectId={project.id}
            />
          )}

          <div className="h-2" />

          {/* Close / OK button */}
          <Button
            type="button"
            className="w-full bg-black text-white hover:bg-black/90 cursor-pointer"
            onClick={handleRequestClose}
          >
            {answerError ? "OK" : "Close"}
          </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmCloseOpen} onOpenChange={setConfirmCloseOpen}>
        <DialogContent className="border-2 border-black sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save Answer?</DialogTitle>
            <DialogDescription>
              You haven&apos;t saved this answer yet. Would you like to save it
              before closing?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={closeAndResetDialog}
            >
              Don&apos;t Save
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={async () => {
                const ok = await handleSaveAnswer();
                if (ok) {
                  closeAndResetDialog();
                }
              }}
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="relative flex flex-col overflow-hidden md:col-span-2 lg:col-span-6">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Ask a question</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col">
          <form onSubmit={onSubmit} className="flex flex-1 flex-col justify-between gap-4">
            <Textarea
              placeholder="Which file should I edit to change the home page?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={isLocked}
              className="min-h-[120px] flex-1"
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                size="lg"
                className="px-5"
                disabled={loading || isLocked}
              >
                Ask GitPulse !
              </Button>
            </div>
          </form>
        </CardContent>

        {isLocked && (
          <div className="bg-background/85 absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-6 text-center backdrop-blur-[2px]">
            <div className="relative flex size-16 items-center justify-center">
              <svg
                className={`absolute inset-0 size-16 -rotate-90 ${
                  isIndeterminate ? "animate-spin" : ""
                }`}
                viewBox="0 0 64 64"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-muted"
                />
                {indexing?.stage !== "empty" && indexing?.stage !== "failed" && (
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={
                      isIndeterminate ? ringCircumference * 0.72 : ringOffset
                    }
                    className="text-primary transition-[stroke-dashoffset] duration-300 ease-out"
                  />
                )}
              </svg>
              <Lock
                className={`relative z-10 size-5 ${
                  indexing?.stage === "failed"
                    ? "text-destructive"
                    : "text-primary"
                }`}
              />
            </div>

            <div className="max-w-sm space-y-1">
              <p className="text-sm font-semibold text-gray-900">
                {lockStatus.title}
              </p>
              <p className="text-muted-foreground text-xs">
                {lockStatus.detail}
              </p>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
