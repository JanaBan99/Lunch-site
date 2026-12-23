// Run: build + `MONGODB_DB=lunch_test next start -p 3100`, then
//   MONGODB_DB=lunch_test node --env-file=.env.local --experimental-strip-types test/e2e.test.ts
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

const BASE = process.env.BASE || 'http://localhost:3100';
const DB = process.env.MONGODB_DB!;
assert.equal(DB, 'lunch_test', 'refusing to run against a non-test database');

await mongoose.connect(process.env.MONGODB_URI!, { dbName: DB });
const sessions = mongoose.connection.collection('votingsessions');
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
await mongoose.connection.dropDatabase();
// Start with the session NOT yet open (opens in 1h): everything must be refused.
await sessions.insertOne({ date, openingTime: new Date(Date.now() + 3600e3), closingTime: new Date(Date.now() + 7200e3), timezone: 'Asia/Colombo', status: 'open' });

class Client {
  cookie = '';
  async call(path: string, body?: object) {
    const r = await fetch(BASE + path, {
      method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', cookie: this.cookie },
      body: body && JSON.stringify(body),
    });
    const sc = r.headers.getSetCookie()[0];
    if (sc) this.cookie = sc.split(';')[0];
    return { status: r.status, json: await r.json() };
  }
}
/* eslint-disable @typescript-eslint/no-explicit-any */
const team = (s: any, name: string) => s.teams.find((t: any) => t.name === name);

{
  const early = new Client();
  assert.equal((await early.call('/api/join', { name: 'Early', teamName: 'Early Team' })).status, 403, 'join before opening');
  assert.equal((await early.call('/api/vote', { vote: true })).status, 403, 'vote before opening');
  assert.equal((await early.call('/api/state')).json.session.phase, 'upcoming');
  await sessions.updateOne({ date }, { $set: { openingTime: new Date(Date.now() - 1000) } }); // 08:30 passes
  assert.equal((await early.call('/api/state')).json.session.phase, 'open');
}
const a = [new Client(), new Client(), new Client(), new Client(), new Client()];
let r = await a[0].call('/api/join', { name: '  Amal ', teamName: 'Team A' });
assert.equal(r.status, 200);
const teamAId = team(r.json, 'Team A').id;
for (const [i, n] of [[1, 'Nimal'], [2, 'Kasun'], [3, 'Saman'], [4, 'Jananath']] as const)
  assert.equal((await a[i].call('/api/join', { name: n, teamId: teamAId })).status, 200);

// duplicates / one team only
assert.equal((await new Client().call('/api/join', { name: 'amal', teamId: teamAId })).status, 409, 'normalized duplicate name');
assert.equal((await a[0].call('/api/join', { name: 'Other', teamName: 'Team Z' })).status, 409, 'already in a team');
assert.equal((await new Client().call('/api/join', { name: 'Zed', teamName: 'team a' })).status, 409, 'duplicate team name');
assert.equal((await new Client().call('/api/join', { name: '   ', teamName: 'X' })).status, 400, 'blank name');

// invisible / look-alike-width characters must not bypass uniqueness
for (const sneaky of ['Ama\u200Bl', 'A\u00ADmal', '\u202Eamal', 'Amal\u2800', 'ＡＭＡＬ'])
  assert.equal((await new Client().call('/api/join', { name: sneaky, teamId: teamAId })).status, 409, 'dup: ' + JSON.stringify(sneaky));
