// Public: serves photos and videos uploaded by the owner from R2 (with Range support so videos play on iPhones).
const KEY_RE = /^u\/[A-Za-z0-9_\-.]{1,100}$/;
async function serve(request, env, params, head) {
  const key = [].concat(params.path || []).join('/');
  if (!KEY_RE.test(key) || key.includes('..')) return new Response('Not found', { status: 404 });
  const meta = await env.MEDIA.head(key);
  if (!meta) return new Response('Not found', { status: 404 });
  const h = new Headers();
  meta.writeHttpMetadata(h);
  h.set('etag', meta.httpEtag);
  h.set('accept-ranges', 'bytes');
  h.set('cache-control', 'public, max-age=31536000, immutable');
  h.set('x-content-type-options', 'nosniff');
  if (request.headers.get('if-none-match') === meta.httpEtag) return new Response(null, { status: 304, headers: h });
  const size = meta.size;
  let status = 200, range;
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (m && (m[1] || m[2])) {
    let start, end;
    if (m[1] === '') { const n = Math.min(Number(m[2]), size); start = size - n; end = size - 1; }
    else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    range = { offset: start, length: end - start + 1 };
    status = 206;
    h.set('content-range', `bytes ${start}-${end}/${size}`);
    h.set('content-length', String(range.length));
  } else h.set('content-length', String(size));
  if (head) return new Response(null, { status, headers: h });
  const obj = await env.MEDIA.get(key, range ? { range } : undefined);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, { status, headers: h });
}
export const onRequestGet = ({ request, env, params }) => serve(request, env, params, false);
export const onRequestHead = ({ request, env, params }) => serve(request, env, params, true);
