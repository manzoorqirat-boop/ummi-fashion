import { json, fail, randomHex } from '../../_lib.js';
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' };
const MAX = { image: 8 * 1024 * 1024, video: 40 * 1024 * 1024 };
const ascii = (b, from, to) => String.fromCharCode(...b.slice(from, to));
function sniff(type, b) {
  if (type === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (type === 'image/png') return b[0] === 0x89 && ascii(b, 1, 4) === 'PNG';
  if (type === 'image/webp') return ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP';
  if (type === 'video/mp4') return ascii(b, 4, 8) === 'ftyp';
  if (type === 'video/webm') return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
  return false;
}
export async function onRequestPost({ request, env }) {
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) return fail('Only JPG, PNG, WebP photos and MP4 or WebM videos can be uploaded.', 415);
  const kind = type.startsWith('video/') ? 'video' : 'image';
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX[kind]) return fail(kind === 'video' ? 'Videos must be under 40 MB.' : 'Photos must be under 8 MB.', 413);
  const buf = await request.arrayBuffer();
  if (!buf.byteLength) return fail('Empty file');
  if (buf.byteLength > MAX[kind]) return fail(kind === 'video' ? 'Videos must be under 40 MB.' : 'Photos must be under 8 MB.', 413);
  if (!sniff(type, new Uint8Array(buf.slice(0, 16)))) return fail('That file does not look like a real ' + (kind === 'video' ? 'video' : 'photo') + '.', 415);
  const name = `${Date.now().toString(36)}-${randomHex(8)}.${ext}`;
  await env.MEDIA.put('u/' + name, buf, { httpMetadata: { contentType: type } });
  return json({ url: '/media/u/' + name }, 201);
}
