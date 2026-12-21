import { json, fail, safeEqual } from '../../_lib.js';
import { ensureShopTables, hmacHex, sameOrigin, alertOrder } from '../../_shop.js';

// Public: called by the shop page after Razorpay says the payment went through.
// The signature proves the payment belongs to our Razorpay order, so nobody can mark an order paid by hand.
export async function onRequestPost({ request, env, waitUntil }) {
  if (!sameOrigin(request)) return fail('Bad request', 403);
  if (!env.RAZORPAY_KEY_SECRET) return fail('Online payment is not set up', 503);
  await ensureShopTables(env);
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  const id = String((b && b.id) || ''), oid = String((b && b.razorpay_order_id) || ''), pid = String((b && b.razorpay_payment_id) || ''), sig = String((b && b.razorpay_signature) || '');
  if (!id || id.length > 40 || !/^order_[A-Za-z0-9]{6,40}$/.test(oid) || !/^pay_[A-Za-z0-9]{6,40}$/.test(pid) || !/^[a-f0-9]{64}$/.test(sig)) return fail('Bad request');
  const row = await env.DB.prepare('SELECT id, rzp_order_id, payment, total FROM orders WHERE id=?').bind(id).first();
  if (!row || row.rzp_order_id !== oid) return fail('Order not found', 404);
  if (!safeEqual(await hmacHex(env.RAZORPAY_KEY_SECRET, `${oid}|${pid}`), sig)) return fail('The payment could not be confirmed.', 400);
  if (row.payment !== 'paid') {
    const r = await env.DB.prepare("UPDATE orders SET payment='paid', rzp_payment_id=?, updated_at=? WHERE id=? AND payment<>'paid'").bind(pid, Date.now(), id).run();
    if (r.meta.changes === 1 && waitUntil) waitUntil(alertOrder(env, id, new URL(request.url).origin).catch((e) => console.log(String(e))));
  }
  return json({ ok: true, id, total: row.total });
}
