import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";

type Props = {
  params: Promise<{ projectId: string }>;
};

export default async function JoinHandler({ params }: Props) {
  const { projectId } = await params;

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/auth/login");
  }

  const project = await db.project.findFirst({
    where: {
      id: projectId,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (!project) {
    redirect("/dashboard");
  }

  try {
    await db.userToProject.create({
      data: {
        userId: session.user.id,
        projectId,
      },
    });
  } catch {
    console.log("User already in project");
  }

  redirect(`/dashboard?projectId=${encodeURIComponent(projectId)}`);
}
