import { json } from '../../_lib.js';
import { ensureShopTables, rowToOrder } from '../../_shop.js';

// Owner: orders. view=active (to send), unpaid, refund (cancelled but paid), or all.
// q searches by order number, phone or name. format=csv downloads them as a spreadsheet.
const VIEWS = {
  active: "payment IN ('paid','cod','upi') AND status NOT IN ('delivered','cancelled')",
  unpaid: "payment IN ('pending','failed')",
  refund: "status='cancelled' AND payment='paid' AND method IN ('online','upi')",
  all: '1=1',
};
const csvCell = (v) => { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };

export async function onRequestGet({ request, env }) {
  await ensureShopTables(env);
  const url = new URL(request.url);
  const view = VIEWS[url.searchParams.get('view')] ? url.searchParams.get('view') : 'active';
  const q = (url.searchParams.get('q') || '').trim().slice(0, 40);
  const csv = url.searchParams.get('format') === 'csv';
  let where = VIEWS[view], binds = [];
  if (q) { where += " AND (id LIKE ? OR json_extract(customer,'$.phone') LIKE ? OR lower(json_extract(customer,'$.name')) LIKE ?)"; const like = '%' + q.replace(/[%_]/g, '') + '%'; binds = [like.toUpperCase(), like, like.toLowerCase()]; }
  const { results } = await env.DB.prepare(`SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT ${csv ? 5000 : 200}`).bind(...binds).all();
  const orders = results.map(rowToOrder);
  if (!csv) return json(orders);
  const day = (t) => new Date(t + 5.5 * 3600e3).toISOString().replace('T', ' ').slice(0, 16);
  const rows = [['Order', 'Date (India time)', 'Status', 'Payment', 'Method', 'Items', 'Subtotal', 'Delivery', 'Discount', 'Total', 'Name', 'Phone', 'Email', 'Address', 'City', 'State', 'Pincode', 'Payment ID', 'Note']]
    .concat(orders.map((o) => [o.id, day(o.createdAt), o.status, o.payment, o.method,
      o.items.map((it) => `${it.name} (${it.colour}${it.option ? ', ' + it.option : ''}) x ${it.n}`).join('; '),
      o.subtotal, o.delivery, o.discount || 0, o.total, o.customer.name, o.customer.phone, o.customer.email, o.customer.address, o.customer.city, o.customer.state, o.customer.pincode, o.paymentId, o.note]));
  return new Response('\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n'), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="ummi-orders-${view}.csv"`, 'cache-control': 'no-store' },
  });
}
