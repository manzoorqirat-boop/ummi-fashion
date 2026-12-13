import { json, fail, checkCredentials, createSession, cookieHeader, SESSION_MAX_AGE, clientIp } from '../_lib.js';
const WINDOW = 15 * 60 * 1000, MAX_PER_IP = 6, MAX_TOTAL = 40;

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return fail('Bad request', 403);
  const ip = clientIp(request), since = Date.now() - WINDOW;
  await env.DB.prepare('DELETE FROM login_attempts WHERE ts<?').bind(since).run();
  const a = await env.DB.prepare('SELECT SUM(ip=?) AS mine, COUNT(*) AS total FROM login_attempts WHERE ts>=?').bind(ip, since).first();
  if ((a.mine || 0) >= MAX_PER_IP || (a.total || 0) >= MAX_TOTAL) return fail('Too many attempts. Please wait 15 minutes and try again.', 429);
  let body; try { body = await request.json(); } catch (e) { return fail('Bad request'); }
  if (typeof body.password !== 'string' || body.password.length > 200) return fail('Bad request');
  if (!(await checkCredentials(env, body.username, body.password))) {
    await env.DB.prepare('INSERT INTO login_attempts(ip,ts) VALUES(?,?)').bind(ip, Date.now()).run();
    return fail('Wrong username or password.', 401);
  }
  await env.DB.prepare('DELETE FROM login_attempts WHERE ip=?').bind(ip).run();
  const token = await createSession(env);
  return json({ ok: true }, 200, { 'set-cookie': cookieHeader(token, SESSION_MAX_AGE) });
}
