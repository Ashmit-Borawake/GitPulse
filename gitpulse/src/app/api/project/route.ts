import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/server/db';
import { pollCommits } from '@/lib/github';
import { indexGithubRepo } from '@/lib/github-loader';
import {
    formatCommitSyncError,
    initProjectRuntimeStatus,
    updateCommitSyncStatus,
} from '@/lib/project-status';

export async function POST(request: Request) {
    try {
        const session = await auth.api.getSession({
            headers: request.headers,
        });

        if (!session?.user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const body = (await request.json()) as {
            projectName?: string;
            repoUrl?: string;
            githubToken?: string;
        };
        const { projectName, repoUrl } = body;
        let { githubToken } = body;
        if (githubToken === "") githubToken = undefined;

        if (!projectName || !repoUrl) {
            return NextResponse.json(
                { error: 'Invalid project data' },
                { status: 400 }
            );
        }

        // Step 1: Create a Project in Database
        const project = await db.project.create({
            data: {
                name: projectName,
                githubUrl: repoUrl, 
                githubToken: githubToken,
                userToProjects: {
                    create: {
                        userId: session.user.id,
                    }
                }
            }
        });

        initProjectRuntimeStatus(project.id);

        /**
         * Step 2: Poll Commits (Background)
         *
         * Kick off commit fetching and AI summarization in the background so
         * the user is navigated to the dashboard immediately while the commits
         * section shows a loading state for up to 30 seconds.
         */
        pollCommits(project.id, githubToken)
            .then(() => {
                updateCommitSyncStatus(project.id, 'completed');
            })
            .catch((pollError: unknown) => {
                console.error('[pollCommits] Failed to sync commits for project', project.id, ':', pollError);
                updateCommitSyncStatus(project.id, 'failed', formatCommitSyncError(pollError));
            });

        /**
         * Step 3: Index Repository for AI (Embeddings)
         *
         * Kick off the background process to chunk and embed the source code
         * for AI Q&A features. This operation can take a while for large repos,
         * so we do NOT await it. It runs independently and logs errors if it fails.
         */
        indexGithubRepo(
            project.id,
            repoUrl,
            githubToken,
        ).catch((indexError) => {
            const message = indexError instanceof Error ? indexError.message : String(indexError);
            console.error('[indexGithubRepo] Failed to index repository for project', project.id, ':', message);
        });

        return NextResponse.json(
            {
                success: true,
                project,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error('Failed to create project:', error);
        return NextResponse.json(
            { error: 'Failed to create project' },
            { status: 500 }
        );
    }
}

export async function GET(request: Request) {
    try {
        const session = await auth.api.getSession({
            headers: request.headers,
        });

        if (!session?.user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get('projectId')?.trim();

        if (projectId) {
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
                    { error: 'Project not found or access denied' },
                    { status: 403 }
                );
            }

            const teamMembers = await db.userToProject.findMany({
                where: { projectId },
                orderBy: { createdAt: 'asc' },
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            firstName: true,
                            lastName: true,
                            image: true,
                        },
                    },
                },
            });

            return NextResponse.json(teamMembers);
        }

        const projects = await db.project.findMany({
            where: {
                userToProjects: {
                    some: {
                        userId: session.user.id,
                    },
                },
                deletedAt: null,
            },
        });

        return NextResponse.json(projects);
    } catch (error) {
        console.error('Failed to fetch projects:', error);
        return NextResponse.json(
            { error: 'Failed to fetch projects' },
            { status: 500 }
        );
    }
}

export async function PATCH(request: Request) {
    try {
        const session = await auth.api.getSession({
            headers: request.headers,
        });

        if (!session?.user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const body = (await request.json().catch(() => ({}))) as {
            projectId?: string;
            name?: string;
        };
        const projectId = body.projectId?.trim();
        const isRename = typeof body.name === 'string';
        const trimmedName = body.name?.trim();

        if (!projectId) {
            return NextResponse.json(
                { error: 'projectId is required' },
                { status: 400 }
            );
        }

        if (isRename && !trimmedName) {
            return NextResponse.json(
                { error: 'Project name is required' },
                { status: 400 }
            );
        }

        // Verify the project belongs to the authenticated user before updating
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
                { error: 'Project not found or access denied' },
                { status: 403 }
            );
        }

        const project = await db.project.update({
            where: { id: projectId },
            data: isRename
                ? { name: trimmedName }
                : { deletedAt: new Date() },
        });

        return NextResponse.json(project);
    } catch (error) {
        console.error('Failed to update project:', error);
        return NextResponse.json(
            { error: 'Failed to update project' },
            { status: 500 }
        );
    }
}
