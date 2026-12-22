import { json, fail, setSetting } from '../../_lib.js';
import { shopSettings, alertsOn, socialUrl, UPI_ID_RE, UPI_QR_RE } from '../../_shop.js';

// Owner: cash on delivery, direct UPI and the delivery charge. Online payment turns on when the Razorpay keys are set.
const withAlerts = async (env) => ({ ...(await shopSettings(env)), alerts: alertsOn(env) });
export async function onRequestGet({ env }) { return json(await withAlerts(env)); }
export async function onRequestPut({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  const fee = Math.round(Number(b.deliveryFee || 0)), free = Math.round(Number(b.freeAbove || 0));
  if (!Number.isFinite(fee) || fee < 0 || fee > 10000) return fail('Delivery charge must be from 0 to 10,000');
  if (!Number.isFinite(free) || free < 0 || free > 1000000) return fail('Free delivery amount must be from 0 to 10,00,000');
  const beacon = String(b.beacon || '').trim().toLowerCase();
  if (beacon && !/^[a-f0-9]{32}$/.test(beacon)) return fail('The Web Analytics token should be 32 letters and numbers (from Cloudflare > Web Analytics > your site)');
  const prepaidPct = Math.round(Number(b.prepaidPct || 0));
  if (!Number.isFinite(prepaidPct) || prepaidPct < 0 || prepaidPct > 20) return fail('Prepaid discount must be from 0 to 20 percent');
  const sale = String(b.sale || '').replace(/\s+/g, ' ').trim();
  if (sale.length > 90) return fail('Offer line is too long (max 90 characters)');
  const codMax = Math.round(Number(b.codMax || 0));
  if (!Number.isFinite(codMax) || codMax < 0 || codMax > 1000000) return fail('Cash on delivery limit must be from 0 to 10,00,000');
  const upiId = String(b.upiId || '').trim(), upiName = String(b.upiName || '').trim(), upiQr = String(b.upiQr || '');
  if (upiId && !UPI_ID_RE.test(upiId)) return fail('UPI ID should look like yourname@okaxis');
  if (b.upi && !upiId) return fail('Enter your UPI ID to turn on UPI payment');
  if (upiName.length > 50) return fail('Name shown in UPI apps is too long (max 50 characters)');
  if (upiQr && !UPI_QR_RE.test(upiQr)) return fail('Please upload the QR photo again');
  const NAMES = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube' }, social = {};
  for (const k of Object.keys(NAMES)) {
    if (!(k in b)) continue; // older owner pages leave the links as they are
    const u = socialUrl(k, b[k]);
    if (u === null) return fail(NAMES[k] + ' should be your profile link (for example https://www.' + k + '.com/yourname) or @yourname');
    social[k] = u;
  }
  for (const k of Object.keys(social)) await setSetting(env, 'shop_' + k, social[k]);
  await setSetting(env, 'shop_cod', b.cod ? '1' : '0');
  await setSetting(env, 'shop_delivery_fee', String(fee));
  await setSetting(env, 'shop_free_above', String(free));
  await setSetting(env, 'shop_upi', b.upi ? '1' : '0');
  await setSetting(env, 'shop_upi_id', upiId);
  await setSetting(env, 'shop_upi_name', upiName);
  await setSetting(env, 'shop_upi_qr', upiQr);
  await setSetting(env, 'shop_cod_max', String(codMax));
  await setSetting(env, 'shop_cf_beacon', beacon);
  await setSetting(env, 'shop_prepaid_pct', String(prepaidPct));
  await setSetting(env, 'shop_sale_text', sale);
  return json(await withAlerts(env));
}
