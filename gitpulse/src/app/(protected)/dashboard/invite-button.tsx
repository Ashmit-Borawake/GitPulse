"use client";

import React from "react";
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { useProject } from "@/hooks/use-project";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Props = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

export default function InviteButton({
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  hideTrigger = false,
}: Props = {}) {
  const { projectId } = useProject();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;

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
      {!hideTrigger && (
        <DialogTrigger
          render={
            <Button
              disabled={!projectId}
              className="h-auto w-fit cursor-pointer rounded-md px-4 py-3 text-xs font-medium sm:text-sm"
            >
              <Plus className="size-4" />
              <span>Invite Members</span>
            </Button>
          }
        />
      )}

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

        <DialogFooter className="sm:justify-end">
          <Button
            type="button"
            onClick={handleCopy}
            disabled={!inviteUrl}
            className="cursor-pointer"
          >
            <Copy className="size-4" />
            <span>Copy Link</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
