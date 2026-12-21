import { json } from '../_lib.js';
import { shopSettings } from '../_shop.js';
import { getDetails } from '../_policy.js';
// Public: which ways to pay are switched on, the delivery charge, offers, and delivery days.
export async function onRequestGet({ env }) {
  const [s, d] = await Promise.all([shopSettings(env), getDetails(env)]);
  return json({ ...s, dispatchDays: d.dispatchDays || '', deliveryDays: d.deliveryDays || '', returnDays: d.returnDays || '' }, 200, { 'cache-control': 'no-cache' });
}
