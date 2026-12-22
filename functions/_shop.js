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
    env.DB.prepare('CREATE TABLE IF NOT EXISTS track_attempts (ip TEXT NOT NULL, ts INTEGER NOT NULL)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS coupons (code TEXT PRIMARY KEY, kind TEXT NOT NULL, value INTEGER NOT NULL,
      min_total INTEGER NOT NULL DEFAULT 0, max_uses INTEGER NOT NULL DEFAULT 0, uses INTEGER NOT NULL DEFAULT 0,
      ends_at INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, order_id TEXT NOT NULL,
      name TEXT NOT NULL, city TEXT NOT NULL DEFAULT '', rating INTEGER NOT NULL, text TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL, UNIQUE(order_id, product_id))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id, status)'),
  ]);
  // Columns added after the shop went live: courier tracking shown to the customer, and coupon discounts.
  const { results } = await env.DB.prepare('PRAGMA table_info(orders)').all();
  const have = new Set(results.map((c) => c.name));
  for (const [col, type] of [['tracking', "TEXT NOT NULL DEFAULT ''"], ['discount', 'INTEGER NOT NULL DEFAULT 0'], ['coupon', "TEXT NOT NULL DEFAULT ''"]]) {
    if (!have.has(col)) { try { await env.DB.prepare(`ALTER TABLE orders ADD COLUMN ${col} ${type}`).run(); } catch (e) { console.log('add column ' + col + ': ' + e); } }
  }
  ready = true;
}

// ---------- coupons and the prepaid offer ----------
export const COUPON_RE = /^[A-Z0-9]{3,20}$/;
// Works out a coupon's discount on the items total, or says why it can't be used.
export async function couponDiscount(env, code, subtotal) {
  code = String(code || '').trim().toUpperCase();
  if (!code) return { ok: true, discount: 0, code: '' };
  if (!COUPON_RE.test(code)) return { ok: false, message: 'That coupon code is not valid.' };
  const c = await env.DB.prepare('SELECT * FROM coupons WHERE code=?').bind(code).first();
  if (!c || !c.active) return { ok: false, message: 'That coupon code is not valid.' };
  if (c.ends_at && Date.now() > c.ends_at) return { ok: false, message: 'That coupon has ended.' };
  if (c.max_uses && c.uses >= c.max_uses) return { ok: false, message: 'That coupon has been fully used.' };
  if (c.min_total && subtotal < c.min_total) return { ok: false, message: `This coupon works on orders of ₹${c.min_total.toLocaleString('en-IN')} or more.` };
  const discount = Math.min(subtotal, c.kind === 'percent' ? Math.floor(subtotal * c.value / 100) : c.value);
  return { ok: true, discount, code, label: c.kind === 'percent' ? `${c.value}% off` : `₹${c.value.toLocaleString('en-IN')} off` };
}
// Counts one use of the coupon; false if it ran out in the meantime.
export async function useCoupon(env, code) {
  if (!code) return true;
  const r = await env.DB.prepare('UPDATE coupons SET uses=uses+1 WHERE code=? AND active=1 AND (max_uses=0 OR uses<max_uses)').bind(code).run();
  return r.meta.changes === 1;
}
export async function unuseCoupon(env, code) {
  if (code) await env.DB.prepare('UPDATE coupons SET uses=MAX(uses-1,0) WHERE code=?').bind(code).run();
}
// Extra discount for paying by UPI or online (fewer returned cash-on-delivery parcels).
export const prepaidOff = (s, method, amount) => (s.prepaidPct && (method === 'upi' || method === 'online') ? Math.floor(amount * s.prepaidPct / 100) : 0);

