import { TeamModel, MemberModel, VoteModel } from './models.ts';
import { getSession, getMe } from './session.ts';
import { calcTeam } from './calc.ts';

export async function buildState() {
  const s = await getSession();
  const me = await getMe(s.id);
  const [teams, members, votes] = await Promise.all([
    TeamModel.find({ sessionId: s.id }).sort({ createdAt: 1 }).lean(),
    MemberModel.find({ sessionId: s.id }).sort({ createdAt: 1 }).lean(),
    VoteModel.find({ sessionId: s.id }).lean(),
  ]);
  const voted = new Set(votes.map((v) => String(v.memberId)));
  return {
    session: { date: s.date, openingTime: s.openingTime.toISOString(), closingTime: s.closingTime.toISOString(), phase: s.phase, now: Date.now() },
    me: me && { memberId: String(me._id), name: me.name, teamId: String(me.teamId), voted: voted.has(String(me._id)) },
    teams: teams.map((t) => {
      const ms = members.filter((m) => String(m.teamId) === String(t._id));
      return {
        id: String(t._id), name: t.name,
        members: ms.map((m) => ({ id: String(m._id), name: m.name, voted: voted.has(String(m._id)) })),
        ...calcTeam(ms.filter((m) => voted.has(String(m._id))).length),
      };
    }),
  };
}
export type AppState = Awaited<ReturnType<typeof buildState>>;
