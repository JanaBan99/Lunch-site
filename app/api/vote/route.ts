import { connect } from '@/lib/db';
import { VoteModel } from '@/lib/models';
import { getSession, getMe, blocked } from '@/lib/session';
import { buildState } from '@/lib/state';
import { MAX_QTY } from '@/lib/config';
import { fail, readJson } from '@/lib/http';

export const dynamic = 'force-dynamic';

const qty = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_QTY ? v : null);

// Body: { fullQuantity, halfQuantity }. The voter is taken from the cookie, never from the body.
export async function POST(req: Request) {
  try {
    await connect();
    const body = await readJson(req);
    const fullQuantity = qty(body?.fullQuantity);
    const halfQuantity = qty(body?.halfQuantity);
    if (fullQuantity === null || halfQuantity === null) return fail(`Quantities must be whole numbers from 0 to ${MAX_QTY}.`);

    const s = await getSession();
    const gate = blocked(s.phase);
    if (gate) return gate;
    const me = await getMe(s.id);
    if (!me) return fail('Join a team first.', 401);

    // Upsert on memberId (unique) => updating never creates a second record.
    await VoteModel.updateOne(
      { memberId: me._id },
      { $set: { teamId: me.teamId, sessionId: s.id, fullQuantity, halfQuantity, updatedAt: new Date() } },
      { upsert: true },
    );
    return Response.json(await buildState());
  } catch (e) {
    console.error(e);
    return fail('Server error', 500);
  }
}
