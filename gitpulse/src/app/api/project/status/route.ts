import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import { getProjectRuntimeStatus } from "@/lib/project-status";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");

    if (!projectId) {
      return NextResponse.json(
        { error: "projectId is required" },
        { status: 400 }
      );
    }

    const membership = await db.userToProject.findUnique({
      where: {
        userId_projectId: {
          userId: session.user.id,
          projectId,
        },
      },
      select: { projectId: true },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "Project not found or access denied" },
        { status: 403 }
      );
    }

    const runtime = getProjectRuntimeStatus(projectId);

    // If indexing is actively tracked in memory (not "idle"), return it directly.
    if (runtime && runtime.indexing.stage !== "idle") {
      return NextResponse.json(runtime);
    }

    // Fallback to DB when indexing isn't in memory (e.g. after server restart
    // or when only commit sync status was written into memory).
    const [embeddingCount, commitCount] = await Promise.all([
      db.sourceCodeEmbedding.count({ where: { projectId } }),
      runtime
        ? Promise.resolve(0)
        : db.commit.count({ where: { projectId } }),
    ]);

    return NextResponse.json({
      indexing: {
        stage: embeddingCount > 0 ? "ready" : "empty",
        totalChunks: embeddingCount,
        embeddedChunks: embeddingCount,
        insertedChunks: embeddingCount,
        progressPercent: embeddingCount > 0 ? 100 : 0,
        error: null,
      },
      commits: runtime?.commits ?? {
        status: commitCount > 0 ? "completed" : "idle",
        error: null,
      },
      updatedAt: runtime?.updatedAt ?? Date.now(),
    });
  } catch (error) {
    console.error("Failed to fetch project status:", error);
    return NextResponse.json(
      { error: "Failed to fetch project status" },
      { status: 500 }
    );
  }
}
