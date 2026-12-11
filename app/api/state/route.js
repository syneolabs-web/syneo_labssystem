import { api, OPTIONS } from '@/lib/auth';
import { getWorkspaceState } from '@/lib/db';

export const dynamic = 'force-dynamic';
export { OPTIONS };

export const GET = api(({ user }) => getWorkspaceState(user));
