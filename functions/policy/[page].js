import { renderPolicy, PAGES } from '../_policy.js';
// Public: /policy/returns, /policy/shipping, /policy/privacy, /policy/terms, /policy/contact
export async function onRequestGet({ env, params, request }) {
  const page = String(params.page || '');
  if (!Object.prototype.hasOwnProperty.call(PAGES, page)) return Response.redirect(new URL('/policy/contact', request.url).toString(), 302);
  const html = await renderPolicy(env, page, new URL(request.url).origin);
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
