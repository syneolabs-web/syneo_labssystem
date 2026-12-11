import { api, OPTIONS } from '@/lib/auth';
import { updateUserPreferences } from '@/lib/db';

export { OPTIONS };
export const POST = api(async ({ user, body }) => {
  return updateUserPreferences(user, body || {});
});
