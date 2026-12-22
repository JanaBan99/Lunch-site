export const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** Parse a small JSON body. Requiring application/json forces a CORS preflight on cross-site requests (CSRF guard). */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return null;
  const text = await req.text();
  if (text.length > 2000) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch { return null; }
}
