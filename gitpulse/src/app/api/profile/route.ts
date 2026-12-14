import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [user, savedQuestionsCount, projectsCount] = await Promise.all([
      db.user.findUnique({
        where: { id: session.user.id },
        select: {
          id: true,
          name: true,
          firstName: true,
          lastName: true,
          email: true,
          image: true,
          credits: true,
          createdAt: true,
        },
      }),
      db.question.count({
        where: { userId: session.user.id },
      }),
      db.userToProject.count({
        where: {
          userId: session.user.id,
          project: { deletedAt: null },
        },
      }),
    ]);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...user,
      savedQuestionsCount,
      projectsCount,
    });
  } catch (error) {
    console.error("Failed to fetch profile:", error);
    return NextResponse.json(
      { error: "Failed to fetch profile" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const contentType = request.headers.get("content-type") ?? "";
    const updateData: {
      name?: string;
      firstName?: string | null;
      lastName?: string | null;
      image?: string;
    } = {};

    let imageBuffer: Buffer | null = null;
    let imageType: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("image");
      const firstNameRaw = formData.get("firstName");
      const lastNameRaw = formData.get("lastName");

      if (file instanceof File && file.size > 0) {
        if (!file.type.startsWith("image/")) {
          return NextResponse.json(
            { error: "Only image files are allowed" },
            { status: 400 },
          );
        }
        if (file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: "Image must be 5MB or smaller" },
            { status: 400 },
          );
        }

        const arrayBuffer = await file.arrayBuffer();
        imageBuffer = Buffer.from(arrayBuffer);
        imageType = file.type;
        updateData.image = `/api/profile/image?v=${Date.now()}`;
      }

      if (typeof firstNameRaw === "string") {
        updateData.firstName = firstNameRaw.trim() || null;
      }
      if (typeof lastNameRaw === "string") {
        updateData.lastName = lastNameRaw.trim() || null;
      }
    } else {
      const body = (await request.json().catch(() => ({}))) as {
        firstName?: string;
        lastName?: string;
      };

      if (typeof body.firstName === "string") {
        updateData.firstName = body.firstName.trim() || null;
      }
      if (typeof body.lastName === "string") {
        updateData.lastName = body.lastName.trim() || null;
      }
    }

    if (
      updateData.firstName !== undefined ||
      updateData.lastName !== undefined
    ) {
      const existing = await db.user.findUnique({
        where: { id: session.user.id },
        select: { firstName: true, lastName: true },
      });

      const nextFirst =
        updateData.firstName !== undefined
          ? updateData.firstName
          : existing?.firstName;
      const nextLast =
        updateData.lastName !== undefined
          ? updateData.lastName
          : existing?.lastName;
      const fullName = [nextFirst, nextLast].filter(Boolean).join(" ").trim();

      if (!fullName) {
        return NextResponse.json(
          { error: "First name or last name is required" },
          { status: 400 },
        );
      }
      updateData.name = fullName;
    }

    if (Object.keys(updateData).length === 0 && !imageBuffer) {
      return NextResponse.json(
        { error: "No valid fields provided to update" },
        { status: 400 },
      );
    }

    if (imageBuffer) {
      await db.$executeRaw`
        UPDATE "User"
        SET "profileImage" = ${imageBuffer},
            "profileImageType" = ${imageType}
        WHERE "id" = ${session.user.id}
      `;
    }

    const updated = await db.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        firstName: true,
        lastName: true,
        email: true,
        image: true,
        credits: true,
        createdAt: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update profile:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 },
    );
  }
}
