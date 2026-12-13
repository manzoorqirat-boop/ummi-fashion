import { json, fail, cleanProduct, isInvalid, slugify, randomHex } from '../../_lib.js';
export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT json FROM products ORDER BY position ASC, rowid ASC').all();
  return json(results.map((r) => JSON.parse(r.json)));
}
export async function onRequestPost({ request, env }) {
  let raw; try { raw = await request.json(); } catch (e) { return fail('Bad request'); }
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM products').first();
  if (count.n >= 300) return fail('Product limit reached');
  let id = slugify(raw && raw.name);
  if (await env.DB.prepare('SELECT 1 AS x FROM products WHERE id=?').bind(id).first()) id += '-' + randomHex(2);
  let p; try { p = cleanProduct(raw, id); } catch (e) { if (isInvalid(e)) return fail(e.message); throw e; }
  const pos = await env.DB.prepare('SELECT COALESCE(MAX(position),0)+1 AS p FROM products').first();
  await env.DB.prepare('INSERT INTO products(id,position,json,updated_at) VALUES(?,?,?,?)').bind(id, pos.p, JSON.stringify(p), Date.now()).run();
  return json(p, 201);
}
