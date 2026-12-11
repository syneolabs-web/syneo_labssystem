import { api, OPTIONS } from '@/lib/auth';
import { clockAction } from '@/lib/db';

export { OPTIONS };
export const POST = api(({ body, user }) => clockAction(body.action, user.id, body));
