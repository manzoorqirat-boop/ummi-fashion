import { json, fail, randomHex } from '../_lib.js';
import { ensureShopTables, lookupAllowed, sameOrigin, alertsOn, sendAlert } from '../_shop.js';

// Public reviews from real buyers. A review needs the order number and the phone it was placed with,
// the item must be in that order, and the order must be delivered. The owner approves it before it shows.

// GET ?product=id : approved reviews for one product, with the average.
export async function onRequestGet({ request, env }) {
  await ensureShopTables(env);
  const id = String(new URL(request.url).searchParams.get('product') || '').slice(0, 60);
  const { results } = await env.DB.prepare("SELECT name, city, rating, text, created_at FROM reviews WHERE product_id=? AND status='approved' ORDER BY created_at DESC LIMIT 50").bind(id).all();
  const count = results.length, avg = count ? Math.round(results.reduce((s, r) => s + r.rating, 0) / count * 10) / 10 : 0;
  return json({ count, avg, reviews: results.map((r) => ({ name: r.name, city: r.city, rating: r.rating, text: r.text, at: r.created_at })) }, 200, { 'cache-control': 'public, max-age=60' });
}

// POST {order, phone, product?, rating, text} : look up the order (no product) or save a review.
export async function onRequestPost({ request, env, waitUntil }) {
  if (!sameOrigin(request)) return fail('Bad request', 403);
  await ensureShopTables(env);
  if (!(await lookupAllowed(env, request, 15))) return fail('Too many tries. Please wait 15 minutes.', 429);
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  const orderId = String(b.order || '').trim().toUpperCase().replace(/\s+/g, '');
  let phone = String(b.phone || '').replace(/\D/g, ''); if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
  if (!/^UM\d{6}-[A-Z0-9]{4}$/.test(orderId) || !/^\d{10}$/.test(phone)) return fail('Please enter your order number and the mobile number you ordered with.');
  const o = await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(orderId).first();
  const cust = o ? JSON.parse(o.customer) : null;
  if (!o || cust.phone !== phone) return fail('We could not find that order. Please check the order number and mobile number.', 404);
  if (o.status !== 'delivered') return fail('You can review your order once it has been delivered.');
  const items = JSON.parse(o.items), ids = [...new Set(items.map((it) => it.id))];
  const done = (await env.DB.prepare('SELECT product_id FROM reviews WHERE order_id=?').bind(orderId).all()).results.map((r) => r.product_id);
  if (!b.product) return json({ items: ids.map((id) => ({ id, name: items.find((it) => it.id === id).name, reviewed: done.includes(id) })), name: cust.name.split(' ')[0] });
  const product = String(b.product);
  if (!ids.includes(product)) return fail('That item is not in this order.');
  if (done.includes(product)) return fail('You have already reviewed this item. Thank you!');
  const rating = Math.round(Number(b.rating));
  if (!(rating >= 1 && rating <= 5)) return fail('Please choose 1 to 5 stars.');
  const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 800);
  const name = (String(b.name || '').replace(/\s+/g, ' ').trim() || cust.name.split(' ')[0]).slice(0, 40);
  await env.DB.prepare('INSERT INTO reviews(id,product_id,order_id,name,city,rating,text,status,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .bind(randomHex(8), product, orderId, name, String(cust.city || '').slice(0, 40), rating, text, 'pending', Date.now()).run();
  if (alertsOn(env) && waitUntil) waitUntil(sendAlert(env, `New ${rating}-star review waiting for approval (order ${orderId}). Open: ${new URL(request.url).origin}/admin/`));
  return json({ ok: true }, 201);
}
