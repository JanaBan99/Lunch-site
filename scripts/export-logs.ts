// Writes the audit log from MongoDB to a readable file (default: last 14 days).
//   npm run logs            -> logs/export-YYYY-MM-DD.log
//   npm run logs -- 2       -> only the last 2 days
import { mkdir, writeFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import { TIMEZONE } from '../lib/config.ts';

const days = Number(process.argv[2]) || 14;
await mongoose.connect(process.env.MONGODB_URI!, { dbName: process.env.MONGODB_DB || 'lunch' });
const rows = await mongoose.connection.collection('logs').find({ t: { $gte: new Date(Date.now() - days * 86400e3) } }).sort({ t: 1 }).toArray();
const local = (d: Date) => d.toLocaleString('sv-SE', { timeZone: TIMEZONE });
const lines = rows.map((r) => {
  const d = (r.data ?? {}) as Record<string, unknown>;
  return `${local(r.t)}  ${String(r.event).padEnd(16)} ${Object.entries(d).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' ')}`;
});
await mkdir('logs', { recursive: true });
const file = `logs/export-${new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date())}.log`;
await writeFile(file, `# Lunch Together audit log, times in ${TIMEZONE}, last ${days} day(s), ${rows.length} events\n` + lines.join('\n') + '\n');
console.log(`${rows.length} events written to ${file}`);
await mongoose.disconnect();
