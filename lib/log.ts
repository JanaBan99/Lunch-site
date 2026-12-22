import { appendFile, mkdir } from 'node:fs/promises';
import { LogModel } from './models.ts';
import { TIMEZONE } from './config.ts';

/**
 * Audit log. Every event goes to:
 *  1. stdout as one JSON line (Vercel > Logs, or the dev terminal)
 *  2. logs/lunch.log when running on your own machine (Vercel's disk is read-only/ephemeral)
 *  3. the MongoDB `logs` collection (auto-deleted after RETENTION_DAYS) unless persist=false
 * Never pass tokens, cookies or connection strings in `data`. Logging must never break a request.
 */
export async function logEvent(event: string, data: Record<string, unknown> = {}, req?: Request, persist = true) {
  try {
    const now = new Date();
    const ip = req?.headers.get('x-forwarded-for')?.split(',')[0].trim();
    const entry = { t: now.toISOString(), local: now.toLocaleString('sv-SE', { timeZone: TIMEZONE }), event, ...data, ...(ip && { ip }) };
    const line = JSON.stringify(entry);
    console.log(line);
    const jobs: Promise<unknown>[] = [];
    if (!process.env.VERCEL) jobs.push(mkdir('logs', { recursive: true }).then(() => appendFile('logs/lunch.log', line + '\n')));
    if (persist) jobs.push(LogModel.collection.insertOne({ t: now, event, data: { ...data, ...(ip && { ip }) } }));
    await Promise.allSettled(jobs);
  } catch (e) {
    console.error('log failed', e instanceof Error ? e.message : e);
  }
}
