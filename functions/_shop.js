// Shop helpers: orders table, shop settings, Razorpay calls and signature checks.
import { getSetting } from './_lib.js';

const enc = new TextEncoder();

// The orders tables are created on first use, so no manual database step is needed.
let ready = false;
export async function ensureShopTables(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
      status TEXT NOT NULL, payment TEXT NOT NULL, method TEXT NOT NULL,
      subtotal INTEGER NOT NULL, delivery INTEGER NOT NULL, total INTEGER NOT NULL,
      customer TEXT NOT NULL, items TEXT NOT NULL,
      rzp_order_id TEXT, rzp_payment_id TEXT, note TEXT NOT NULL DEFAULT '')`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_orders_rzp ON orders(rzp_order_id)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS checkout_attempts (ip TEXT NOT NULL, ts INTEGER NOT NULL)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_checkout_ts ON checkout_attempts(ts)'),
  ]);
  ready = true;
}

// payment: pending (online, not paid yet) | paid | failed | cod (cash on delivery, not collected yet)
//          upi (customer says they paid by UPI; the owner checks the bank app and marks it paid)
// status:  new | confirmed | shipped | delivered | cancelled
export const STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export async function shopSettings(env) {
  const [cod, fee, free, upi, upiId, upiName, upiQr] = await Promise.all([
    getSetting(env, 'shop_cod'), getSetting(env, 'shop_delivery_fee'), getSetting(env, 'shop_free_above'),
    getSetting(env, 'shop_upi'), getSetting(env, 'shop_upi_id'), getSetting(env, 'shop_upi_name'), getSetting(env, 'shop_upi_qr'),
  ]);
  return {
    online: !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
    cod: cod === '1',
    upi: upi === '1' && !!upiId,
    upiId: upiId || '',
    upiName: upiName || 'Ummi Fashion Style',
    upiQr: upiQr || '',
    deliveryFee: Math.max(0, Math.round(Number(fee) || 0)),
    freeAbove: Math.max(0, Math.round(Number(free) || 0)),
  };
}
export function deliveryFor(s, subtotal) {
  if (!s.deliveryFee) return 0;
  if (s.freeAbove && subtotal >= s.freeAbove) return 0;
  return s.deliveryFee;
}

// Short order number customers can read out, e.g. UM261220-K7Q4
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newOrderId() {
  const d = new Date(Date.now() + 5.5 * 3600e3); // India time
  const ymd = String(d.getUTCFullYear()).slice(2) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0');
  let s = '';
  for (const b of crypto.getRandomValues(new Uint8Array(4))) s += ALPHA[b % ALPHA.length];
  return `UM${ymd}-${s}`;
}

export const UPI_ID_RE = /^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9]{2,64}$/;
export const UPI_QR_RE = /^\/media\/u\/[A-Za-z0-9_\-.]{1,100}$/;

export async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function createRazorpayOrder(env, { amountPaise, receipt }) {
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      authorization: 'Basic ' + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`),
      'content-type': 'application/json',
    },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt, notes: { order: receipt } }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.id) throw new Error('Razorpay order failed: ' + r.status + ' ' + ((d.error && d.error.description) || ''));
  return d;
}

export function rowToOrder(r) {
  return {
    id: r.id, createdAt: r.created_at, updatedAt: r.updated_at, status: r.status, payment: r.payment, method: r.method,
    subtotal: r.subtotal, delivery: r.delivery, total: r.total,
    customer: JSON.parse(r.customer), items: JSON.parse(r.items),
    paymentId: r.rzp_payment_id || '', note: r.note || '',
  };
}

export const sameOrigin = (request) => {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch (e) { return false; }
};
