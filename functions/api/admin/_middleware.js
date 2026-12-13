import { fail, getSession } from '../../_lib.js';
// Every /api/admin/* route needs a signed-in owner session.
export async function onRequest({ request, env, next }) {
  const h = await getSession(env, request);
  if (!h) return fail('Please sign in', 401);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    if (request.headers.get('x-requested-with') !== 'ummi-admin') return fail('Bad request', 403);
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).host !== new URL(request.url).host) return fail('Bad request', 403);
  }
  const res = await next();
  res.headers.set('cache-control', 'no-store');
  return res;
}
