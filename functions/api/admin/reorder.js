import { json, fail } from '../../_lib.js';
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  if (!Array.isArray(b.ids) || b.ids.length > 300 || b.ids.some((x) => typeof x !== 'string')) return fail('Bad request');
  await env.DB.batch(b.ids.map((id, i) => env.DB.prepare('UPDATE products SET position=? WHERE id=?').bind(i + 1, id)));
  return json({ ok: true });
}
