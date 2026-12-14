"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { MessageSquareText, Search } from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useProject } from "@/hooks/use-project";
import { cn } from "@/lib/utils";

type SavedQuestionSummary = {
  id: string;
  question: string;
  createdAt: string;
};

export function SearchBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { projects, projectId, setProjectId } = useProject();
  const [open, setOpen] = React.useState(false);

  const isQAPage = pathname === "/QA";

  const { data: questions, isLoading: questionsLoading } = useQuery({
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
    enabled: isQAPage && Boolean(projectId),
  });

  const hasNoSavedQuestions =
    isQAPage && !questionsLoading && (!questions || questions.length === 0);
  const isDisabled = isQAPage && (questionsLoading || hasNoSavedQuestions);

  const placeholder = isQAPage
    ? questionsLoading
      ? "Loading saved questions..."
      : hasNoSavedQuestions
        ? "No saved questions to search"
        : "Search saved questions..."
    : "Search projects...";

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!isDisabled) {
          setOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDisabled]);

  return (
    <>
      <button
        type="button"
        disabled={isDisabled}
        onClick={() => setOpen(true)}
        className={cn(
          "bg-background text-muted-foreground hover:bg-muted/40 flex h-9 flex-1 items-center justify-between rounded-md border px-3 text-sm transition-colors",
          isDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Search className="size-4 shrink-0 opacity-60" />
          <span className="truncate">{placeholder}</span>
        </span>
        <kbd className="bg-muted text-muted-foreground hidden shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium sm:inline-block">
          Ctrl K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <Command>
          <CommandInput placeholder={placeholder} />
          <CommandList>
            <CommandEmpty>
              {isQAPage ? "No saved questions found." : "No projects found."}
            </CommandEmpty>

            {isQAPage ? (
              <CommandGroup heading="Saved Questions">
                {questions?.map((q) => (
                  <CommandItem
                    key={q.id}
                    value={`${q.question} ${q.id}`}
                    onSelect={() => {
                      setOpen(false);
                      router.push(`/QA?questionId=${encodeURIComponent(q.id)}`);
                    }}
                    className="cursor-pointer"
                  >
                    <MessageSquareText className="text-muted-foreground size-4 shrink-0" />
                    <span className="flex-1 truncate">{q.question}</span>
                    <span className="text-muted-foreground ml-2 shrink-0 text-xs">
                      {new Date(q.createdAt).toLocaleDateString()}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : (
              <CommandGroup heading="Projects">
                {projects?.map((project) => (
                  <CommandItem
                    key={project.id}
                    value={`${project.name} ${project.id}`}
                    onSelect={() => {
                      setProjectId(project.id);
                      setOpen(false);
                      if (pathname !== "/dashboard") {
                        router.push("/dashboard");
                      }
                    }}
                    className="cursor-pointer"
                  >
                    <div
                      className={cn(
                        "text-primary flex size-5 shrink-0 items-center justify-center rounded-sm border bg-white text-xs font-medium",
                        {
                          "bg-primary text-white": project.id === projectId,
                        },
                      )}
                    >
                      {project.name[0]?.toUpperCase()}
                    </div>
                    <span className="flex-1 truncate">{project.name}</span>
                    {project.id === projectId && (
                      <span className="text-muted-foreground text-xs">
                        Current
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