// payment: pending (online, not paid yet) | paid | failed | cod (cash on delivery, not collected yet)
//          upi (customer says they paid by UPI; the owner checks the bank app and marks it paid)
// status:  new | confirmed | shipped | delivered | cancelled
export const STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export async function shopSettings(env) {
  const [cod, fee, free, upi, upiId, upiName, upiQr, codMax, beacon, prepaid, sale, ig, fb, yt] = await Promise.all([
    getSetting(env, 'shop_cod'), getSetting(env, 'shop_delivery_fee'), getSetting(env, 'shop_free_above'),
    getSetting(env, 'shop_upi'), getSetting(env, 'shop_upi_id'), getSetting(env, 'shop_upi_name'), getSetting(env, 'shop_upi_qr'),
    getSetting(env, 'shop_cod_max'), getSetting(env, 'shop_cf_beacon'), getSetting(env, 'shop_prepaid_pct'), getSetting(env, 'shop_sale_text'),
    getSetting(env, 'shop_instagram'), getSetting(env, 'shop_facebook'), getSetting(env, 'shop_youtube'),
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
    codMax: Math.max(0, Math.round(Number(codMax) || 0)), // 0 = no limit on cash on delivery orders
    beacon: /^[a-f0-9]{32}$/.test(beacon || '') ? beacon : '', // Cloudflare Web Analytics token (public, shown in the page)
    prepaidPct: Math.min(20, Math.max(0, Math.round(Number(prepaid) || 0))), // % off for UPI or online payment
    sale: sale || '', // offer line shown at the top of the shop, e.g. "Eid sale: 10% off with code EID10"
    // social links set in the owner area; a blank one is hidden on the shop. Instagram keeps the old link until it is saved.
    instagram: ig == null ? DEFAULT_IG : socialUrl('instagram', ig) || '',
    facebook: socialUrl('facebook', fb) || '',
    youtube: socialUrl('youtube', yt) || '',
  };
}
const DEFAULT_IG = 'https://www.instagram.com/umi_fashion_style';
const SOCIAL = {
  instagram: { hosts: ['instagram.com'], base: 'https://www.instagram.com/' },
  facebook: { hosts: ['facebook.com', 'fb.com'], base: 'https://www.facebook.com/' },
  youtube: { hosts: ['youtube.com'], base: 'https://www.youtube.com/@' },
};
// Turns "@name", "name" or a profile link into a clean https link on that site. '' for blank, null if it isn't one.
export function socialUrl(kind, v) {
  v = String(v || '').trim();
  if (!v) return '';
  const site = SOCIAL[kind];
  if (/^(https?:\/\/|www\.|m\.)|\.com\//i.test(v)) {
    let u; try { u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^(www|m|web)\./, '');
    if (!site.hosts.includes(host) || u.username || u.password || u.port) return null;
    const path = u.pathname.replace(/\/+$/, '');
    if (!/^(\/[A-Za-z0-9@._\-]+){1,3}$/.test(path)) return null;
    if (kind === 'facebook' && path === '/profile.php') { const id = u.searchParams.get('id') || ''; return /^\d{5,20}$/.test(id) ? 'https://www.facebook.com/profile.php?id=' + id : null; }
    return 'https://www.' + site.hosts[0] + path;
  }
  const name = v.replace(/^@/, '');
  return /^[A-Za-z0-9._\-]{1,60}$/.test(name) ? site.base + name : null;
}
export function socialName(url) { if (/profile\.php/.test(url || '')) return 'Our page'; const m = /^https:\/\/www\.[a-z.]+\/(@?[^/?]+)/.exec(url || ''); return m ? '@' + m[1].replace(/^@/, '') : ''; }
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
    tracking: r.tracking || '', discount: r.discount || 0, coupon: r.coupon || '',
  };
}

export const sameOrigin = (request) => {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch (e) { return false; }
};

