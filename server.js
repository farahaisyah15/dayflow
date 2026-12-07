// DayFlow push server (optional). Serves the app and sends Web Push reminders when the browser is closed.
// Requires: npm install web-push   |   env: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:you@example.com)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const webpush = require('web-push');
const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, '..');
const DB = path.join(__dirname, 'data.json');
const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) { console.error('Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (npx web-push generate-vapid-keys)'); process.exit(1); }
webpush.setVapidDetails(VAPID_SUBJECT || 'mailto:admin@example.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

let db = { devices: {} }; // deviceId -> { subscription, reminders:[{id,title,body,at,sent}] }
try { db = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch (_) {}
const persist = () => fs.writeFileSync(DB, JSON.stringify(db));

const body = req => new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch (_) { r({}); } }); });
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/vapid-public-key') return json(res, 200, { key: VAPID_PUBLIC_KEY });
  if (url.pathname === '/api/subscribe' && req.method === 'POST') {
    const b = await body(req); if (!b.deviceId || !b.subscription) return json(res, 400, { error: 'bad request' });
    db.devices[b.deviceId] = Object.assign(db.devices[b.deviceId] || { reminders: [] }, { subscription: b.subscription }); persist(); return json(res, 200, { ok: true });
  }
  if (url.pathname === '/api/sync' && req.method === 'POST') {
    const b = await body(req), d = db.devices[b.deviceId]; if (!d) return json(res, 404, { error: 'unknown device' });
    const sent = new Set((d.reminders || []).filter(r => r.sent).map(r => r.id));
    d.reminders = (b.reminders || []).map(r => ({ id: r.id, title: r.title, body: r.body, at: r.at, sent: sent.has(r.id) })); persist(); return json(res, 200, { ok: true });
  }
  // static files
  const file = path.join(ROOT, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(ROOT) || file.includes('server')) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(file, (err, data) => { if (err) { res.writeHead(404); return res.end('Not found'); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain' }); res.end(data); });
}).listen(PORT, () => console.log('DayFlow on http://localhost:' + PORT));

// Scheduler: every 30s send due reminders
setInterval(async () => {
  const now = Date.now(); let dirty = false;
  for (const [id, d] of Object.entries(db.devices)) for (const r of d.reminders || []) {
    if (r.sent || r.at > now || now - r.at > 6 * 3600e3) continue;
    try { await webpush.sendNotification(d.subscription, JSON.stringify({ title: r.title, body: r.body, tag: r.id })); r.sent = true; dirty = true; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { delete db.devices[id]; dirty = true; break; } }
  }
  if (dirty) persist();
}, 30000);
