import mongoose, { Schema, Types } from 'mongoose';
import { RETENTION_DAYS } from './config.ts';

const opts = { versionKey: false } as const;
const TTL = RETENTION_DAYS * 86400; // seconds. MongoDB removes expired docs by itself: no cron needed on Vercel

const VotingSession = new Schema({
  date: { type: String, required: true, unique: true }, // YYYY-MM-DD, Asia/Colombo
  openingTime: { type: Date }, // absent on sessions created before the opening window existed => treated as already open
  closingTime: { type: Date, required: true },
  timezone: { type: String, required: true },
  status: { type: String, enum: ['open', 'closed'], default: 'open' },
}, opts);
VotingSession.index({ closingTime: 1 }, { expireAfterSeconds: TTL });

const Team = new Schema({
  name: { type: String, required: true },
  normalizedName: { type: String, required: true },
  sessionId: { type: Schema.Types.ObjectId, required: true },
  createdAt: { type: Date, default: Date.now },
}, opts);
Team.index({ sessionId: 1, normalizedName: 1 }, { unique: true });
Team.index({ createdAt: 1 }, { expireAfterSeconds: TTL });

const Member = new Schema({
  name: { type: String, required: true },
  normalizedName: { type: String, required: true },
  teamId: { type: Schema.Types.ObjectId, required: true },
  sessionId: { type: Schema.Types.ObjectId, required: true },
  tokenHash: { type: String, required: true, index: true }, // sha256 of the cookie token
  createdAt: { type: Date, default: Date.now },
}, opts);
// One membership per employee name per session => cannot be in two teams.
Member.index({ sessionId: 1, normalizedName: 1 }, { unique: true });
Member.index({ createdAt: 1 }, { expireAfterSeconds: TTL });

const Vote = new Schema({
  memberId: { type: Schema.Types.ObjectId, required: true, unique: true }, // one vote per member; the doc existing = "I'm having lunch"
  teamId: { type: Schema.Types.ObjectId, required: true },
  sessionId: { type: Schema.Types.ObjectId, required: true },
  full: { type: Number, min: 0 }, // portions this voter chose; 0/0 or absent = "count me in" (portions from headcount)
  half: { type: Number, min: 0 },
  updatedAt: { type: Date, default: Date.now },
}, opts);
Vote.index({ sessionId: 1 });
Vote.index({ updatedAt: 1 }, { expireAfterSeconds: TTL });

// Audit log: small docs, auto-deleted with everything else.
const Log = new Schema({
  t: { type: Date, default: Date.now },
  event: { type: String, required: true },
  data: { type: Schema.Types.Mixed },
}, opts);
Log.index({ t: 1 }, { expireAfterSeconds: TTL });

const m = mongoose.models;
export const SessionModel = m.VotingSession ?? mongoose.model('VotingSession', VotingSession);
export const TeamModel = m.Team ?? mongoose.model('Team', Team);
export const MemberModel = m.Member ?? mongoose.model('Member', Member);
export const LogModel = m.Log ?? mongoose.model('Log', Log);
export const VoteModel = m.Vote ?? mongoose.model('Vote', Vote);
export type Id = Types.ObjectId;
