// Captures the watch-off, pending, reconnect and SOS states of /beranda.
// The live and SOS states are faked inside the browser (route interception),
// so nothing is written to the backend.
//   node scripts/capture-states.mjs <outDir> [baseUrl]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const out = process.argv[2];
const base = process.argv[3] ?? 'http://127.0.0.1:3000';
if (!out) throw new Error('usage: capture-states.mjs <outDir> [baseUrl]');
await mkdir(out, { recursive: true });

const channel = process.env.JAGSI_BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : 'chromium');
const browser = await chromium.launch({ channel, headless: true });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open(width, height, { sos = null } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  // Keep a handle on the dashboard's EventSource so a "telemetry" event can be fired.
  await page.addInitScript(() => {
    const Native = window.EventSource;
    window.__streams = [];
    window.EventSource = class extends Native { constructor(...a) { super(...a); window.__streams.push(this); } };
  });
  if (sos) {
    await page.routeWebSocket(/\/ws\/alerts/, ws => {
      ws.send(JSON.stringify({ type: 'hello', data: { at: new Date().toISOString(), open_alerts: [sos] } }));
      ws.onMessage(() => {});
    });
  }
  await page.goto(`${base}/beranda`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}

async function goLive(page) {
  await page.route(/\/telemetry\/latest/, async route => {
    const response = await route.fetch();
    const body = await response.json();
    const now = new Date().toISOString();
    body.received_at = now;
    body.timestamp = now;
    body.device_state = 'online';
    await route.fulfill({ response, json: body });
  });
  await page.evaluate(() => window.__streams.forEach(s => s.dispatchEvent(new Event('telemetry'))));
}

const shots = [];
const shot = async (page, name, fullPage = false) => {
  const path = join(out, `${name}.png`);
  await page.screenshot({ path, fullPage });
  shots.push(path);
};

try {
  for (const [label, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const { context, page } = await open(width, height);
    await page.locator('.watch-off-card').waitFor({ timeout: 15000 });
    await wait(900);
    await shot(page, `${label}-1-watch-off-overlay`);

    await page.getByRole('button', { name: 'Lihat dashboard' }).click();
    await wait(500);
    await page.evaluate(() => scrollTo(0, 0));
    await shot(page, `${label}-2-pending-dashboard`, true);

    const nav = page.locator('header').first();
    await nav.screenshot({ path: join(out, `${label}-3a-logo-off.png`) });
    await goLive(page);
    await page.locator('.brand-link[data-phase=pulse]').waitFor({ timeout: 8000 });
    await wait(450);
    await nav.screenshot({ path: join(out, `${label}-3b-logo-pulse.png`) });
    await page.locator('.brand-link[data-phase=done]').waitFor({ timeout: 4000 });
    await wait(400);
    await nav.screenshot({ path: join(out, `${label}-3c-logo-terhubung.png`) });
    await page.locator('.brand-link[data-phase=idle]').waitFor({ timeout: 5000 });
    await nav.screenshot({ path: join(out, `${label}-3d-logo-on.png`) });
    await page.evaluate(() => window.__streams.forEach(s => s.dispatchEvent(new Event('telemetry'))));
    await wait(600);
    await page.evaluate(() => scrollTo(0, 0));
    await shot(page, `${label}-4-live-dashboard`, true);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (overflow) console.error(`${label}: horizontal overflow`);
    await context.close();
  }

  const now = new Date().toISOString();
  const sos = {
    alert_id: 'capture-sos', device_id: 'jagsi-watch-01', alert_type: 'manual_sos', source: 'device_rule',
    status: 'unresolved', timestamp: now, received_at: now, confidence: null, accel_peak_g: null, attempts: 1,
    vitals: { heart_rate: 118, spo2: 95, body_temperature: 36.8 },
  };
  for (const [label, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const { context, page } = await open(width, height, { sos });
    await page.getByRole('alertdialog').waitFor({ timeout: 15000 });
    await wait(700); // glow at its peak
    await shot(page, `${label}-5-sos`);
    await context.close();
  }
} finally {
  await browser.close();
}
console.log(shots.join('\n'));
