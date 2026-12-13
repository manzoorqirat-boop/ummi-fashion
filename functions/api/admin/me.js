import { json, getSetting } from '../../_lib.js';
export async function onRequestGet({ env }) { return json({ ok: true, username: (await getSetting(env, 'username')) || 'owner' }); }
