import { json, fail } from '../../../_lib.js';
import { ensureShopTables } from '../../../_shop.js';
// Owner: approve or hide a review, or delete it.
export async function onRequestPut({ request, env, params }) {
  await ensureShopTables(env);
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  if (!['approved', 'hidden', 'pending'].includes(b.status)) return fail('Unknown status');
  const r = await env.DB.prepare('UPDATE reviews SET status=? WHERE id=?').bind(b.status, String(params.id)).run();
  return r.meta.changes ? json({ ok: true }) : fail('Review not found', 404);
}
export async function onRequestDelete({ env, params }) {
  await ensureShopTables(env);
  await env.DB.prepare('DELETE FROM reviews WHERE id=?').bind(String(params.id)).run();
  return json({ ok: true });
}
