import { json, fail, checkPassword, setSetting, newSalt, deriveHash, getSession } from '../../_lib.js';
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  if (typeof b.current !== 'string' || typeof b.next !== 'string') return fail('Bad request');
  if (b.next.length < 10) return fail('The new password must be at least 10 characters.');
  if (b.next.length > 200) return fail('The new password is too long.');
  if (!(await checkPassword(env, b.current))) return fail('Your current password is not correct.', 403);
  const salt = newSalt();
  await setSetting(env, 'pw_salt', salt);
  await setSetting(env, 'pw_hash', await deriveHash(b.next, salt));
  const me = await getSession(env, request);
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash<>?').bind(me).run(); // sign out everywhere else
  return json({ ok: true });
}
