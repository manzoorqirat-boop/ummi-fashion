// Public: list of pages for Google, built from the products in the shop.
export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  let rows = [];
  try { rows = (await env.DB.prepare('SELECT id, updated_at FROM products ORDER BY position ASC, rowid ASC').all()).results; } catch (e) { console.log(String(e)); }
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  const urls = [`<url><loc>${origin}/</loc></url>`]
    .concat(rows.map((r) => `<url><loc>${xml(origin + '/p/' + encodeURIComponent(r.id))}</loc>${r.updated_at ? `<lastmod>${day(r.updated_at)}</lastmod>` : ''}</url>`))
    .concat(['returns', 'shipping', 'privacy', 'terms', 'contact'].map((k) => `<url><loc>${origin}/policy/${k}</loc></url>`))
    .concat([`<url><loc>${origin}/track</loc></url>`, `<url><loc>${origin}/guide</loc></url>`]);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
