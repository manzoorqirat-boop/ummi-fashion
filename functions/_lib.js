// Shared helpers for the Ummi Fashion Style back end (Cloudflare Pages Functions).
const enc = new TextEncoder();
export const SESSION_COOKIE = '__Host-ummi_session';
const SESSION_DAYS = 7;
const PBKDF2_ITERATIONS = 100000; // Cloudflare Workers allows at most 100000

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}
export const fail = (message, status = 400) => json({ error: message }, status);

function toB64(buf) { let s = ''; for (const x of new Uint8Array(buf)) s += String.fromCharCode(x); return btoa(s); }
function fromB64(s) { const bin = atob(s); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }
export function randomHex(n) { return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, '0')).join(''); }
export async function sha256Hex(s) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export function newSalt() { return toB64(crypto.getRandomValues(new Uint8Array(16))); }
export async function deriveHash(password, saltB64) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations: PBKDF2_ITERATIONS }, key, 256);
  return toB64(bits);
}
export function safeEqual(a, b) {
  a = String(a); b = String(b);
  let r = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return r === 0;
}

export async function getSetting(env, key) {
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(key).first();
  return r ? r.value : null;
}
export async function setSetting(env, key, value) {
  await env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key, value).run();
}
export async function checkPassword(env, password) {
  const [salt, hash] = await Promise.all([getSetting(env, 'pw_salt'), getSetting(env, 'pw_hash')]);
  if (!salt || !hash) return false;
  return safeEqual(await deriveHash(String(password), salt), hash);
}
export async function checkCredentials(env, username, password) {
  const u = (await getSetting(env, 'username')) || 'owner';
  const okPw = await checkPassword(env, password); // always do the slow hash, whatever the username
  const okUser = safeEqual(String(username || '').trim().toLowerCase(), u);
  return okPw && okUser;
}

