import { json, fail } from '../_lib.js';
import { ensureShopTables, lookupAllowed, sameOrigin } from '../_shop.js';
// Public: a customer checks their order with the order number and the mobile number used.
const STEP = { new: 'Order received', confirmed: 'Confirmed', shipped: 'Sent', delivered: 'Delivered', cancelled: 'Cancelled' };
const PAY = { paid: 'Paid', cod: 'Cash on delivery', upi: 'UPI payment being checked', pending: 'Payment not finished', failed: 'Payment did not go through', refunded: 'Refunded' };
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail('Bad request', 403);
  await ensureShopTables(env);
  if (!(await lookupAllowed(env, request, 12))) return fail('Too many tries. Please wait 15 minutes, or ask us on WhatsApp.', 429);
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  const id = String((b && b.id) || '').trim().toUpperCase().replace(/\s+/g, '');
  let phone = String((b && b.phone) || '').replace(/\D/g, '');
  if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
  if (!/^UM\d{6}-[A-Z0-9]{4}$/.test(id) || !/^\d{10}$/.test(phone)) return fail('Please enter your order number (like UM261221-K7Q4) and your 10-digit mobile number.');
  const r = await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(id).first();
  if (!r || JSON.parse(r.customer).phone !== phone) return fail('We could not find that order. Please check the order number and mobile number, or ask us on WhatsApp.', 404);
  const items = JSON.parse(r.items);
  return json({
    id: r.id, placed: r.created_at, updated: r.updated_at, status: r.status, step: STEP[r.status] || r.status,
    payment: PAY[r.payment] || r.payment, total: r.total, tracking: r.tracking || '',
    items: items.map((it) => ({ name: it.name, colour: it.colour, option: it.option || '', n: it.n })),
  });
}
