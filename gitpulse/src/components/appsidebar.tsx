"use client";

import {
  Sidebar,
  SidebarContent,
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
  Bot,
  CreditCard,
  LayoutDashboard,
  Plus,
  Presentation,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useProject } from "@/hooks/use-project";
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

  const hasNoProjects = !isLoading && projects && projects.length === 0;
  return (
    <Sidebar collapsible="icon" variant="floating">
      <SidebarHeader>
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            {open ? (
              <div className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-md font-bold">
                G
              </div>
            ) : (
              <div
                className="group bg-primary text-primary-foreground hover:bg-primary/90 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md font-bold"
                onClick={toggleSidebar}
              >
                <span className="group-hover:hidden">G</span>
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
                  <SidebarMenuItem key={project.id}>
                    <SidebarMenuButton
                      className={cn(
                        "cursor-pointer group-data-[collapsible=icon]:!p-1",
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
                      <span className="group-data-[collapsible=icon]:hidden">
                        {project.name}
                      </span>
                    </SidebarMenuButton>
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
    </Sidebar>
  );
}
