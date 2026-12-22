import { buildState } from '@/lib/state';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return Response.json(await buildState());
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Server error' }, { status: 500 });
  }
}
