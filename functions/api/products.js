import { json } from '../_lib.js';
import { ensureShopTables } from '../_shop.js';
// Public: the product list shown on the website, with the average of approved reviews from real buyers.
export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT json FROM products ORDER BY position ASC, rowid ASC').all();
  let stats = new Map();
  try {
    await ensureShopTables(env);
    const r = await env.DB.prepare("SELECT product_id, COUNT(*) AS n, AVG(rating) AS a FROM reviews WHERE status='approved' GROUP BY product_id").all();
    stats = new Map(r.results.map((x) => [x.product_id, { count: x.n, avg: Math.round(x.a * 10) / 10 }]));
  } catch (e) { console.log('review stats: ' + e); }
  return json(results.map((r) => { const p = JSON.parse(r.json); const s = stats.get(p.id); if (s) p.rv = s; return p; }), 200, { 'cache-control': 'no-cache' });
}
