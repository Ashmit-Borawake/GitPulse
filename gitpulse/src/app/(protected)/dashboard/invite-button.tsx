"use client";

import React from "react";
import { toast } from "sonner";
import { useProject } from "@/hooks/use-project";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function InviteButton() {
  const { projectId } = useProject();
  const [open, setOpen] = React.useState(false);

  const inviteUrl =
    typeof window !== "undefined" && projectId
      ? `${window.location.origin}/join/${projectId}`
      : "";

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy invite link");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            disabled={!projectId}
            className="h-auto w-fit cursor-pointer rounded-md px-4 py-3 text-xs font-medium sm:text-sm"
          >
            Invite Members
          </Button>
        }
      />

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite Team Members</DialogTitle>
          <DialogDescription>
            Ask them to copy and paste this link
          </DialogDescription>
        </DialogHeader>

        <Input
          readOnly
          value={inviteUrl}
          onClick={handleCopy}
          className="mt-2 cursor-pointer"
          aria-label="Project invite link"
        />
      </DialogContent>
    </Dialog>
  );
}
