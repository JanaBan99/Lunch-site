import { connect } from '@/lib/db';
import { VoteModel } from '@/lib/models';
import { getSession, getMe, blocked } from '@/lib/session';
import { buildState } from '@/lib/state';
import { fail, readJson } from '@/lib/http';
import { logEvent } from '@/lib/log';

export const dynamic = 'force-dynamic';

// Body: { vote: true } to vote (I'm having lunch), { vote: false } to withdraw. The voter is taken from the cookie, never from the body.
export async function POST(req: Request) {
  try {
    await connect();
    const body = await readJson(req);
    const vote = body?.vote;
    if (typeof vote !== 'boolean') { await logEvent('vote_rejected', { reason: 'invalid_body' }, req, false); return fail('Send { "vote": true } or { "vote": false }.'); }

    const s = await getSession();
    const gate = blocked(s.phase);
    if (gate) { await logEvent('vote_rejected', { reason: s.phase, vote }, req); return gate; }
    const me = await getMe(s.id);
    if (!me) { await logEvent('vote_rejected', { reason: 'not_joined' }, req); return fail('Join a team first.', 401); }

    // memberId is unique => voting twice never creates a second record.
    const changed = vote
      ? (await VoteModel.updateOne({ memberId: me._id }, { $setOnInsert: { teamId: me.teamId, sessionId: s.id, updatedAt: new Date() } }, { upsert: true })).upsertedCount
      : (await VoteModel.deleteOne({ memberId: me._id })).deletedCount;
    if (changed) await logEvent(vote ? 'vote_submitted' : 'vote_withdrawn', { member: me.name, memberId: String(me._id), teamId: String(me.teamId) }, req);
    return Response.json(await buildState());
  } catch (e) {
    console.error(e);
    return fail('Server error', 500);
  }
}
