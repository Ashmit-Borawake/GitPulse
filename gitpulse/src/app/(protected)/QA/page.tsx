"use client";

import React from "react";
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
  const [questionIndex, setQuestionIndex] = React.useState(0);

  const { data: questions, isLoading } = useQuery({
    queryKey: ["questions", projectId],
    queryFn: async () => {
      const res = await fetch(
        `/api/QASave?projectId=${encodeURIComponent(projectId)}`,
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

  return (
    <Sheet>
      <AskQuestionCard />
      <div className="h-4" />
      <h1 className="text-xl font-semibold">Saved Questions</h1>
      <div className="h-2" />

      <div className="flex flex-col gap-2">
        {isLoading && (
          <p className="text-sm text-muted-foreground">
            Loading saved questions…
          </p>
        )}

        {!isLoading && (!questions || questions.length === 0) && (
          <p className="text-sm text-muted-foreground">
            No saved questions yet. Ask a question above and click &ldquo;Save
            Answer&rdquo; to see it here.
          </p>
        )}

        {questions?.map((q, index) => (
          <React.Fragment key={q.id}>
            <SheetTrigger
              onClick={() => setQuestionIndex(index)}
              className="w-full text-left cursor-pointer"
            >
              <div className="flex items-center gap-4 bg-white rounded-lg p-4 shadow border">
                {q.user?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="rounded-full h-[30px] w-[30px] object-cover shrink-0"
                    height={30}
                    width={30}
                    src={q.user.image}
                    alt={q.user.name ?? "User"}
                  />
                ) : (
                  <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold">
                    {q.user?.name?.[0]?.toUpperCase() ?? "U"}
                  </div>
                )}

                <div className="text-left flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-gray-700 line-clamp-1 text-lg font-medium">
                      {q.question}
                    </p>
                    <span className="text-xs text-gray-400 whitespace-nowrap">
                      {new Date(q.createdAt).toLocaleDateString()}{" , "}
                      {new Date(q.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </span>
                  </div>
                  <p className="text-gray-500 line-clamp-1 text-sm">
                    {q.answer}
                  </p>
                </div>
              </div>
            </SheetTrigger>
          </React.Fragment>
        ))}
      </div>

      {question && (
        <SheetContent className="w-full sm:w-[50vw] sm:max-w-[50vw] data-[side=right]:sm:max-w-[50vw] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{question.question}</SheetTitle>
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
