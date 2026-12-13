import { json } from '../_lib.js';
// Public: the product list shown on the website.
export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT json FROM products ORDER BY position ASC, rowid ASC').all();
  return json(results.map((r) => JSON.parse(r.json)), 200, { 'cache-control': 'no-cache' });
}
