import { json, fail } from '../_lib.js';
import { ensureShopTables, couponDiscount, lookupAllowed } from '../_shop.js';
// Public: checks a coupon code at checkout and says how much it takes off.
export async function onRequestGet({ request, env }) {
  await ensureShopTables(env);
  if (!(await lookupAllowed(env, request, 30))) return fail('Too many tries. Please wait a few minutes.', 429);
  const u = new URL(request.url);
  const subtotal = Math.max(0, Math.round(Number(u.searchParams.get('subtotal')) || 0));
  const r = await couponDiscount(env, u.searchParams.get('code'), subtotal);
  return r.ok ? json({ code: r.code, discount: r.discount, label: r.label || '' }) : fail(r.message);
}
