"use client";

import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  Activity,
  ArrowRight,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
} from "lucide-react";
import Link from "next/link";
import React from "react";

const pulseMetrics = [
  {
    label: "Merged PRs",
    value: "0",
    icon: GitMerge,
  },
  {
    label: "Open PRs",
    value: "0",
    icon: GitPullRequest,
  },
];

export default function AnalyticsCard() {
  return (
    <Card className="flex flex-col md:col-span-1 lg:col-span-3">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="text-primary size-4 shrink-0" />
            <CardTitle>Analytics</CardTitle>
          </div>
          <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium">
            Last 7 days
          </span>
        </div>
        <CardDescription>
          PRs, commits &amp; repository pulse
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="grid flex-1 grid-cols-2 grid-rows-[auto_1fr] gap-2">
          {pulseMetrics.map((metric) => (
            <div
              key={metric.label}
              className="bg-muted/30 flex flex-col gap-1 rounded-md border px-2.5 py-2"
            >
              <div className="flex items-center gap-1.5">
                <metric.icon className="size-3.5 shrink-0 text-black" />
                <span className="text-sm font-semibold">{metric.value}</span>
              </div>
              <span className="text-muted-foreground truncate text-[11px]">
                {metric.label}
              </span>
            </div>
          ))}
          <div className="bg-muted/30 col-span-2 flex items-center justify-between rounded-md border px-2.5 py-2">
            <div className="flex items-center gap-1.5">
              <GitCommitHorizontal className="size-4 shrink-0 text-black" />
              <span className="text-muted-foreground text-xs">
                Total Commits
              </span>
            </div>
            <span className="text-sm font-semibold">0</span>
          </div>
        </div>

        <Link
          href="/Analytics"
          className={cn(buttonVariants({ variant: "default" }), "w-full justify-between")}
        >
          <span>View Analytics</span>
          <ArrowRight className="size-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
