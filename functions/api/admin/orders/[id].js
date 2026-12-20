import { json, fail } from '../../../_lib.js';
import { ensureShopTables, rowToOrder, STATUSES } from '../../../_shop.js';

// Owner: change an order's status, add a note, or mark a cash on delivery or UPI order as paid.
export async function onRequestPut({ request, env, params }) {
  await ensureShopTables(env);
  const row = await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(String(params.id)).first();
  if (!row) return fail('Order not found', 404);
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  let status = row.status, note = row.note || '', payment = row.payment;
  if (b.status !== undefined) { if (!STATUSES.includes(b.status)) return fail('Unknown status'); status = b.status; }
  if (b.note !== undefined) { if (typeof b.note !== 'string' || b.note.length > 500) return fail('Note is too long (max 500 characters)'); note = b.note.trim(); }
  if (b.cashReceived === true || b.markPaid === true) {
    if (row.payment !== 'cod' && row.payment !== 'upi') return fail('Only cash on delivery and UPI orders can be marked as paid here');
    payment = 'paid';
  }
  await env.DB.prepare('UPDATE orders SET status=?, note=?, payment=?, updated_at=? WHERE id=?').bind(status, note, payment, Date.now(), row.id).run();
  return json(rowToOrder({ ...row, status, note, payment, updated_at: Date.now() }));
}
