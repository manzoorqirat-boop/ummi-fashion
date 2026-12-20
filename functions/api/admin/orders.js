import { json } from '../../_lib.js';
import { ensureShopTables, rowToOrder } from '../../_shop.js';

// Owner: latest orders. view=active (paid, cash on delivery or UPI to check, not finished), unpaid, or all.
export async function onRequestGet({ request, env }) {
  await ensureShopTables(env);
  const view = new URL(request.url).searchParams.get('view') || 'active';
  let where = '';
  if (view === 'active') where = "WHERE payment IN ('paid','cod','upi') AND status NOT IN ('delivered','cancelled')";
  else if (view === 'unpaid') where = "WHERE payment IN ('pending','failed')";
  const { results } = await env.DB.prepare(`SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT 200`).all();
  return json(results.map(rowToOrder));
}
