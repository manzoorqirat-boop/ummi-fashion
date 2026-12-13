import { json, fail, cleanProduct, isInvalid, mediaKeys, cleanupMedia } from '../../../_lib.js';
async function load(env, id) {
  const row = await env.DB.prepare('SELECT json FROM products WHERE id=?').bind(String(id)).first();
  return row ? JSON.parse(row.json) : null;
}
export async function onRequestPut({ request, env, params }) {
  const old = await load(env, params.id);
  if (!old) return fail('Product not found', 404);
  let raw; try { raw = await request.json(); } catch (e) { return fail('Bad request'); }
  let p; try { p = cleanProduct(raw, old.id); } catch (e) { if (isInvalid(e)) return fail(e.message); throw e; }
  await env.DB.prepare('UPDATE products SET json=?, updated_at=? WHERE id=?').bind(JSON.stringify(p), Date.now(), old.id).run();
  const now = mediaKeys(p);
  await cleanupMedia(env, [...mediaKeys(old)].filter((k) => !now.has(k)));
  return json(p);
}
export async function onRequestDelete({ env, params }) {
  const old = await load(env, params.id);
  if (!old) return fail('Product not found', 404);
  await env.DB.prepare('DELETE FROM products WHERE id=?').bind(old.id).run();
  await cleanupMedia(env, [...mediaKeys(old)]);
  return json({ ok: true });
}
