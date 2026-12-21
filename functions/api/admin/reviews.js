import { json } from '../../_lib.js';
import { ensureShopTables } from '../../_shop.js';
// Owner: reviews waiting for approval first, then the rest.
export async function onRequestGet({ env }) {
  await ensureShopTables(env);
  const { results } = await env.DB.prepare("SELECT * FROM reviews ORDER BY (status='pending') DESC, created_at DESC LIMIT 200").all();
  const names = new Map((await env.DB.prepare('SELECT id, json FROM products').all()).results.map((r) => [r.id, JSON.parse(r.json).name]));
  return json(results.map((r) => ({ id: r.id, product: r.product_id, productName: names.get(r.product_id) || r.product_id, order: r.order_id, name: r.name, city: r.city, rating: r.rating, text: r.text, status: r.status, at: r.created_at })));
}
