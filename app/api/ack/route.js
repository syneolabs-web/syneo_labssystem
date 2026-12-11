import { api, OPTIONS } from '@/lib/auth';
import { acknowledge } from '@/lib/db';

export { OPTIONS };
export const POST = api(({ body, user }) => acknowledge(body.id, user));
