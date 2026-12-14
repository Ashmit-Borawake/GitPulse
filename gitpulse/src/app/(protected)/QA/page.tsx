"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import MDEditor from "@uiw/react-md-editor";
import { useProject } from "@/hooks/use-project";
import AskQuestionCard from "../dashboard/ask-question-card";
import CodeReferences, {
  type CodeFileReference,
} from "../dashboard/code-references";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type SavedQuestion = {
  id: string;
  createdAt: string;
  question: string;
  answer: string;
  filesReferences: CodeFileReference[] | null;
  user?: {
    name?: string | null;
    image?: string | null;
  } | null;
};

export default function QAPage() {
  const { projectId } = useProject();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchedQuestionId = searchParams.get("questionId");
  const [questionIndex, setQuestionIndex] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const sheetContentRef = React.useRef<HTMLDivElement>(null);

  //auto scroll sheet answer to top
  React.useEffect(() => {
    if (!open) return;
    const resetScroll = () => {
      if (sheetContentRef.current) {
        sheetContentRef.current.scrollTop = 0;
      }
    };
    resetScroll();
    const frame = requestAnimationFrame(resetScroll);
    return () => cancelAnimationFrame(frame);
  }, [open, questionIndex]);

  const { data: questions, isLoading } = useQuery({
    queryKey: ["questions", projectId],
    queryFn: async () => {
      const res = await fetch(
        `/api/QuesSave?projectId=${encodeURIComponent(projectId)}`,
      );
      if (!res.ok) {
        throw new Error("Failed to fetch saved questions.");
      }
      const data = (await res.json()) as { questions?: SavedQuestion[] };
      return data.questions ?? [];
    },
    enabled: Boolean(projectId),
  });

  const question = questions?.[questionIndex];

  React.useEffect(() => {
    if (!searchedQuestionId || !questions?.length) return;
    const idx = questions.findIndex((q) => q.id === searchedQuestionId);
    if (idx !== -1) {
      setQuestionIndex(idx);
      setOpen(true);
    }
  }, [searchedQuestionId, questions]);

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen && searchedQuestionId) {
          router.replace("/QA");
        }
      }}
    >
      <AskQuestionCard />
      <div className="h-4" />
      <h1 className="text-xl font-semibold">Saved Questions</h1>
      <div className="h-2" />

      <div className="flex flex-col gap-2">
        {isLoading && (
          <p className="text-muted-foreground text-sm">
            Loading saved questions…
          </p>
        )}

        {!isLoading && (!questions || questions.length === 0) && (
          <p className="text-muted-foreground text-sm">
            No saved questions yet. Ask a question above and click &ldquo;Save
            Answer&rdquo; to see it here.
          </p>
        )}

        {questions?.map((q, index) => (
          <React.Fragment key={q.id}>
            <SheetTrigger
              onClick={() => setQuestionIndex(index)}
              className="w-full cursor-pointer text-left"
            >
              <div className="flex items-center gap-4 rounded-lg border bg-white p-4 shadow">
                {q.user?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="h-[30px] w-[30px] shrink-0 rounded-full object-cover"
                    height={30}
                    width={30}
                    src={q.user.image}
                    alt={q.user.name ?? "User"}
                  />
                ) : (
                  <div className="bg-primary text-primary-foreground flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                    {q.user?.name?.[0]?.toUpperCase() ?? "U"}
                  </div>
                )}

                <div className="flex min-w-0 flex-col text-left">
                  <div className="flex items-center gap-2">
                    <p className="line-clamp-1 text-lg font-medium text-gray-700">
                      {q.question}
                    </p>
                    <span className="text-xs whitespace-nowrap text-gray-400">
                      {new Date(q.createdAt).toLocaleDateString()}
                      {" , "}
                      {new Date(q.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </span>
                  </div>
                  <p className="line-clamp-1 text-sm text-gray-500">
                    {q.answer}
                  </p>
                </div>
              </div>
            </SheetTrigger>
          </React.Fragment>
        ))}
      </div>

      {question && (
        <SheetContent
          ref={sheetContentRef}
          initialFocus={sheetContentRef}
          tabIndex={-1}
          className="w-full overflow-y-auto outline-none sm:w-[70vw] sm:max-w-[70vw] data-[side=right]:sm:max-w-[70vw]"
        >
          <SheetHeader>
            <SheetTitle className="text-2xl font-bold leading-snug">
              {question.question}
            </SheetTitle>
            <div data-color-mode="light" className="mt-2">
              <MDEditor.Markdown
                source={question.answer}
                className="w-full rounded-lg p-4 text-sm"
              />
            </div>
            {Array.isArray(question.filesReferences) &&
              question.filesReferences.length > 0 &&
              projectId && (
                <div className="mt-4">
                  <CodeReferences
                    filesReferences={question.filesReferences}
                    projectId={projectId}
                  />
                </div>
              )}
          </SheetHeader>
        </SheetContent>
      )}
    </Sheet>
  );
}
