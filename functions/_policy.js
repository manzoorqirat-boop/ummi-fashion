// Shop details (set in the owner area) and the policy pages built from them.
import { getSetting, setSetting } from './_lib.js';
import { shopSettings, socialName } from './_shop.js';

export const DETAILS = [
  // key, label, max length
  ['name', 'Business or seller name', 100],
  ['person', 'Contact person (handles complaints)', 80],
  ['address', 'Business address', 300],
  ['email', 'Email', 120],
  ['phone', 'Phone or WhatsApp', 20],
  ['gstin', 'GSTIN (if registered)', 15],
  ['returnDays', 'Days to ask for a return or exchange (0 = no returns)', 2],
  ['returnShipping', 'Who pays for return shipping', 150],
  ['refundDays', 'Working days to refund after the return arrives', 10],
  ['dispatchDays', 'Working days to send an order', 10],
  ['deliveryDays', 'Days for delivery after sending', 10],
];
const DEFAULTS = { phone: '+91 93100 77460' };

export async function getDetails(env) {
  const vals = await Promise.all(DETAILS.map(([k]) => getSetting(env, 'biz_' + k)));
  const d = {};
  DETAILS.forEach(([k], i) => { d[k] = vals[i] == null ? (DEFAULTS[k] || '') : vals[i]; });
  return d;
}
export async function saveDetails(env, b) {
  const d = {};
  for (const [k, label, max] of DETAILS) {
    const v = typeof (b && b[k]) === 'string' || typeof (b && b[k]) === 'number' ? String(b[k]).replace(/\s+/g, ' ').trim() : '';
    if (v.length > max) return `${label} is too long (max ${max} characters)`;
    d[k] = v;
  }
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return 'Please check the email address';
  if (d.gstin && !/^[0-9A-Z]{15}$/i.test(d.gstin)) return 'GSTIN should be 15 letters and numbers';
  if (d.returnDays && !/^\d{1,2}$/.test(d.returnDays)) return 'Return days should be a number, for example 7 (or 0 for no returns)';
  for (const k of ['refundDays', 'dispatchDays', 'deliveryDays']) if (d[k] && !/^\d{1,2}(\s*(-|to)\s*\d{1,2})?$/.test(d[k])) return 'Use a number or a range for the days, for example 2 or 3-5';
  d.gstin = d.gstin.toUpperCase();
  for (const [k] of DETAILS) await setSetting(env, 'biz_' + k, d[k]);
  return null;
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TBC = '<mark>to be confirmed</mark>';
const v = (x) => (x ? esc(x) : TBC);
const rs = (n) => '₹' + Number(n).toLocaleString('en-IN');

export const PAGES = {
  returns: 'Returns, exchanges and refunds',
  shipping: 'Shipping and delivery',
  privacy: 'Privacy policy',
  terms: 'Terms of sale',
  contact: 'Contact us',
};

function contactLines(d, s) {
  const link = (u) => `<a href="${esc(u)}" rel="noopener">${esc(socialName(u))}</a>`;
  return `<ul class="facts">
    <li><b>Shop</b>Ummi Fashion Style</li>
    <li><b>Seller</b>${v(d.name)}</li>
    <li><b>Contact person</b>${v(d.person)}</li>
    <li><b>Address</b>${v(d.address)}</li>
    <li><b>Phone and WhatsApp</b>${v(d.phone)}</li>
    <li><b>Email</b>${d.email ? `<a href="mailto:${esc(d.email)}">${esc(d.email)}</a>` : TBC}</li>
    ${d.gstin ? `<li><b>GSTIN</b>${esc(d.gstin)}</li>` : ''}
    ${s.instagram ? `<li><b>Instagram</b>${link(s.instagram)}</li>` : ''}
    ${s.facebook ? `<li><b>Facebook</b>${link(s.facebook)}</li>` : ''}
    ${s.youtube ? `<li><b>YouTube</b>${link(s.youtube)}</li>` : ''}
  </ul>`;
}

function body(page, d, s) {
  const rd = d.returnDays;
  switch (page) {
    case 'returns': return `
<h2>Returns and exchanges</h2>
${rd === '0' ? '<p>We do not take back items for a change of mind. Please check the photos, videos and details, or ask us on WhatsApp, before you order.</p>'
  : `<p>You can ask to return or exchange an item within <b>${v(rd)} days</b> of delivery. The item must be unused, unwashed and not stitched or altered, with its tags and original packing.</p>`}
<p><b>Damaged or wrong item:</b> if your parcel arrives damaged or you get a different item, message us on WhatsApp as soon as you can with your order number and photos. An unboxing video helps us sort it out quickly.</p>
<p><b>How to return:</b> message us on WhatsApp with your order number. We tell you where to send the item.</p>
<p><b>Return shipping:</b> ${v(d.returnShipping)}.</p>
<h2>Cancelling an order</h2>
<p>You can cancel an order before we send it by messaging us on WhatsApp. If you have already paid, we refund the full amount.</p>
<h2>Refunds</h2>
<p>Once your return reaches us and we have checked it, we refund within <b>${v(d.refundDays)} working days</b>. Online and UPI payments go back to the same account. For cash on delivery orders we refund by UPI or bank transfer to an account you give us.</p>`;
    case 'shipping': {
      const fee = s.deliveryFee ? `Delivery costs ${rs(s.deliveryFee)}${s.freeAbove ? `, and is free on orders of ${rs(s.freeAbove)} or more` : ''}.` : 'Delivery is free.';
      return `
<h2>Where we deliver</h2>
<p>We send orders across India by courier.</p>
<h2>When your order is sent</h2>
<p>We pack and send your order within <b>${v(d.dispatchDays)} working days</b> of confirming it. UPI orders are sent once we see your payment.</p>
<h2>How long delivery takes</h2>
<p>Most parcels arrive within <b>${v(d.deliveryDays)} days</b> after we send them, depending on your pincode. Remote areas can take longer.</p>
<h2>Delivery charge</h2>
<p>${fee} The exact charge is shown at checkout before you pay.</p>
${s.cod ? `<h2>Cash on delivery</h2><p>Cash on delivery is available${s.codMax ? ` on orders up to ${rs(s.codMax)}` : ''}. We may call or WhatsApp you to confirm the order before we send it.</p>` : ''}
<h2>Tracking</h2>
<p>We send you the courier name and tracking number on WhatsApp once your parcel leaves us.</p>`;
    }
    case 'privacy': return `
<p>This page explains what we collect when you order from Ummi Fashion Style and what we do with it.</p>
<h2>What we collect</h2>
<p>Your name, mobile number, email (if you give it), delivery address and what you ordered. For UPI orders we also keep the UPI transaction ID you enter.</p>
<h2>Why we use it</h2>
<p>To send your order, to contact you about it on call or WhatsApp, and to keep the business records the law asks for.</p>
<h2>Payments</h2>
<p>Online payments are handled by Razorpay. UPI payments are made in your own UPI app. We never see or store your card or bank details.</p>
<h2>Who we share it with</h2>
<p>The courier gets your name, phone number and address to deliver your parcel. Razorpay gets what it needs to take an online payment. We do not sell your details or use them for advertising.</p>
<h2>On your phone</h2>
<p>Your cart, checkout form and delivery details are saved in your own browser so you don't have to type them again. We do not use advertising or tracking cookies. If the shop counts visits, it uses Cloudflare Web Analytics, which sets no cookies.</p>
<p>When you type your pincode at checkout, we look up your city and state with India Post's public pincode service.</p>
<h2>How long we keep it</h2>
<p>We keep order details for as long as we need them for your order, returns and our accounts.</p>
<h2>Your choices</h2>
<p>You can ask us to show, correct or delete your details by contacting us below.</p>
<h2>Complaints</h2>
<p>For any complaint about your order or your data, contact ${v(d.person)} at ${d.email ? esc(d.email) : TBC} or ${v(d.phone)}. We reply within 48 hours and aim to solve it within 30 days.</p>`;
    case 'terms': return `
<p>These terms apply when you buy from Ummi Fashion Style on this website.</p>
<h2>Who sells to you</h2>
<p>${v(d.name)}, ${v(d.address)}${d.gstin ? `, GSTIN ${esc(d.gstin)}` : ''}.</p>
<h2>Products</h2>
<p>Our photos and videos are of the real products. Colours can look a little different on different screens.</p>
<h2>Prices and payment</h2>
<p>Prices are in Indian rupees and include all taxes. Any delivery charge is shown at checkout before you pay. You can pay ${[s.online && 'online through Razorpay', s.upi && 'by UPI', s.cod && 'cash on delivery'].filter(Boolean).join(', ') || 'as shown at checkout'}, or order on WhatsApp.</p>
<h2>Your order</h2>
<p>An order is confirmed when it is paid or, for cash on delivery, when we confirm it with you. If an item turns out to be out of stock or wrongly priced, we tell you and refund anything you paid.</p>
<h2>Returns and delivery</h2>
<p>See our <a href="/policy/returns">returns policy</a> and <a href="/policy/shipping">shipping policy</a>.</p>
<h2>Law</h2>
<p>These terms are governed by the laws of India.</p>`;
    case 'contact': return `
<p>The quickest way to reach us is WhatsApp. We reply as soon as we can.</p>
${contactLines(d, s)}`;
  }
  return '';
}

export async function renderPolicy(env, page, origin) {
  const [d, s] = await Promise.all([getDetails(env), shopSettings(env)]);
  const title = PAGES[page];
  const nav = Object.entries(PAGES).map(([k, t]) => k === page ? `<b>${t}</b>` : `<a href="/policy/${k}">${t}</a>`).join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | Ummi Fashion Style</title>
<meta name="description" content="${title} for Ummi Fashion Style, premium Pakistani suits delivered across India.">
<link rel="canonical" href="${esc(origin)}/policy/${page}">
<link rel="icon" type="image/svg+xml" href="/mark.svg">
<meta name="theme-color" content="#3a0a30">
<style>
body{margin:0;background:#f6f4f8;color:#2f2a38;font:16px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
header{background:#3a0a30;padding:14px 18px}header a{color:#f6dc95;text-decoration:none;font-weight:600}
main{max-width:760px;margin:0 auto;padding:22px 18px 40px}
h1{color:#570d48;font-size:1.7rem;margin:6px 0 14px}h2{color:#570d48;font-size:1.15rem;margin:26px 0 6px}
p{margin:0 0 10px}a{color:#9f2089}
mark{background:#fff1b8;padding:0 4px;border-radius:4px}
nav{display:flex;flex-wrap:wrap;gap:8px 14px;font-size:.92rem;margin:0 0 6px}
.facts{list-style:none;padding:0;margin:14px 0;background:#fff;border-radius:14px;border:1px solid #ebe7f0}
.facts li{padding:12px 16px;border-top:1px solid #ebe7f0}.facts li:first-child{border-top:0}
.facts b{display:block;font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:#7a7488}
footer{max-width:760px;margin:0 auto;padding:0 18px 40px;color:#7a7488;font-size:.9rem}
</style></head>
<body><header><a href="/">&larr; Ummi Fashion Style</a></header>
<main><nav aria-label="Shop policies">${nav}</nav>
<h1>${title}</h1>
${body(page, d, s)}
${page !== 'contact' ? `<h2>Contact</h2><p>${v(d.phone)} (call or WhatsApp)${d.email ? ` &middot; ${esc(d.email)}` : ''}</p>` : ''}
</main>
<footer>&copy; ${new Date().getFullYear()} Ummi Fashion Style</footer>
</body></html>`;
}
