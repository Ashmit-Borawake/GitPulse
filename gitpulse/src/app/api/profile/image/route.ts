import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const rows = await db.$queryRaw<
      Array<{
        profileImage: Uint8Array | null;
        profileImageType: string | null;
      }>
    >`
      SELECT "profileImage", "profileImageType"
      FROM "User"
      WHERE "id" = ${session.user.id}
      LIMIT 1
    `;

    const user = rows[0];

    if (!user?.profileImage) {
      return new NextResponse("Not found", { status: 404 });
    }

    return new NextResponse(Buffer.from(user.profileImage), {
      status: 200,
      headers: {
        "Content-Type": user.profileImageType ?? "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to fetch profile image:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db.$executeRaw`
      UPDATE "User"
      SET "profileImage" = NULL,
          "profileImageType" = NULL
      WHERE "id" = ${session.user.id}
    `;

    await db.user.update({
      where: { id: session.user.id },
      data: { image: null },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to remove profile image:", error);
    return NextResponse.json(
      { error: "Failed to remove profile image" },
      { status: 500 },
    );
  }
}
