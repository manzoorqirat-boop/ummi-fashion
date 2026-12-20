import { json } from '../_lib.js';
import { shopSettings } from '../_shop.js';

// Public: which ways to pay are switched on, and the delivery charge.
export async function onRequestGet({ env }) {
  const s = await shopSettings(env);
  return json(s, 200, { 'cache-control': 'no-cache' });
}
