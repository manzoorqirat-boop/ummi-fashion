import { json, fail, safeEqual } from '../../_lib.js';
import { ensureShopTables, hmacHex, alertOrder } from '../../_shop.js';

// Razorpay calls this when a payment succeeds or fails, even if the customer closed the page.
// Set it up in Razorpay: Settings > Webhooks > URL https://<your site>/api/payment/webhook,
// events order.paid, payment.captured, payment.failed, and the same secret as RAZORPAY_WEBHOOK_SECRET.
export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return fail('Webhook not set up', 503);
  const raw = await request.text();
  if (raw.length > 100000) return fail('Too large', 413);
  const sig = request.headers.get('x-razorpay-signature') || '';
  if (!safeEqual(await hmacHex(env.RAZORPAY_WEBHOOK_SECRET, raw), sig)) return fail('Bad signature', 401);
  let ev; try { ev = JSON.parse(raw); } catch (e) { return fail('Bad request'); }
  await ensureShopTables(env);

  const pay = ev && ev.payload && ev.payload.payment && ev.payload.payment.entity;
  const ord = ev && ev.payload && ev.payload.order && ev.payload.order.entity;
  const orderId = (ord && ord.id) || (pay && pay.order_id);
  if (!orderId) return json({ ok: true, ignored: true });
  const row = await env.DB.prepare('SELECT id, payment, total FROM orders WHERE rzp_order_id=?').bind(orderId).first();
  if (!row) return json({ ok: true, ignored: true });

  if (ev.event === 'order.paid' || ev.event === 'payment.captured') {
    const paid = pay ? pay.amount : ord && ord.amount_paid;
    if (Number(paid) !== row.total * 100) { console.log('Amount mismatch for ' + row.id); return json({ ok: true, ignored: true }); }
    if (row.payment !== 'paid') {
      const r = await env.DB.prepare("UPDATE orders SET payment='paid', rzp_payment_id=COALESCE(?, rzp_payment_id), updated_at=? WHERE id=? AND payment<>'paid'")
        .bind(pay ? pay.id : null, Date.now(), row.id).run();
      if (r.meta.changes === 1 && waitUntil) waitUntil(alertOrder(env, row.id, new URL(request.url).origin).catch((e) => console.log(String(e))));
    }
  } else if (ev.event === 'payment.failed') {
    await env.DB.prepare("UPDATE orders SET payment='failed', updated_at=? WHERE id=? AND payment='pending'").bind(Date.now(), row.id).run();
  }
  return json({ ok: true });
}
