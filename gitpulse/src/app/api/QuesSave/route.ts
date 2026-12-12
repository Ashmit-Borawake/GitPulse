import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/server/db';
import type { InputJsonValue } from '@prisma/client/runtime/library';

/**
 * GET /api/QuesSave?projectId=<string>
 *
 * Fetches all saved questions for a project, including author details,
 * ordered newest-first.
 */
export async function GET(request: Request) {
    try {
        // ── 1. Authenticate ─────────────────────────────────────────────────────
        const session = await auth.api.getSession({
            headers: request.headers,
        });

        if (!session?.user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 },
            );
        }

        // ── 2. Validate query params ────────────────────────────────────────────
        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get('projectId');

        if (!projectId?.trim()) {
            return NextResponse.json(
                { error: 'projectId is required.' },
                { status: 400 },
            );
        }

        // ── 3. Authorise: confirm this user is a member of the project ───────────
        const projectAccess = await db.userToProject.findUnique({
            where: {
                userId_projectId: {
                    userId: session.user.id,
                    projectId: projectId.trim(),
                },
            },
            select: { projectId: true },
        });

        if (!projectAccess) {
            return NextResponse.json(
                { error: 'Project not found or access denied.' },
                { status: 403 },
            );
        }

        // ── 4. Fetch saved questions ────────────────────────────────────────────
        const questions = await db.question.findMany({
            where: {
                projectId: projectId.trim(),
            },
            include: {
                user: true,
            },
            orderBy: {
                createdAt: 'desc',
            },
        });

        return NextResponse.json(
            {
                success: true,
                questions,
            },
            { status: 200 },
        );
    } catch (error) {
        console.error('[QuesSave] Failed to fetch questions:', error);

        return NextResponse.json(
            { error: 'Failed to fetch questions.' },
            { status: 500 },
        );
    }
}

/**
 * POST /api/QuesSave
 *
 * Persists a generated question + answer pair to the database.
 *
 * Request body (JSON):
 *   {
 *     projectId:      string   — required, must match a project the user belongs to
 *     question:       string   — required, non-empty
 *     answer:         string   — required, non-empty
 *     filesReferences: array  — optional code-reference objects from the X-File-References header
 *   }
 *
 * The userId is always taken from the server-side session — never from the request body.
 */
export async function POST(request: Request) {
    try {
        // ── 1. Authenticate ─────────────────────────────────────────────────────
        const session = await auth.api.getSession({
            headers: request.headers,
        });

        if (!session?.user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 },
            );
        }

        // ── 2. Parse body ────────────────────────────────────────────────────────
        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: 'Invalid JSON request body.' },
                { status: 400 },
            );
        }

        const { projectId, question, answer, filesReferences } =
            body as Record<string, unknown>;

        // ── 3. Validate required fields ──────────────────────────────────────────
        if (
            typeof projectId !== 'string' ||
            !projectId.trim() ||
            typeof question !== 'string' ||
            !question.trim() ||
            typeof answer !== 'string' ||
            !answer.trim()
        ) {
            return NextResponse.json(
                { error: 'projectId, question, and answer are required.' },
                { status: 400 },
            );
        }

        // ── 4. Validate optional filesReferences ─────────────────────────────────
        if (
            filesReferences !== undefined &&
            filesReferences !== null &&
            !Array.isArray(filesReferences)
        ) {
            return NextResponse.json(
                { error: 'filesReferences must be an array or null.' },
                { status: 400 },
            );
        }

        // ── 5. Authorise: confirm this user is a member of the project ───────────
        const projectAccess = await db.userToProject.findUnique({
            where: {
                userId_projectId: {
                    userId: session.user.id,
                    projectId: projectId.trim(),
                },
            },
            select: { projectId: true },
        });

        if (!projectAccess) {
            return NextResponse.json(
                { error: 'Project not found or access denied.' },
                { status: 403 },
            );
        }

        // ── 6. Prevent duplicate saves ──────────────────────────────────────────
        const existingQuestion = await db.question.findFirst({
            where: {
                projectId: projectId.trim(),
                userId: session.user.id,
                question: question.trim(),
                answer,
            },
        });

        if (existingQuestion) {
            return NextResponse.json(
                {
                    success: true,
                    alreadySaved: true,
                    message: 'Answer already saved.',
                    question: existingQuestion,
                },
                { status: 200 },
            );
        }

        // ── 7. Persist ───────────────────────────────────────────────────────────
        const savedQuestion = await db.question.create({
            data: {
                question: question.trim(),
                answer,
                // Store the references array as JSON; null/undefined maps to Prisma JSON null.
                filesReferences: Array.isArray(filesReferences)
                    ? (filesReferences as InputJsonValue)
                    : undefined,
                projectId: projectId.trim(),
                userId: session.user.id,
            },
        });

        console.log(
            `[QuesSave] Saved question ${savedQuestion.id} for project ${projectId.trim()} by user ${session.user.id}`,
        );

        return NextResponse.json(
            {
                success: true,
                message: 'Answer saved successfully.',
                question: savedQuestion,
            },
            { status: 201 },
        );
    } catch (error) {
        console.error('[QuesSave] Failed to save answer:', error);

        return NextResponse.json(
            { error: 'Failed to save answer.' },
            { status: 500 },
        );
    }
}
