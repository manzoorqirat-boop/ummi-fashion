// Public: a real web address for each product, e.g. /p/red-beauty-pheron.
// Serves the shop page with this product's title, description, photo and price filled in,
// so Google can list it and WhatsApp shows the right preview. The page itself then opens the product.
import { stockOf } from '../_shop.js';

const abs = (u, origin) => { try { return new URL(u, origin + '/').toString(); } catch (e) { return origin + '/'; } };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

export async function onRequestGet({ request, env, params }) {
  const url = new URL(request.url), origin = url.origin, id = String(params.id || '');
  const page = await env.ASSETS.fetch(new URL('/', url));
  let p = null;
  try {
    const row = await env.DB.prepare('SELECT json FROM products WHERE id=?').bind(id).first();
    if (row) p = JSON.parse(row.json);
  } catch (e) { console.log('product lookup failed: ' + e); }
  const headers = new Headers(page.headers);
  headers.set('cache-control', 'public, max-age=60');
  headers.delete('content-length'); headers.delete('etag');
  if (!p) {
    // Unknown product: the shop page still opens (and shows the collection), but search engines skip it.
    headers.set('x-robots-tag', 'noindex');
    return new HTMLRewriter().on('head', { element(e) { e.append('<meta name="robots" content="noindex">', { html: true }); } })
      .transform(new Response(page.body, { status: 404, headers }));
  }
  const link = `${origin}/p/${encodeURIComponent(p.id)}`;
  const title = `${p.name} | Ummi Fashion Style`;
  const price = p.price > 0 ? `₹${p.price.toLocaleString('en-IN')}. ` : '';
  const desc = clip(`${price}${p.desc || `${p.name}, ${p.cat}. Premium Pakistani dress material from Ummi Fashion Style.`} Home delivery across India.`, 160);
  const image = abs(p.photos[0], origin);
  const colours = p.colours || [];
  const limited = colours.some((c, i) => stockOf(p, i) != null);
  const inStock = !limited || colours.some((c, i) => { const s = stockOf(p, i); return s == null || s > 0; });
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product',
    name: p.name, sku: p.id, category: p.cat,
    description: clip(p.desc || `${p.name}, ${p.cat}`, 500),
    image: p.photos.slice(0, 6).map((u) => abs(u, origin)),
    brand: { '@type': 'Brand', name: 'Ummi Fashion Style' },
    color: colours.map((c) => c[0]).join(', '),
  };
  try {
    const rv = await env.DB.prepare("SELECT COUNT(*) AS n, AVG(rating) AS a FROM reviews WHERE product_id=? AND status='approved'").bind(p.id).first();
    if (rv && rv.n > 0) ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: String(Math.round(rv.a * 10) / 10), reviewCount: String(rv.n) };
  } catch (e) { /* reviews table not created yet */ }
  if (p.price > 0) ld.offers = { '@type': 'Offer', url: link, priceCurrency: 'INR', price: String(p.price), itemCondition: 'https://schema.org/NewCondition', availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', seller: { '@type': 'Organization', name: 'Ummi Fashion Style' } };
  const ldJson = JSON.stringify(ld).replace(/</g, '\\u003c');
  const setMeta = (value) => ({ element(e) { e.setAttribute('content', value); } });
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', setMeta(desc))
    .on('meta[property="og:title"]', setMeta(title))
    .on('meta[property="og:description"]', setMeta(desc))
    .on('meta[property="og:image"]', setMeta(image))
    .on('meta[property="og:type"]', setMeta('product'))
    .on('head', { element(e) {
      e.append(`<link rel="canonical" href="${link}"><meta property="og:url" content="${link}"><script type="application/ld+json">${ldJson}</script>`, { html: true });
    } })
    .transform(new Response(page.body, { status: 200, headers }));
}
