// Delivery channels. Each is turned on by its environment variable; secrets stay in the environment.
export function channels(env = process.env) {
  const c = [];
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) c.push({ name: 'telegram', send: (f, t) => f(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: t, disable_web_page_preview: true }) }) });
  if (env.DISCORD_WEBHOOK_URL) c.push({ name: 'discord', send: (f, t) => f(env.DISCORD_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: t }) }) });
  if (env.SLACK_WEBHOOK_URL) c.push({ name: 'slack', send: (f, t) => f(env.SLACK_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: t }) }) });
  if (env.NTFY_TOPIC) c.push({ name: 'ntfy', send: (f, t) => f((env.NTFY_SERVER || 'https://ntfy.sh') + '/' + encodeURIComponent(env.NTFY_TOPIC), { method: 'POST', headers: { Title: 'Tessera alert', Priority: 'high' }, body: t }) });
  if (env.WEBHOOK_URL) c.push({ name: 'webhook', send: (f, t, e) => f(env.WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: t, ...e }) }) });
  return c;
}
export async function notify(chs, text, extra = {}, f = fetch) {
  const res = await Promise.allSettled(chs.map((c) => c.send(f, text, extra).then((r) => { if (r && r.ok === false) throw new Error(c.name + ' HTTP ' + r.status); })));
  return res.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
}
