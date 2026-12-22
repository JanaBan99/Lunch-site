import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { connect } from './db.ts';
import { SessionModel, MemberModel } from './models.ts';
import { TIMEZONE, OPEN_HOUR, OPEN_MINUTE, CLOSE_HOUR, CLOSE_MINUTE, COLOMBO_OFFSET } from './config.ts';
import { fail } from './http.ts';
import { logEvent } from './log.ts';

const COOKIE = 'lt_token';
const hash = (t: string) => createHash('sha256').update(t).digest('hex');

/** Today's shared voting session (created on first request of the day). */
export async function getSession() {
  await connect();
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date()); // YYYY-MM-DD
  const at = (h: number, m: number) => new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${COLOMBO_OFFSET}`);
  const openingTime = at(OPEN_HOUR, OPEN_MINUTE);
  const closingTime = at(CLOSE_HOUR, CLOSE_MINUTE);
  const find = () => SessionModel.findOneAndUpdate(
    { date }, { $setOnInsert: { date, openingTime, closingTime, timezone: TIMEZONE, status: 'open' } },
    { upsert: true, returnDocument: 'after', includeResultMetadata: true });
  let r;
  try { r = await find(); } catch (e) { if ((e as { code?: number }).code !== 11000) throw e; r = await find(); } // concurrent first request
  const s = r.value!;
  if (!r.lastErrorObject?.updatedExisting) await logEvent('session_created', { date, opens: openingTime.toISOString(), closes: closingTime.toISOString() });
  const now = Date.now(); // server clock is the authority
  const opening = s.openingTime ?? new Date(0);
  const phase: Phase = now >= s.closingTime.getTime() ? 'closed' : now >= opening.getTime() ? 'open' : 'upcoming'; // closed at exactly 10:30:00.000
  if (phase === 'closed' && s.status !== 'closed') { s.status = 'closed'; await s.save(); await logEvent('session_closed', { date }); }
  return { id: s._id, date: s.date, openingTime: opening, closingTime: s.closingTime, phase };
}

export type Phase = 'upcoming' | 'open' | 'closed';

/** null when voting is open, otherwise the error response to return. */
export const blocked = (phase: Phase) =>
  phase === 'open' ? null : fail(phase === 'upcoming' ? 'Voting has not opened yet. It opens at 8:30 AM (Sri Lanka time).' : 'Voting is closed.', 403);

/** The member identified by the secure cookie, in today's session. Name alone never authorizes. */
export async function getMe(sessionId: unknown) {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[a-f\d]{64}$/.test(token)) return null;
  return MemberModel.findOne({ sessionId, tokenHash: hash(token) });
}

/** Make a token; the cookie is only set (setToken) after the member row was saved. */
export function makeToken() {
  const token = randomBytes(32).toString('hex');
  return { token, tokenHash: hash(token) };
}
export async function setToken(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24,
  });
}

/** Strip control/format/invisible characters (zero-width, bidi, soft hyphen, braille blank), collapse spaces, cap by code points. */
export function cleanName(v: unknown, max = 40) {
  if (typeof v !== 'string') return '';
  const s = v.normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u2800\u3164\u115f\u1160]/gu, '').replace(/\s+/g, ' ').replace(/[<>]/g, '').trim();
  return Array.from(s).slice(0, max).join('').trim();
}
export const norm = (s: string) => s.toLocaleLowerCase('en');
