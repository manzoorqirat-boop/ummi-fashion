import { json, fail } from '../../../_lib.js';
import { ensureShopTables, rowToOrder, STATUSES, takeStock, giveBackStock } from '../../../_shop.js';

// Owner: change an order's status, add a note, or mark a cash on delivery or UPI order as paid.
export async function onRequestPut({ request, env, params }) {
  await ensureShopTables(env);
  const row = await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(String(params.id)).first();
  if (!row) return fail('Order not found', 404);
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  let status = row.status, note = row.note || '', payment = row.payment, tracking = row.tracking || '';
  if (b.tracking !== undefined) { if (typeof b.tracking !== 'string' || b.tracking.length > 200) return fail('Tracking is too long (max 200 characters)'); tracking = b.tracking.replace(/\s+/g, ' ').trim(); }
  if (b.status !== undefined) { if (!STATUSES.includes(b.status)) return fail('Unknown status'); status = b.status; }
  if (b.note !== undefined) { if (typeof b.note !== 'string' || b.note.length > 500) return fail('Note is too long (max 500 characters)'); note = b.note.trim(); }
  if (b.markRefunded === true) {
    if (status !== 'cancelled' || row.payment !== 'paid') return fail('Only a cancelled order that was paid can be marked as refunded');
    payment = 'refunded';
  }
  if (b.cashReceived === true || b.markPaid === true) {
    if (row.payment !== 'cod' && row.payment !== 'upi') return fail('Only cash on delivery and UPI orders can be marked as paid here');
    payment = 'paid';
  }
  // Nothing leaves the shop before the money is there: UPI must be checked, and online payment must have gone through.
  if ((status === 'shipped' || status === 'delivered') && status !== row.status) {
    if (payment === 'upi') return fail('Check the UPI payment in your bank app and tap "UPI received" before you mark this order as sent.', 409);
    if (payment === 'pending' || payment === 'failed') return fail('This order is not paid yet, so it cannot be sent.', 409);
  }
  // Cancelling puts the items back in stock; reopening a cancelled order takes them again.
  const items = JSON.parse(row.items);
  if (status === 'cancelled' && row.status !== 'cancelled') await giveBackStock(env, items);
  if (status !== 'cancelled' && row.status === 'cancelled') {
    const { results } = await env.DB.prepare('SELECT id, json FROM products').all();
    const byId = new Map(results.map((r) => [r.id, JSON.parse(r.json)]));
    const lines = [];
    for (const it of items) {
      const p = byId.get(it.id); if (!p) continue;
      let ci = p.colours.findIndex((c) => c[0] === it.colour);
      if (ci < 0) continue;
      lines.push({ id: it.id, ci, n: it.n, name: it.name, colour: it.colour });
    }
    const st = await takeStock(env, lines, byId);
    if (!st.ok) return fail('Not enough stock to reopen this order. ' + st.message.replace('Please lower the quantity.', '').replace('Please remove it from your cart.', ''), 409);
  }
  await env.DB.prepare('UPDATE orders SET status=?, note=?, payment=?, tracking=?, updated_at=? WHERE id=?').bind(status, note, payment, tracking, Date.now(), row.id).run();
  return json(rowToOrder({ ...row, status, note, payment, tracking, updated_at: Date.now() }));
}