// non-JSON content type is refused; failed join must not set a cookie
const raw = await fetch(BASE + '/api/join', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ name: 'Eve', teamId: teamAId }) });
assert.equal(raw.status, 400, 'text/plain refused');
const dup = await fetch(BASE + '/api/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'amal', teamId: teamAId }) });
assert.equal(dup.status, 409);
assert.equal(dup.headers.getSetCookie().length, 0, 'no cookie on failed join');
// NoSQL-injection shaped input
assert.equal((await new Client().call('/api/join', { name: { $ne: null }, teamId: teamAId })).status, 400);
assert.equal((await new Client().call('/api/join', { name: 'Mallory', teamId: { $ne: null } })).status, 400);
assert.equal((await a[0].call('/api/vote', { vote: { $ne: null } })).status, 400);

// Team B: 4 members
const b = [new Client(), new Client(), new Client(), new Client()];
r = await b[0].call('/api/join', { name: 'Dilshan', teamName: 'Team B' });
const teamBId = team(r.json, 'Team B').id;
for (const [i, n] of [[1, 'Tharindu'], [2, 'Ruwan'], [3, 'Chamara']] as const) await b[i].call('/api/join', { name: n, teamId: teamBId });

// vote validation + auth
assert.equal((await new Client().call('/api/vote', { vote: true })).status, 401, 'no cookie');
for (const bad of [{}, { vote: 'true' }, { vote: 1 }, { vote: null }, { fullQuantity: 1, halfQuantity: 0 },
  { vote: true, full: -1 }, { vote: true, half: 1.5 }, { vote: true, full: '2' }, { vote: true, full: 51 }, { vote: true, half: { $gt: 0 } }])
  assert.equal((await a[0].call('/api/vote', bad)).status, 400, JSON.stringify(bad));
// body cannot pick another member
r = await a[0].call('/api/vote', { vote: true, memberId: 'x', teamId: teamBId });
assert.equal(r.status, 200);

// Team A: 2 voters => 1 Half (Rs. 300), Rs. 150 each; non-voters pay nothing
await a[1].call('/api/vote', { vote: true });
r = await a[0].call('/api/state');
let A = team(r.json, 'Team A');
assert.deepEqual([A.voters, A.full, A.half, A.total, A.perPerson, A.capacity, A.diff], [2, 0, 1, 300, 150, 2, 0]);
assert.equal(A.members.filter((m: { vote: unknown }) => m.vote).length, 2);
assert.deepEqual(r.json.me.vote, { full: 0, half: 0 });
assert.equal((await a[2].call('/api/state')).json.me.vote, null);

// Team B: 1 voter => 1 Half, Rs. 300, independent of A
r = await b[0].call('/api/vote', { vote: true });
assert.equal(team(r.json, 'Team B').perPerson, 300);
assert.equal(team(r.json, 'Team A').perPerson, 150);

// 3rd voter in A => 1 Full (Rs. 350)
r = await a[2].call('/api/vote', { vote: true });
A = team(r.json, 'Team A');
assert.deepEqual([A.voters, A.full, A.half, A.total], [3, 1, 0, 350]);

// voting twice never double counts; withdraw removes the vote
await a[0].call('/api/vote', { vote: true });
r = await a[2].call('/api/vote', { vote: false });
A = team(r.json, 'Team A');
assert.deepEqual([A.voters, A.full, A.half, A.total], [2, 0, 1, 300]);
assert.equal(r.json.me.vote, null);
assert.equal((await a[2].call('/api/vote', { vote: false })).status, 200, 'withdraw twice is fine');
assert.equal(await mongoose.connection.collection('votes').countDocuments(), 3, 'one vote doc per voter');

// Team B: Ruwan chooses 1 Half (feeds 2 of 3 voters) => +1 Half top-up = 2 Half, Rs. 600, Rs. 200 each
await b[1].call('/api/vote', { vote: true });
r = await b[2].call('/api/vote', { vote: true, full: 0, half: 1 });
let B = team(r.json, 'Team B');
assert.deepEqual([B.voters, B.full, B.half, B.total, B.perPerson], [3, 0, 2, 600, 200]);
assert.deepEqual(r.json.me.vote, { full: 0, half: 1 });
assert.deepEqual(B.members.find((m: { name: string }) => m.name === 'Ruwan').vote, { full: 0, half: 1 });
// changing the choice updates the same record: 1 Full feeds all 3 => no top-up
r = await b[2].call('/api/vote', { vote: true, full: 1 });
B = team(r.json, 'Team B');
assert.deepEqual([B.full, B.half, B.total], [1, 0, 350]);
await b[2].call('/api/vote', { vote: true, full: 1 }); // same choice again: not logged
assert.equal(await mongoose.connection.collection('votes').countDocuments(), 5);

// deadline enforced on the server
await sessions.updateOne({ date }, { $set: { closingTime: new Date(Date.now() - 1000) } });
assert.equal((await a[2].call('/api/vote', { vote: true })).status, 403);
assert.equal((await a[0].call('/api/vote', { vote: false })).status, 403);
assert.equal((await new Client().call('/api/join', { name: 'Late', teamId: teamAId })).status, 403);
r = await a[0].call('/api/state');
assert.equal(r.json.session.phase, 'closed');
assert.equal(team(r.json, 'Team A').total, 300, 'unchanged after close');
assert.equal((await sessions.findOne({ date }))!.status, 'closed');

// audit log
const logs = await mongoose.connection.collection('logs').find().sort({ t: 1 }).toArray();
const of = (e: string) => logs.filter((l) => l.event === e);
assert.equal(of('team_created').length, 2);
assert.equal(of('member_joined').length, 9);
assert.equal(of('vote_submitted').length, 6, 'repeat vote not logged');
assert.equal(of('vote_updated').length, 1, 'same choice again not logged');
assert.deepEqual([of('vote_updated')[0].data.full, of('vote_updated')[0].data.previous], [1, { full: 0, half: 1 }]);
assert.equal(of('vote_withdrawn').length, 1, 'repeat withdraw not logged');
assert.equal(of('vote_withdrawn')[0].data.member, 'Kasun');
assert.equal(of('member_joined')[0].data.name, 'Amal');
assert.equal(of('member_joined')[0].data.team, 'Team A');
assert.equal(of('session_closed').length, 1);
assert.deepEqual(of('vote_rejected').map((l) => l.data.reason).sort(), ['closed', 'closed', 'not_joined', 'upcoming']);
assert.ok(of('join_rejected').some((l) => l.data.reason === 'name_taken'));
assert.ok(of('join_rejected').some((l) => l.data.reason === 'upcoming'));
assert.ok(of('join_rejected').some((l) => l.data.reason === 'closed'));
assert.doesNotMatch(JSON.stringify(logs), /lt_token|tokenHash|mongodb(\+srv)?:\/\//i, 'no secrets in logs');

await mongoose.connection.dropDatabase();
await mongoose.disconnect();
console.log('e2e ok');
