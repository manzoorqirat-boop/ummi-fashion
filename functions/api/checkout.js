import { json, fail, clientIp } from '../_lib.js';
import { ensureShopTables, shopSettings, deliveryFor, newOrderId, createRazorpayOrder, sameOrigin, takeStock, giveBackStock, releaseStaleOrders, alertOrder, couponDiscount, useCoupon, unuseCoupon, prepaidOff } from '../_shop.js';

// Public: turns the cart into an order. Prices always come from the database, never from the browser.
const WINDOW = 15 * 60 * 1000, MAX_PER_IP = 8;

const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

class Bad extends Error {}
function text(v, min, max, label) {
  v = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  if (v.length < min) throw new Bad(min > 1 ? `Please enter your ${label}.` : `Please enter ${label}.`);
  if (v.length > max) throw new Bad(`${label[0].toUpperCase() + label.slice(1)} is too long.`);
  return v;
}
function cleanCustomer(c) {
  if (!c || typeof c !== 'object') throw new Bad('Please fill in your delivery details.');
  const out = {};
  out.name = text(c.name, 2, 80, 'name');
  let phone = String(c.phone || '').replace(/[^\d]/g, '');
  if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
  if (phone.length === 11 && phone.startsWith('0')) phone = phone.slice(1);
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Bad('Please enter a 10-digit mobile number.');
  out.phone = phone;
  const email = typeof c.email === 'string' ? c.email.trim() : '';
  if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new Bad('Please check your email address.');
  out.email = email;
  out.address = text(c.address, 5, 300, 'address');
  out.city = text(c.city, 2, 60, 'city');
  if (!STATES.includes(c.state)) throw new Bad('Please choose your state.');
  out.state = c.state;
  const pin = String(c.pincode || '').trim();
  if (!/^[1-9]\d{5}$/.test(pin)) throw new Bad('Please enter a 6-digit pincode.');
  out.pincode = pin;
  out.note = typeof c.note === 'string' ? c.note.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
  return out;
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!sameOrigin(request)) return fail('Bad request', 403);
  await ensureShopTables(env);

  const ip = clientIp(request), since = Date.now() - WINDOW;
  await env.DB.prepare('DELETE FROM checkout_attempts WHERE ts<?').bind(since).run();
  const a = await env.DB.prepare('SELECT COUNT(*) AS n FROM checkout_attempts WHERE ip=? AND ts>=?').bind(ip, since).first();
  if ((a.n || 0) >= MAX_PER_IP) return fail('Too many tries. Please wait a few minutes, or order on WhatsApp.', 429);
  await env.DB.prepare('INSERT INTO checkout_attempts(ip,ts) VALUES(?,?)').bind(ip, Date.now()).run();

  let body; try { body = await request.json(); } catch (e) { return fail('Bad request'); }
  const settings = await shopSettings(env);
  const method = body && body.method;
  if (method === 'online' && !settings.online) return fail('Online payment is not available right now. Please choose another way or order on WhatsApp.');
  if (method === 'cod' && !settings.cod) return fail('Cash on delivery is not available right now.');
  if (method === 'upi' && !settings.upi) return fail('UPI payment is not available right now. Please choose another way or order on WhatsApp.');
  if (method !== 'online' && method !== 'cod' && method !== 'upi') return fail('Please choose how you want to pay.');
  let utr = '';
  if (method === 'upi') {
    utr = String(body.utr || '').replace(/\s+/g, '');
    if (!/^\d{12}$/.test(utr)) return fail('Please enter the 12-digit UPI transaction ID (UTR) from your UPI app.');
  }

  let customer, lines, byId;
  try {
    customer = cleanCustomer(body.customer);
    const items = body.items;
    if (!Array.isArray(items) || !items.length) throw new Bad('Your cart is empty.');
    if (items.length > 30) throw new Bad('Too many items in one order. Please split it or order on WhatsApp.');
    const { results } = await env.DB.prepare('SELECT id, json FROM products').all();
    byId = new Map(results.map((r) => [r.id, JSON.parse(r.json)]));
    lines = items.map((it) => {
      const p = it && typeof it.id === 'string' ? byId.get(it.id) : null;
      if (!p) throw new Bad('An item in your cart is no longer available. Please remove it and try again.');
      const ci = Number(it.ci), oi = Number(it.oi), n = Number(it.n);
      const colour = Number.isInteger(ci) && p.colours[ci];
      if (!colour) throw new Bad(`Please choose the colour of ${p.name} again.`);
      let option = '';
      if (p.option) { option = Number.isInteger(oi) && p.option.values[oi]; if (!option) throw new Bad(`Please choose the ${p.option.label || 'type'} of ${p.name} again.`); }
      if (!Number.isInteger(n) || n < 1 || n > 20) throw new Bad('Quantity must be from 1 to 20.');
      if (!(p.price > 0)) throw new Bad(`${p.name} has no price yet. Please order it on WhatsApp.`);
      if (colour[2] === 0) throw new Bad(`${p.name} (${colour[0]}) is sold out. Please remove it from your cart.`);
      return { id: p.id, name: p.name, colour: colour[0], ci, option, unit: p.price, n, amount: p.price * n };
    });
  } catch (e) { if (e instanceof Bad) return fail(e.message); throw e; }

  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const cp = await couponDiscount(env, body.coupon, subtotal);
  if (!cp.ok) return fail(cp.message);
  const discount = cp.discount + prepaidOff(settings, method, subtotal - cp.discount);
  const delivery = deliveryFor(settings, subtotal);
  const total = subtotal - discount + delivery;
  if (total < 1) return fail('This order total is not valid. Please message us on WhatsApp.');
  if (total > 500000) return fail('This order is too large to pay online. Please order on WhatsApp.');
  if (method === 'cod' && settings.codMax && total > settings.codMax) return fail(`Cash on delivery is available on orders up to ₹${settings.codMax.toLocaleString('en-IN')}. Please pay online or by UPI, or order on WhatsApp.`);
  // A UPI customer has already paid the amount they saw, so stop if the price changed in between.
  if (method === 'upi' && Number(body.expectedTotal) !== total) return fail(`The total is now ₹${total.toLocaleString('en-IN')}, not the amount you paid. Please message us on WhatsApp with your UPI transaction ID and we will sort it out.`, 409);
  if (method === 'upi' && (await env.DB.prepare("SELECT 1 AS x FROM orders WHERE method='upi' AND rzp_payment_id=?").bind(utr).first())) return fail('This UPI transaction ID was already used for another order. Please check it, or message us on WhatsApp.');

  const stock = await takeStock(env, lines, byId);
  if (!stock.ok) return fail(stock.message, 409);
  if (!(await useCoupon(env, cp.code))) { await giveBackStock(env, lines); return fail('That coupon has just been fully used. Please remove it and try again.', 409); }
  const undo = async () => { await giveBackStock(env, lines); await unuseCoupon(env, cp.code); };

  let id = newOrderId();
  for (let i = 0; i < 3 && (await env.DB.prepare('SELECT 1 AS x FROM orders WHERE id=?').bind(id).first()); i++) id = newOrderId();

  let rzp = null;
  if (method === 'online') {
    try { rzp = await createRazorpayOrder(env, { amountPaise: total * 100, receipt: id }); }
    catch (e) { console.log(String(e)); await undo(); return fail('Could not start the payment. Please try again, or order on WhatsApp.', 502); }
  }
  const now = Date.now();
  try {
    await env.DB.prepare(`INSERT INTO orders(id,created_at,updated_at,status,payment,method,subtotal,delivery,total,customer,items,rzp_order_id,discount,coupon)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(id, now, now, 'new', method === 'online' ? 'pending' : method, method, subtotal, delivery, total,
        JSON.stringify(customer), JSON.stringify(lines), rzp ? rzp.id : null, discount, cp.code).run();
  } catch (e) { await undo(); throw e; }
  if (utr) await env.DB.prepare('UPDATE orders SET rzp_payment_id=? WHERE id=?').bind(utr, id).run();

  // Tell the owner now for cash on delivery and UPI; online orders are announced once Razorpay confirms payment.
  const later = (p) => { if (waitUntil) waitUntil(p.catch((e) => console.log(String(e)))); else return p; };
  if (method !== 'online') later(alertOrder(env, id, new URL(request.url).origin));
  later(releaseStaleOrders(env));

  const out = { id, method, subtotal, discount, delivery, total };
  if (utr) out.utr = utr;
  if (rzp) out.razorpay = { key: env.RAZORPAY_KEY_ID, orderId: rzp.id, amount: rzp.amount, currency: rzp.currency };
  return json(out, 201);
}
