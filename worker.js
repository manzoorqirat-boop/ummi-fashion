// Runs the shop as a Cloudflare Worker (ummifashion.com). Files in the folder are served as static
// assets first; anything that is not a file comes here and goes to the same handlers in functions/,
// so the code works the same on Workers and on Cloudflare Pages.
import * as adminMiddleware from './functions/api/admin/_middleware.js';
import * as adminMe from './functions/api/admin/me.js';
import * as adminOrders from './functions/api/admin/orders.js';
import * as adminOrder from './functions/api/admin/orders/[id].js';
import * as adminPassword from './functions/api/admin/password.js';
import * as adminProducts from './functions/api/admin/products.js';
import * as adminProduct from './functions/api/admin/products/[id].js';
import * as adminReorder from './functions/api/admin/reorder.js';
import * as adminShopDetails from './functions/api/admin/shop-details.js';
import * as adminShopSettings from './functions/api/admin/shop-settings.js';
import * as adminTestAlert from './functions/api/admin/test-alert.js';
import * as adminUpload from './functions/api/admin/upload.js';
import * as checkout from './functions/api/checkout.js';
import * as login from './functions/api/login.js';
import * as logout from './functions/api/logout.js';
import * as payVerify from './functions/api/payment/verify.js';
import * as payWebhook from './functions/api/payment/webhook.js';
import * as products from './functions/api/products.js';
import * as shopConfig from './functions/api/shop-config.js';
import * as media from './functions/media/[[path]].js';
import * as productPage from './functions/p/[id].js';
import * as policy from './functions/policy/[page].js';
import * as robots from './functions/robots.txt.js';
import * as sitemap from './functions/sitemap.xml.js';

// [path pattern, module]. ':name' is one part of the path, '*name' is the rest of it.
const ROUTES = [
  ['/api/admin/me', adminMe], ['/api/admin/orders', adminOrders], ['/api/admin/orders/:id', adminOrder],
  ['/api/admin/password', adminPassword], ['/api/admin/products', adminProducts], ['/api/admin/products/:id', adminProduct],
  ['/api/admin/reorder', adminReorder], ['/api/admin/shop-details', adminShopDetails], ['/api/admin/shop-settings', adminShopSettings],
  ['/api/admin/test-alert', adminTestAlert], ['/api/admin/upload', adminUpload],
  ['/api/checkout', checkout], ['/api/login', login], ['/api/logout', logout],
  ['/api/payment/verify', payVerify], ['/api/payment/webhook', payWebhook],
  ['/api/products', products], ['/api/shop-config', shopConfig],
  ['/media/*path', media], ['/p/:id', productPage], ['/policy/:page', policy],
  ['/robots.txt', robots], ['/sitemap.xml', sitemap],
];

function match(pattern, path) {
  const p = pattern.split('/'), s = path.split('/'), params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith('*')) { const rest = s.slice(i).filter(Boolean).map(decodeURIComponent); if (!rest.length) return null; params[p[i].slice(1)] = rest; return params; }
    if (i >= s.length) return null;
    if (p[i].startsWith(':')) { if (!s[i]) return null; params[p[i].slice(1)] = decodeURIComponent(s[i]); continue; }
    if (p[i] !== s[i]) return null;
  }
  return s.length === p.length ? params : null;
}

function handlerFor(mod, method) {
  const name = 'onRequest' + method.charAt(0) + method.slice(1).toLowerCase();
  return mod[name] || (method === 'HEAD' && mod.onRequestGet) || mod.onRequest || null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    for (const [pattern, mod] of ROUTES) {
      const params = match(pattern, path);
      if (!params) continue;
      const handler = handlerFor(mod, request.method);
      if (!handler) return new Response('Method not allowed', { status: 405 });
      const base = { request, env, params, data: {}, waitUntil: (p) => ctx.waitUntil(p), passThroughOnException: () => ctx.passThroughOnException() };
      const run = () => handler({ ...base, next: () => env.ASSETS.fetch(request) });
      // Every /api/admin/ address needs the owner to be signed in.
      if (path.startsWith('/api/admin/')) return adminMiddleware.onRequest({ ...base, next: run });
      return run();
    }
    if (path.startsWith('/api/')) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'content-type': 'application/json' } });
    return env.ASSETS.fetch(request);
  },
};
