import { json, fail } from '../../_lib.js';
import { ensureShopTables, COUPON_RE } from '../../_shop.js';
// Owner: list and add coupon codes.
const out = (c) => ({ code: c.code, kind: c.kind, value: c.value, minTotal: c.min_total, maxUses: c.max_uses, uses: c.uses, endsAt: c.ends_at, active: !!c.active });
export async function onRequestGet({ env }) {
  await ensureShopTables(env);
  const { results } = await env.DB.prepare('SELECT * FROM coupons ORDER BY created_at DESC LIMIT 200').all();
  return json(results.map(out));
}
export async function onRequestPost({ request, env }) {
  await ensureShopTables(env);
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  const code = String(b.code || '').trim().toUpperCase();
  if (!COUPON_RE.test(code)) return fail('Code: 3 to 20 capital letters and numbers, e.g. EID10');
  const kind = b.kind === 'flat' ? 'flat' : 'percent';
  const value = Math.round(Number(b.value) || 0);
  if (kind === 'percent' && (value < 1 || value > 90)) return fail('Percent off must be from 1 to 90');
  if (kind === 'flat' && (value < 1 || value > 100000)) return fail('Amount off must be from 1 to 1,00,000');
  const minTotal = Math.max(0, Math.round(Number(b.minTotal) || 0)), maxUses = Math.max(0, Math.round(Number(b.maxUses) || 0));
  let endsAt = 0;
  if (b.endsOn) { if (!/^\d{4}-\d{2}-\d{2}$/.test(b.endsOn)) return fail('End date is not valid'); endsAt = Date.parse(b.endsOn + 'T23:59:59+05:30'); }
  if (await env.DB.prepare('SELECT 1 AS x FROM coupons WHERE code=?').bind(code).first()) return fail('That code already exists');
  await env.DB.prepare('INSERT INTO coupons(code,kind,value,min_total,max_uses,uses,ends_at,active,created_at) VALUES(?,?,?,?,?,0,?,1,?)')
    .bind(code, kind, value, minTotal, maxUses, endsAt, Date.now()).run();
  return json({ ok: true }, 201);
}