export function readCookie(request, name) {
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}
export async function getSession(env, request) {
  const t = readCookie(request, SESSION_COOKIE);
  if (!t || !/^[a-f0-9]{64}$/.test(t)) return null;
  const h = await sha256Hex(t);
  const row = await env.DB.prepare('SELECT token_hash, expires_at FROM sessions WHERE token_hash=?').bind(h).first();
  if (!row || row.expires_at < Date.now()) return null;
  return h;
}
export async function createSession(env) {
  const token = randomHex(32), h = await sha256Hex(token);
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at<?').bind(Date.now()).run();
  await env.DB.prepare('INSERT INTO sessions(token_hash,expires_at) VALUES(?,?)').bind(h, Date.now() + SESSION_DAYS * 864e5).run();
  return token;
}
export const cookieHeader = (token, maxAge) => `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
export const SESSION_MAX_AGE = SESSION_DAYS * 86400;
export const clientIp = (request) => request.headers.get('cf-connecting-ip') || 'unknown';

// ---------- product validation ----------
const MEDIA_RE = /^(?:\/media\/u\/[A-Za-z0-9_\-.]{1,100}|img\/[A-Za-z0-9_\-.]{1,80}|video\/[A-Za-z0-9_\-.]{1,80})$/;
class Invalid extends Error {}
const str = (v, max, label, required = false) => {
  if (v == null) v = '';
  if (typeof v !== 'string') throw new Invalid(`${label} must be text`);
  v = v.trim();
  if (required && !v) throw new Invalid(`${label} is required`);
  if (v.length > max) throw new Invalid(`${label} is too long (max ${max} characters)`);
  return v;
};
const money = (v, label) => {
  const n = Math.round(Number(v || 0));
  if (!Number.isFinite(n) || n < 0 || n > 10000000) throw new Invalid(`${label} must be a number from 0 to 10,000,000`);
  return n;
};
const media = (v, label) => {
  if (typeof v !== 'string' || !MEDIA_RE.test(v) || v.includes('..')) throw new Invalid(`${label} is not a valid file`);
  return v;
};
export function slugify(name) {
  return String(name).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'product';
}
export function cleanProduct(raw, id) {
  if (!raw || typeof raw !== 'object') throw new Invalid('Invalid product');
  const p = { id };
  p.name = str(raw.name, 120, 'Name', true);
  p.cat = str(raw.cat, 40, 'Category', true);
  p.tag = str(raw.tag, 20, 'Tag');
  p.note = str(raw.note, 40, 'Note');
  p.price = money(raw.price, 'Price');
  p.mrp = money(raw.mrp, 'Cut price');
  if (p.mrp && p.price && p.mrp <= p.price) throw new Invalid('Cut price must be higher than the price (or leave it empty)');
  p.desc = str(raw.desc, 4000, 'Description');
  if (!Array.isArray(raw.photos) || raw.photos.length < 1) throw new Invalid('Add at least one photo');
  if (raw.photos.length > 20) throw new Invalid('Maximum 20 photos');
  p.photos = raw.photos.map((x) => media(x, 'Photo'));
  const vids = Array.isArray(raw.videos) ? raw.videos : [];
  if (vids.length > 5) throw new Invalid('Maximum 5 videos');
  p.videos = vids.map((v) => {
    const o = { src: media(v && v.src, 'Video'), title: str(v && v.title, 60, 'Video title') };
    if (v && v.poster) o.poster = media(v.poster, 'Video poster');
    return o;
  });
  const cols = Array.isArray(raw.colours) && raw.colours.length ? raw.colours : [['Standard', '#b9b0c4']];
  if (cols.length > 12) throw new Invalid('Maximum 12 colours');
  p.colours = cols.map((c) => {
    const name = str(c && c[0], 30, 'Colour name', true), hex = String((c && c[1]) || '');
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) throw new Invalid('Colour must be a #rrggbb value');
    // Optional third value: how many are left in this colour. Empty means no limit.
    const q = c[2];
    if (q === undefined || q === null || q === '') return [name, hex.toLowerCase()];
    const n = Number(q);
    if (!Number.isInteger(n) || n < 0 || n > 100000) throw new Invalid(`Stock for ${name} must be a whole number from 0 to 100000, or empty for no limit`);
    return [name, hex.toLowerCase(), n];
  });
  if (raw.option && Array.isArray(raw.option.values) && raw.option.values.length) {
    const vals = raw.option.values.map((v) => str(v, 30, 'Option value', true));
    if (vals.length > 8) throw new Invalid('Maximum 8 option values');
    p.option = { label: str(raw.option.label, 20, 'Option label') || 'Type', values: vals };
  }
  const det = Array.isArray(raw.details) ? raw.details : [];
  if (det.length > 20) throw new Invalid('Maximum 20 detail rows');
  p.details = det.filter((d) => d && (String(d[0] || '').trim() || String(d[1] || '').trim())).map((d) => [str(d[0], 40, 'Detail label', true), str(d[1], 200, 'Detail value', true)]);
  const rating = Number(raw.rating || 0);
  if (rating) {
    if (!(rating >= 1 && rating <= 5)) throw new Invalid('Rating must be between 1 and 5');
    p.rating = Math.round(rating * 10) / 10;
    const rv = Math.round(Number(raw.reviews || 0));
    if (rv > 0) p.reviews = Math.min(rv, 10000000);
  }
  for (const k of ['tag', 'note', 'desc']) if (!p[k]) delete p[k];
  return p;
}
export const isInvalid = (e) => e instanceof Invalid;

export function mediaKeys(p) {
  const out = new Set();
  const add = (u) => { if (typeof u === 'string' && u.startsWith('/media/')) out.add(u.slice(7)); };
  (p.photos || []).forEach(add);
  (p.videos || []).forEach((v) => { add(v.src); add(v.poster); });
  return out;
}
// Delete uploaded files that no product uses any more.
export async function cleanupMedia(env, keys) {
  for (const key of keys) {
    const used = await env.DB.prepare('SELECT 1 AS x FROM products WHERE instr(json, ?) > 0 LIMIT 1').bind('/media/' + key).first();
    if (!used) { try { await env.MEDIA.delete(key); } catch (e) { /* ignore */ } }
  }
}