// ---------- stock ----------
// A colour can carry how many are left as a third value: ['Red', '#b3122f', 4]. No third value means no limit.
export function stockOf(p, ci) {
  const c = p && p.colours && p.colours[ci];
  return c && Number.isInteger(c[2]) ? c[2] : null;
}
const stockPath = (ci) => `$.colours[${Number(ci)}][2]`;
async function changeStock(env, id, ci, delta) {
  const path = stockPath(ci), now = Date.now();
  if (delta < 0) {
    // Numbers sent to D1 arrive as decimals, so CAST keeps the count a whole number.
    const r = await env.DB.prepare(`UPDATE products SET json=json_set(json, ?, CAST(json_extract(json, ?) - CAST(? AS INTEGER) AS INTEGER)), updated_at=?
      WHERE id=? AND json_type(json, ?) IN ('integer','real') AND json_extract(json, ?) >= CAST(? AS INTEGER)`)
      .bind(path, path, -delta, now, id, path, path, -delta).run();
    return r.meta.changes === 1;
  }
  await env.DB.prepare(`UPDATE products SET json=json_set(json, ?, CAST(json_extract(json, ?) + CAST(? AS INTEGER) AS INTEGER)), updated_at=? WHERE id=? AND json_type(json, ?) IN ('integer','real')`)
    .bind(path, path, delta, now, id, path).run();
  return true;
}
// Takes the items out of stock, or takes nothing and says which item ran out.
// lines: [{ id, ci, n, name, colour }], products: Map id -> product
export async function takeStock(env, lines, products) {
  const want = new Map();
  for (const l of lines) {
    if (stockOf(products.get(l.id), l.ci) == null) continue;
    const k = l.id + '\n' + l.ci, w = want.get(k);
    if (w) w.n += l.n; else want.set(k, { id: l.id, ci: l.ci, n: l.n, name: l.name, colour: l.colour });
  }
  const taken = [];
  for (const w of want.values()) {
    if (await changeStock(env, w.id, w.ci, -w.n)) { taken.push(w); continue; }
    for (const t of taken) await changeStock(env, t.id, t.ci, t.n);
    const fresh = await env.DB.prepare('SELECT json FROM products WHERE id=?').bind(w.id).first();
    const left = fresh ? stockOf(JSON.parse(fresh.json), w.ci) : 0;
    return { ok: false, message: left > 0 ? `Only ${left} left of ${w.name} (${w.colour}). Please lower the quantity.` : `${w.name} (${w.colour}) is sold out. Please remove it from your cart.` };
  }
  return { ok: true };
}
// Puts an order's items back in stock (order cancelled). Finds each colour by name, as colours can be re-ordered later.
export async function giveBackStock(env, items) {
  for (const it of items || []) {
    const row = await env.DB.prepare('SELECT json FROM products WHERE id=?').bind(it.id).first();
    if (!row) continue;
    const p = JSON.parse(row.json);
    let ci = (p.colours || []).findIndex((c) => c[0] === it.colour);
    if (ci < 0 && Number.isInteger(it.ci) && p.colours[it.ci]) ci = it.ci;
    if (ci >= 0 && stockOf(p, ci) != null) await changeStock(env, p.id, ci, it.n);
  }
}
// Online orders that were never paid hold stock; cancel them after a day so the stock comes back.
export async function releaseStaleOrders(env) {
  const { results } = await env.DB.prepare(`SELECT id, items FROM orders WHERE method='online' AND payment IN ('pending','failed')
    AND status='new' AND created_at < ? LIMIT 20`).bind(Date.now() - 24 * 3600e3).all();
  for (const r of results) {
    const u = await env.DB.prepare("UPDATE orders SET status='cancelled', note=CASE WHEN note='' THEN 'Not paid in 24 hours, cancelled by the shop.' ELSE note END, updated_at=? WHERE id=? AND status='new' AND payment<>'paid'")
      .bind(Date.now(), r.id).run();
    if (u.meta.changes === 1) await giveBackStock(env, JSON.parse(r.items));
  }
}

// ---------- owner alerts (Telegram) ----------
const PAY_WORDS = { cod: 'Cash on delivery', upi: 'UPI, check your bank app for the payment', paid: 'Paid online' };
export function alertsOn(env) { return !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID); }
export async function sendAlert(env, text) {
  if (!alertsOn(env)) return false;
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: text.slice(0, 4000), disable_web_page_preview: true }),
  }).catch((e) => { console.log('Telegram alert failed: ' + e); return null; });
  if (r && !r.ok) console.log('Telegram alert failed: ' + r.status + ' ' + (await r.text().catch(() => '')));
  return !!(r && r.ok);
}
// o: an order as rowToOrder returns it. Plain text on purpose, so nothing a customer types can change the message.
export function orderAlertText(o, origin) {
  const c = o.customer;
  return [
    `New order ${o.id}: Rs ${o.total.toLocaleString('en-IN')}`,
    PAY_WORDS[o.payment] || o.payment,
    '',
    ...o.items.map((it) => `- ${it.name} (${it.colour}${it.option ? ', ' + it.option : ''}) x ${it.n}`),
    '',
    `${c.name}, ${c.phone}`,
    `${c.city}, ${c.state} ${c.pincode}`,
    c.note ? `Note: ${c.note}` : '',
    origin ? `Open: ${origin}/admin/` : '',
  ].filter((x, i, a) => x !== '' || (a[i - 1] !== '' && i > 0)).join('\n').trim();
}
export async function alertOrder(env, id, origin) {
  if (!alertsOn(env)) return;
  const row = await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(id).first();
  if (row) await sendAlert(env, orderAlertText(rowToOrder(row), origin));
}

// Simple per-device limit for public look-ups (order tracking, coupon checks).
export async function lookupAllowed(env, request, max) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown', since = Date.now() - 15 * 60 * 1000;
  await env.DB.prepare('DELETE FROM track_attempts WHERE ts<?').bind(since).run();
  const a = await env.DB.prepare('SELECT COUNT(*) AS n FROM track_attempts WHERE ip=? AND ts>=?').bind(ip, since).first();
  if ((a.n || 0) >= max) return false;
  await env.DB.prepare('INSERT INTO track_attempts(ip,ts) VALUES(?,?)').bind(ip, Date.now()).run();
  return true;
}
