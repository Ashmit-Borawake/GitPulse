"use client";

import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useProject } from "@/hooks/use-project";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, History, MessageSquareText } from "lucide-react";
import Link from "next/link";
import React from "react";

type SavedQuestionSummary = {
  id: string;
  createdAt: string;
  question: string;
};

export default function SavedQuestionsCard() {
  const { projectId } = useProject();

  const { data: questions, isLoading } = useQuery({
    queryKey: ["questions", projectId],
    queryFn: async () => {
      const res = await fetch(
        `/api/QuesSave?projectId=${encodeURIComponent(projectId)}`,
      );
      if (!res.ok) {
        throw new Error("Failed to fetch saved questions.");
      }
      const data = (await res.json()) as {
        questions?: SavedQuestionSummary[];
      };
      return data.questions ?? [];
    },
    enabled: Boolean(projectId),
  });

  const recentQuestions = questions?.slice(0, 2) ?? [];
  const totalCount = questions?.length ?? 0;

  return (
    <Card className="flex flex-col md:col-span-1 lg:col-span-3">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="text-primary size-4 shrink-0" />
            <CardTitle>Q&amp;A History</CardTitle>
          </div>
          <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium">
            {totalCount} saved
          </span>
        </div>
        <CardDescription>
          Revisit saved answers &amp; code references
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="space-y-2">
          {isLoading ? (
            <>
              <div className="bg-muted h-10 animate-pulse rounded-md" />
              <div className="bg-muted h-10 animate-pulse rounded-md" />
            </>
          ) : recentQuestions.length > 0 ? (
            recentQuestions.map((q) => (
              <Link
                key={q.id}
                href="/QA"
                className="hover:bg-muted/60 block rounded-md border px-2.5 py-2 transition-colors"
              >
                <p className="truncate text-xs font-medium text-gray-800">
                  {q.question}
                </p>
                <p className="text-muted-foreground mt-0.5 text-[11px]">
                  {new Date(q.createdAt).toLocaleDateString()}
                </p>
              </Link>
            ))
          ) : (
            <div className="bg-muted/30 flex flex-col items-center justify-center rounded-md border border-dashed px-3 py-4 text-center">
              <MessageSquareText className="text-muted-foreground mb-1.5 size-5" />
              <p className="text-muted-foreground text-xs">
                No saved questions yet. Save answers to build your knowledge
                base.
              </p>
            </div>
          )}
        </div>

        <Link
          href="/QA"
          className={cn(buttonVariants({ variant: "default" }), "w-full justify-between")}
        >
          <span>Saved Questions</span>
          <ArrowRight className="size-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
