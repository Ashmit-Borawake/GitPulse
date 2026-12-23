"use client";

import React from "react";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";
import { useProject } from "@/hooks/use-project";
import { useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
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
import InviteButton from "./invite-button";

type TeamMember = {
  id: string;
  createdAt: string;
  userId: string;
  projectId: string;
  user: {
    id: string;
    name: string;
    firstName: string | null;
    lastName: string | null;
    image: string | null;
  };
};

function getMemberFullName(user: TeamMember["user"]): string {
  const joined = [user.firstName?.trim(), user.lastName?.trim()]
    .filter(Boolean)
    .join(" ");
  if (joined.length > 0) return joined;
  return user.name?.trim() || "Unknown User";
}

export default function TeamMembers() {
  const { projectId } = useProject();
  const { data: session } = useSession();
  const [open, setOpen] = React.useState(false);
  const [inviteOpen, setInviteOpen] = React.useState(false);

  const { data: members, isLoading } = useQuery({
    queryKey: ["team-members", projectId],
    queryFn: async () => {
      const response = await axios.get<TeamMember[]>("/api/project", {
        params: { projectId },
      });
      return response.data;
    },
    enabled: !!projectId,
  });

  const totalMembers = members?.length ?? 0;

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            disabled={!projectId}
            className="h-auto w-fit cursor-pointer rounded-md px-4 py-3 text-xs font-medium sm:text-sm"
          >
            <Users className="size-4" />
            <span>Team Members</span>
          </Button>
        }
      />

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Team Members</DialogTitle>
          <DialogDescription>
            {isLoading
              ? "Loading members..."
              : `Total members: ${totalMembers}`}
          </DialogDescription>
        </DialogHeader>

        <div
          className={cn(
            "space-y-2",
            totalMembers > 4 && "max-h-60 overflow-y-auto pr-1",
          )}
        >
          {isLoading ? (
            <div className="space-y-2">
              <div className="bg-muted h-12 animate-pulse rounded-md" />
              <div className="bg-muted h-12 animate-pulse rounded-md" />
            </div>
          ) : totalMembers === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-sm">
              No team members found.
            </p>
          ) : (
            members?.map((member, index) => {
              const fullName = getMemberFullName(member.user);
              const initial = fullName[0]?.toUpperCase() ?? "U";
              const isOwner = index === 0;
              const isCurrentUser = member.userId === session?.user?.id;

              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {member.user.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={member.user.image}
                        alt={fullName}
                        className="size-8 shrink-0 rounded-full border object-cover"
                      />
                    ) : (
                      <div className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                        {initial}
                      </div>
                    )}
                    <span className="truncate text-sm font-medium">
                      {fullName}
                    </span>
                    {isCurrentUser && (
                      <span className="bg-muted text-muted-foreground shrink-0 rounded-full px-2 py-0.5 text-xs font-medium">
                        You
                      </span>
                    )}
                  </div>

                  {isOwner && (
                    <span className="bg-primary/10 text-primary shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                      Owner
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>

        <DialogFooter className="sm:justify-end">
          <Button
            type="button"
            disabled={!projectId}
            onClick={() => {
              setOpen(false);
              setInviteOpen(true);
            }}
            className="h-auto w-fit cursor-pointer rounded-md px-4 py-3 text-xs font-medium sm:text-sm"
          >
            <Plus className="size-4" />
            <span>Invite Members</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <InviteButton
      open={inviteOpen}
      onOpenChange={setInviteOpen}
      hideTrigger
    />
  </>
  );
}
