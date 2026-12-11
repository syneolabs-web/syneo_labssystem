import { api, OPTIONS } from '@/lib/auth';
import { deleteRecord } from '@/lib/db';

export { OPTIONS };
export const POST = api(({ body, user }) => deleteRecord(body.id, user));