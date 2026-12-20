import { json, fail, setSetting } from '../../_lib.js';
import { shopSettings } from '../../_shop.js';

// Owner: cash on delivery on/off and the delivery charge. Online payment turns on when the Razorpay keys are set.
export async function onRequestGet({ env }) { return json(await shopSettings(env)); }
export async function onRequestPut({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  const fee = Math.round(Number(b.deliveryFee || 0)), free = Math.round(Number(b.freeAbove || 0));
  if (!Number.isFinite(fee) || fee < 0 || fee > 10000) return fail('Delivery charge must be from 0 to 10,000');
  if (!Number.isFinite(free) || free < 0 || free > 1000000) return fail('Free delivery amount must be from 0 to 10,00,000');
  await setSetting(env, 'shop_cod', b.cod ? '1' : '0');
  await setSetting(env, 'shop_delivery_fee', String(fee));
  await setSetting(env, 'shop_free_above', String(free));
  return json(await shopSettings(env));
}
