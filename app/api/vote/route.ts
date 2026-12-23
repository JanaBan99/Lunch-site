import { connect } from '@/lib/db';
import { VoteModel } from '@/lib/models';
import { getSession, getMe, blocked } from '@/lib/session';
import { buildState } from '@/lib/state';
import { MAX_QTY } from '@/lib/config';
import { fail, readJson } from '@/lib/http';
import { logEvent } from '@/lib/log';

export const dynamic = 'force-dynamic';

const qty = (v: unknown) => (v === undefined ? 0 : typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_QTY ? v : null);

// Body: { vote: true } = count me in (portions from headcount), { vote: true, full, half } = I choose the portions,
// { vote: false } = withdraw. The voter is taken from the cookie, never from the body.
export async function POST(req: Request) {
  try {
    await connect();
    const body = await readJson(req);
    const vote = body?.vote;
    const full = qty(body?.full);
    const half = qty(body?.half);
    if (typeof vote !== 'boolean' || full === null || half === null) {
      await logEvent('vote_rejected', { reason: 'invalid_body' }, req, false);
      return fail(`Send { "vote": true } (optionally with "full" and "half", whole numbers 0 to ${MAX_QTY}) or { "vote": false }.`);
    }

    const s = await getSession();
    const gate = blocked(s.phase);
    if (gate) { await logEvent('vote_rejected', { reason: s.phase, vote }, req); return gate; }
    const me = await getMe(s.id);
    if (!me) { await logEvent('vote_rejected', { reason: 'not_joined' }, req); return fail('Join a team first.', 401); }

    const who = { member: me.name, memberId: String(me._id), teamId: String(me.teamId) };
    if (vote) {
      // memberId is unique => voting again updates the one record, never creates a second.
      const before = await VoteModel.findOneAndUpdate(
        { memberId: me._id },
        { $set: { full, half, updatedAt: new Date() }, $setOnInsert: { teamId: me.teamId, sessionId: s.id } },
        { upsert: true, returnDocument: 'before' },
      ).lean();
      const prev = before && { full: before.full ?? 0, half: before.half ?? 0 };
      if (!prev) await logEvent('vote_submitted', { ...who, full, half }, req);
      else if (prev.full !== full || prev.half !== half) await logEvent('vote_updated', { ...who, full, half, previous: prev }, req);
    } else if ((await VoteModel.deleteOne({ memberId: me._id })).deletedCount) {
      await logEvent('vote_withdrawn', who, req);
    }
    return Response.json(await buildState());
  } catch (e) {
    console.error(e);
    return fail('Server error', 500);
  }
}
