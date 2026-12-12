"use client";

import React from "react";
import axios from "axios";
import { toast } from "sonner";
import { useProject } from "@/hooks/use-project";
import { useRefetch } from "@/hooks/use-refetch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function ArchiveButton() {
  const { projectId, project } = useProject();
  const refetch = useRefetch();
  const [open, setOpen] = React.useState(false);
  const [archiving, setArchiving] = React.useState(false);

  const handleArchive = async () => {
    if (!projectId || archiving) return;

    setArchiving(true);
    try {
      await axios.patch("/api/project", { projectId });
      toast.success("Project archived");
      setOpen(false);
      void refetch();
    } catch {
      toast.error("Failed to archive project");
    } finally {
      setArchiving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            disabled={!projectId || archiving}
            variant="destructive"
            className="h-auto w-fit cursor-pointer rounded-md px-4 py-3 text-xs font-medium sm:text-sm"
          >
            Archive
          </Button>
        }
      />

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archive Project</DialogTitle>
          <DialogDescription>
            Are you sure you want to archive{" "}
            <span className="text-foreground font-medium">
              {project?.name ?? "this project"}
            </span>
            ? <br />It will be removed from your sidebar.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={archiving}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!projectId || archiving}
            onClick={handleArchive}
          >
            {archiving ? "Archiving…" : "Archive"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
