import { json, fail } from '../../_lib.js';
import { alertsOn, sendAlert } from '../../_shop.js';
// Owner: sends a test message to the Telegram chat set in Cloudflare, to check that new-order alerts work.
export async function onRequestPost({ env }) {
  if (!alertsOn(env)) return fail('Alerts are not set up yet. Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Cloudflare (see README).');
  const ok = await sendAlert(env, 'Test from Ummi Fashion: new-order alerts are working.');
  return ok ? json({ ok: true }) : fail('Telegram did not accept the message. Check the bot token and chat ID, and send your bot a message first.', 502);
}
