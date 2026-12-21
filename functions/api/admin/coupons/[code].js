import { json, fail } from '../../../_lib.js';
import { ensureShopTables } from '../../../_shop.js';
// Owner: switch a coupon on or off, or delete it.
export async function onRequestPut({ request, env, params }) {
  await ensureShopTables(env);
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  const r = await env.DB.prepare('UPDATE coupons SET active=? WHERE code=?').bind(b.active ? 1 : 0, String(params.code)).run();
  return r.meta.changes ? json({ ok: true }) : fail('Coupon not found', 404);
}
export async function onRequestDelete({ env, params }) {
  await ensureShopTables(env);
  await env.DB.prepare('DELETE FROM coupons WHERE code=?').bind(String(params.code)).run();
  return json({ ok: true });
}
