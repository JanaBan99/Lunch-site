// Data older than RETENTION_DAYS must be deleted by MongoDB itself (TTL indexes). Takes ~1-2 min (Mongo's TTL monitor runs every 60s).
//   MONGODB_DB=lunch_test node --env-file=.env.local --experimental-strip-types test/ttl.test.ts
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { SessionModel, TeamModel, MemberModel, VoteModel, LogModel } from '../lib/models.ts';
import { RETENTION_DAYS } from '../lib/config.ts';

assert.equal(process.env.MONGODB_DB, 'lunch_test', 'refusing to run against a non-test database');
await mongoose.connect(process.env.MONGODB_URI!, { dbName: 'lunch_test' });
await mongoose.connection.dropDatabase();
const models = [SessionModel, TeamModel, MemberModel, VoteModel, LogModel];
await Promise.all(models.map((m) => m.init())); // builds the real indexes

for (const m of models) {
  const ttl = (await m.collection.indexes()).filter((i) => i.expireAfterSeconds !== undefined);
  assert.deepEqual(ttl.map((i) => i.expireAfterSeconds), [RETENTION_DAYS * 86400], m.modelName + ' TTL index');
}

const day = 86400e3;
const old = new Date(Date.now() - (RETENTION_DAYS + 1) * day);
const recent = new Date(Date.now() - day);
const id = () => new mongoose.Types.ObjectId();
const field = (m: unknown) => (m === SessionModel ? 'closingTime' : m === VoteModel ? 'updatedAt' : m === LogModel ? 't' : 'createdAt');
for (const [when, tag] of [[old, 'old'], [recent, 'recent']] as const) {
  await SessionModel.collection.insertOne({ date: tag, closingTime: when, timezone: 'x', status: 'closed' });
  await TeamModel.collection.insertOne({ name: tag, normalizedName: tag, sessionId: id(), createdAt: when });
  await MemberModel.collection.insertOne({ name: tag, normalizedName: tag, teamId: id(), sessionId: id(), tokenHash: tag, createdAt: when });
  await LogModel.collection.insertOne({ t: when, event: tag, data: {} });
  await VoteModel.collection.insertOne({ memberId: id(), teamId: id(), sessionId: id(), fullQuantity: 1, halfQuantity: 0, updatedAt: when });
}
const counts = async () => Promise.all(models.map((m) => m.collection.countDocuments()));
const deadline = Date.now() + 180e3;
let c = await counts();
while (c.some((n) => n !== 1) && Date.now() < deadline) { await new Promise((r) => setTimeout(r, 10e3)); c = await counts(); }
assert.deepEqual(c, [1, 1, 1, 1, 1], 'old docs deleted, recent docs kept');
for (const m of models) assert.equal((await m.collection.findOne({}))![field(m)] instanceof Date, true);
assert.ok((await SessionModel.collection.findOne({}))!.date === 'recent');
await mongoose.connection.dropDatabase();
await mongoose.disconnect();
console.log('ttl ok');
