import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/server/db';
import { pollCommits } from '@/lib/github';
import {
    formatCommitSyncError,
    updateCommitSyncStatus,
} from '@/lib/project-status';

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
        const projectId = searchParams.get('projectId');

        if (!projectId) {
            return NextResponse.json(
                { error: 'projectId is required' },
                { status: 400 }
            );
        }

        // Step 1: Verify the project belongs to the authenticated user
        const membership = await db.userToProject.findUnique({
            where: {
                userId_projectId: {
                    userId: session.user.id,
                    projectId,
                },
            },
        });

        if (!membership) {
            return NextResponse.json(
                { error: 'Project not found or access denied' },
                { status: 403 }
            );
        }

        /**
         * Step 2: Poll New Commits in Background
         *
         * Trigger a sync with GitHub to fetch and summarize any new commits.
         * We intentionally do NOT await this so the endpoint responds immediately
         * with cached database commits; errors are logged without failing the request.
         */
        pollCommits(projectId)
            .then(() => {
                updateCommitSyncStatus(projectId, 'completed');
            })
            .catch((err: unknown) => {
                console.error(err);
                updateCommitSyncStatus(projectId, 'failed', formatCommitSyncError(err));
            });

        // Step 3: Fetch stored commits ordered from newest to oldest
        const commits = await db.commit.findMany({
            where: { projectId },
            orderBy: { commitDate: 'desc' },
        });

        return NextResponse.json(commits);
    } catch (error) {
        console.error('Failed to fetch commits:', error);
        return NextResponse.json(
            { error: 'Failed to fetch commits' },
            { status: 500 }
        );
    }
}
