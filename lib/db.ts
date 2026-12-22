import mongoose from 'mongoose';

// Cached on globalThis so dev reloads and warm serverless invocations reuse one connection.
const g = globalThis as unknown as { _mongoose?: { p: Promise<typeof mongoose> | null } };
const cache = (g._mongoose ??= { p: null });

export function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  cache.p ??= mongoose
    .connect(uri, { dbName: process.env.MONGODB_DB || 'lunch', bufferCommands: false, maxPoolSize: 5 })
    .then(async (m) => { await Promise.all(Object.values(m.models).map((x) => x.init())); return m; }) // unique indexes exist before first write
    .catch((e) => { cache.p = null; throw e; });
  return cache.p;
}
