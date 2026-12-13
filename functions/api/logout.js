import { json, fail, getSession, cookieHeader } from '../_lib.js';
export async function onRequestPost({ request, env }) {
  if (request.headers.get('x-requested-with') !== 'ummi-admin') return fail('Bad request', 403);
  const h = await getSession(env, request);
  if (h) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(h).run();
  return json({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
}
