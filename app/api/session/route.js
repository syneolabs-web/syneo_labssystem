import { api, getAuthUser, OPTIONS } from '@/lib/auth';
import { getWorkspaceDefaults, signupOpen, userCount } from '@/lib/db';

export { OPTIONS };

export const GET = api(async ({ request }) => ({
  user: await getAuthUser(request),
  needsSetup: (await userCount()) === 0,
  signupOpen: await signupOpen(),
  workspaceDefaults: await getWorkspaceDefaults()
}), { auth: 'none' });