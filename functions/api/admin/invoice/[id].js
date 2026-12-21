import { fail } from '../../../_lib.js';
import { ensureShopTables, rowToOrder } from '../../../_shop.js';
import { getDetails } from '../../../_policy.js';
import { page, html, esc } from '../../../_page.js';
// Owner: a printable bill for one order (open it and use the phone's Print or Share > Print to save as PDF).
export async function onRequestGet({ env, params }) {
  await ensureShopTables(env);
  const r = await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(String(params.id)).first();
  if (!r) return fail('Order not found', 404);
  const o = rowToOrder(r), d = await getDetails(env), c = o.customer;
  const rs = (n) => '&#8377;' + Number(n).toLocaleString('en-IN');
  const day = new Date(o.createdAt + 5.5 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('-');
  const pay = { paid: 'Paid', cod: 'Cash on delivery', upi: 'UPI (being checked)', pending: 'Not paid', failed: 'Not paid', refunded: 'Refunded' }[o.payment] || o.payment;
  return html(page({
    title: 'Bill ' + o.id, noindex: true,
    body: `<style>@media print{header,.noprint{display:none}body{background:#fff}.card{border:0}}</style>
<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><h1 style="margin:0">Ummi Fashion Style</h1>
<p class="muted">${esc(d.name || '')}<br>${esc(d.address || '')}<br>${esc(d.phone || '')}${d.email ? ' &middot; ' + esc(d.email) : ''}${d.gstin ? '<br>GSTIN ' + esc(d.gstin) : ''}</p></div>
<div style="text-align:right"><b>Bill</b><br>${esc(o.id)}<br>${day}<br>${esc(pay)}</div></div>
<h2>Bill to</h2><p>${esc(c.name)}<br>${esc(c.address)}<br>${esc(c.city)}, ${esc(c.state)} ${esc(c.pincode)}<br>${esc(c.phone)}</p>
<table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>
${o.items.map((it) => `<tr><td>${esc(it.name)} (${esc(it.colour)}${it.option ? ', ' + esc(it.option) : ''})</td><td>${it.n}</td><td>${rs(it.unit)}</td><td>${rs(it.amount)}</td></tr>`).join('')}
<tr><td colspan="3">Items total</td><td>${rs(o.subtotal)}</td></tr>
${o.discount ? `<tr><td colspan="3">Discount${o.coupon ? ' (' + esc(o.coupon) + ')' : ''}</td><td>&minus;${rs(o.discount)}</td></tr>` : ''}
<tr><td colspan="3">Delivery</td><td>${o.delivery ? rs(o.delivery) : 'Free'}</td></tr>
<tr><th colspan="3" style="color:#2f2a38">Total</th><th style="color:#2f2a38">${rs(o.total)}</th></tr></tbody></table>
<p class="muted" style="margin-top:12px">Prices include all taxes. Thank you for shopping with us.</p></div>
<button class="noprint" onclick="window.print()">Print or save as PDF</button>`,
  }), 0);
}
