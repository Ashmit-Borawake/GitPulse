"use client";

import React from "react";
import axios from "axios";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Bot,
  CreditCard,
  LayoutDashboard,
  Pencil,
  Plus,
  Presentation,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useProject } from "@/hooks/use-project";
import { useRefetch } from "@/hooks/use-refetch";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

const items = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Q&A",
    url: "/QA",
    icon: Bot,
  },
  {
    title: "Analytics",
    url: "/Analytics",
    icon: Presentation,
  },
  {
    title: "Billing",
    url: "/billing",
    icon: CreditCard,
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { open, toggleSidebar } = useSidebar();
  const { projects, projectId, setProjectId, isLoading } = useProject();
  const refetch = useRefetch();

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await axios.get<{
        id: string;
        name: string;
        firstName: string | null;
        lastName: string | null;
        image: string | null;
      }>("/api/profile");
      return res.data;
    },
  });

  const joinedProfileName = [
    profile?.firstName?.trim(),
    profile?.lastName?.trim(),
  ]
    .filter(Boolean)
    .join(" ");
  const trimmedProfileName = profile?.name?.trim();
  const profileFullName =
    joinedProfileName.length > 0
      ? joinedProfileName
      : trimmedProfileName && trimmedProfileName.length > 0
        ? trimmedProfileName
        : "Profile";
  const profileInitial = profileFullName[0]?.toUpperCase() ?? "U";
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [editingProject, setEditingProject] = React.useState<{
    id: string;
    name: string;
  } | null>(null);
  const [newName, setNewName] = React.useState("");
  const [renaming, setRenaming] = React.useState(false);

  const openRenameDialog = (project: { id: string; name: string }) => {
    setEditingProject(project);
    setNewName(project.name);
    setRenameOpen(true);
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!editingProject || !trimmed || renaming) return;

    setRenaming(true);
    try {
      await axios.patch("/api/project", {
        projectId: editingProject.id,
        name: trimmed,
      });
      toast.success("Project renamed");
      setRenameOpen(false);
      void refetch();
    } catch {
      toast.error("Failed to rename project");
    } finally {
      setRenaming(false);
    }
  };

  const hasNoProjects = !isLoading && projects && projects.length === 0;
  return (
    <Sidebar collapsible="icon" variant="floating">
      <SidebarHeader>
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            {open ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/GitPulseLogo.png"
                alt="GitPulse"
                className="h-8 w-8 rounded-md object-cover"
              />
            ) : (
              <div
                className="group hover:bg-primary hover:text-primary-foreground flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-md"
                onClick={toggleSidebar}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/GitPulseLogo.png"
                  alt="GitPulse"
                  className="h-8 w-8 object-cover group-hover:hidden"
                />
                <PanelLeftOpen className="hidden h-5 w-5 group-hover:block" />
              </div>
            )}
            <h1 className="text-primary/80 text-xl font-bold group-data-[collapsible=icon]:hidden">
              GitPulse
            </h1>
          </div>
          {open && (
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleSidebar}
              className="text-sidebar-foreground/70 hover:text-sidebar-foreground h-8 w-8"
            >
              <PanelLeftClose />
            </Button>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Application</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const isProjectRequired = [
                  "/dashboard",
                  "/QA",
                  "/Analytics",
                ].includes(item.url);
                const isDisabled = isProjectRequired && hasNoProjects;

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      render={
                        isDisabled ? (
                          <div
                            className="cursor-pointer list-none"
                            onClick={() =>
                              toast.error("Please Create Project First !")
                            }
                          />
                        ) : (
                          <Link
                            href={item.url}
                            className={cn(
                              {
                                "!bg-primary !text-white":
                                  pathname === item.url,
                              },
                              "list-none",
                            )}
                          />
                        )
                      }
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Your Projects</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {projects?.map((project) => {
                return (
                  <SidebarMenuItem
                    key={project.id}
                    className="group/project relative flex items-center"
                  >
                    <SidebarMenuButton
                      className={cn(
                        "cursor-pointer pr-7 group-data-[collapsible=icon]:!p-1",
                        {
                          "bg-gray-100 hover:bg-gray-100":
                            project.id === projectId,
                        },
                      )}
                      onClick={() => {
                        setProjectId(project.id);
                        if (pathname !== "/dashboard") {
                          router.push("/dashboard");
                        }
                      }}
                    >
                      <div
                        className={cn(
                          "text-primary flex size-6 shrink-0 items-center justify-center rounded-sm border bg-white text-xs",
                          {
                            "bg-primary text-white": project.id === projectId,
                          },
                        )}
                      >
                        {project.name[0]}
                      </div>
                      <span className="truncate group-data-[collapsible=icon]:hidden">
                        {project.name}
                      </span>
                    </SidebarMenuButton>
                    <button
                      type="button"
                      aria-label={`Rename ${project.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openRenameDialog(project);
                      }}
                      className="text-muted-foreground hover:text-foreground hover:bg-muted absolute right-1.5 flex size-6 cursor-pointer items-center justify-center rounded-sm opacity-60 transition-opacity group-hover/project:opacity-100 group-data-[collapsible=icon]:hidden"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  </SidebarMenuItem>
                );
              })}
              <div className="h-2"></div>
              <SidebarMenuItem>
                <SidebarMenuButton
                  variant="outline"
                  render={<Link href="/create-project" />}
                >
                  <Plus />
                  <span className="group-data-[collapsible=icon]:hidden">
                    Create Project
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="group/profile cursor-pointer bg-gray-100 hover:bg-gray-100 group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center"
              render={<Link href="/profile" />}
            >
              {profile?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.image}
                  alt={profileFullName}
                  className="size-8 shrink-0 rounded-full border object-cover"
                />
              ) : (
                <div className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                  {profileInitial}
                </div>
              )}
              <span className="truncate font-medium group-data-[collapsible=icon]:hidden">
                {profileFullName}
              </span>
              <Pencil className="text-muted-foreground ml-auto size-3.5 shrink-0 opacity-60 transition-opacity group-hover/profile:opacity-100 group-data-[collapsible=icon]:hidden" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Project</DialogTitle>
            <DialogDescription>
              Enter a new name for{" "}
              <span className="text-foreground font-medium">
                {editingProject?.name ?? "this project"}
              </span>
              .
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRename}>
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Project name"
              disabled={renaming}
              autoFocus
            />

            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                disabled={renaming}
                onClick={() => setRenameOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  renaming ||
                  !newName.trim() ||
                  newName.trim() === editingProject?.name
                }
              >
                {renaming ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Sidebar>
  );
}
