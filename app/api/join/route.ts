import { connect } from '@/lib/db';
import { TeamModel, MemberModel } from '@/lib/models';
import { getSession, getMe, blocked, makeToken, setToken, cleanName, norm } from '@/lib/session';
import { buildState } from '@/lib/state';
import { fail, readJson } from '@/lib/http';
import { logEvent } from '@/lib/log';

export const dynamic = 'force-dynamic';

const isDup = (e: unknown) => (e as { code?: number }).code === 11000;

// Body: { name, teamId } to join, or { name, teamName } to create a team and join it.
export async function POST(req: Request) {
  try {
    await connect();
    const body = await readJson(req);
    if (!body) { await logEvent('join_rejected', { reason: 'invalid_body' }, req, false); return fail('Invalid request.'); }
    const name = cleanName(body.name);
    if (!name) { await logEvent('join_rejected', { reason: 'missing_name' }, req, false); return fail('Please enter your name.'); }

    const s = await getSession();
    const gate = blocked(s.phase);
    if (gate) { await logEvent('join_rejected', { reason: s.phase, name }, req); return gate; }
    const existing = await getMe(s.id);
    if (existing) { await logEvent('join_rejected', { reason: 'already_in_team', name, existing: existing.name }, req); return fail('You are already in a team today.', 409); }

    let teamId;
    let created = false;
    let teamLabel = '';
    if (typeof body.teamName === 'string') {
      const teamName = cleanName(body.teamName);
      if (!teamName) { await logEvent('join_rejected', { reason: 'missing_team_name', name }, req, false); return fail('Please enter a team name.'); }
      try {
        teamId = (await TeamModel.create({ name: teamName, normalizedName: norm(teamName), sessionId: s.id }))._id;
        created = true;
        teamLabel = teamName;
      } catch (e) {
        if (isDup(e)) { await logEvent('join_rejected', { reason: 'team_name_taken', name, team: teamName }, req); return fail('A team with that name already exists.', 409); }
        throw e;
      }
    } else {
      const team = typeof body.teamId === 'string' && /^[a-f\d]{24}$/i.test(body.teamId)
        ? await TeamModel.findOne({ _id: body.teamId, sessionId: s.id }) : null;
      if (!team) { await logEvent('join_rejected', { reason: 'unknown_team', name }, req, false); return fail('Please select a team.'); }
      teamId = team._id;
      teamLabel = team.name;
    }

    const { token, tokenHash } = makeToken();
    try {
      await MemberModel.create({ name, normalizedName: norm(name), teamId, sessionId: s.id, tokenHash });
    } catch (e) {
      // Don't leave an empty team behind (but never delete one somebody else already joined).
      if (created && !(await MemberModel.exists({ teamId }))) await TeamModel.deleteOne({ _id: teamId });
      if (isDup(e)) { await logEvent('join_rejected', { reason: 'name_taken', name, team: teamLabel }, req); return fail('That name is already taken today.', 409); }
      throw e;
    }
    await setToken(token); // only after the member exists
    if (created) await logEvent('team_created', { team: teamLabel, teamId: String(teamId), by: name }, req);
    await logEvent('member_joined', { name, team: teamLabel, teamId: String(teamId), createdTeam: created }, req);
    return Response.json(await buildState());
  } catch (e) {
    console.error(e);
    return fail('Server error', 500);
  }
}
