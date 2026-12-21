import { json, fail } from '../../_lib.js';
import { getDetails, saveDetails } from '../../_policy.js';
// Owner: business details shown on the policy pages (returns, shipping, privacy, terms, contact).
export async function onRequestGet({ env }) { return json(await getDetails(env)); }
export async function onRequestPut({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return fail('Bad request'); }
  const err = await saveDetails(env, b);
  if (err) return fail(err);
  return json(await getDetails(env));
}
