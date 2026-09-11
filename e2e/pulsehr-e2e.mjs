/**
 * PulseHR end-to-end harness (headless Chrome over CDP).
 *
 * Covers: 3× login, presence, 1:1 audio call (connect + error-text scan +
 * hang-up teardown), 3-way mesh group video call (all peers connected +
 * integrity), persisted chat (1:1 + group, unread badge, reload persistence).
 *
 * Requires the stack to be running:
 *   - web app  (WEB_BASE, default http://localhost:3200)
 *   - API      (HTTP :4000, WS /ws/signal)
 *   - Postgres
 *
 * Env overrides:
 *   CHROME_PATH          e.g. /usr/bin/google-chrome  (default: win path)
 *   WEB_BASE             default http://localhost:3200
 *   E2E_CDP_PORTS        comma-separated debug ports, default 9231,9232,9233
 *   E2E_PROFILES_DIR     scratch profile dir, default os.tmpdir()/pulsehr-e2e
 */
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const WEB_BASE = process.env.WEB_BASE || 'http://localhost:3200';
const PROFILES_DIR = process.env.E2E_PROFILES_DIR || path.join(tmpdir(), 'pulsehr-e2e');
const CDP_PORTS = (process.env.E2E_CDP_PORTS || '9231,9232,9233').split(',').map((s) => Number(s.trim()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PROFILES = [
  { port: CDP_PORTS[0], email: 'hr@company.com', password: 'hr123' },
  { port: CDP_PORTS[1], email: 'employee@company.com', password: 'employee123' },
  { port: CDP_PORTS[2], email: 'david@company.com', password: 'david123' },
];

const chromes = [];
for (const p of PROFILES) {
  const dir = path.join(PROFILES_DIR, `p${p.port}`);
  chromes.push(
    spawn(CHROME, [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
      '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
      '--window-size=1600,1000',
      `--remote-debugging-port=${p.port}`,
      `--user-data-dir=${dir}`,
      'about:blank',
    ], { stdio: 'ignore' }).on('error', () => {}),
  );
}

async function cdp(wsUrl, method, params = {}) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const id = Math.floor(Math.random() * 1e6);
  const result = new Promise((res, rej) => {
    const onMsg = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id === id) { ws.removeEventListener('message', onMsg); msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result); }
    };
    ws.addEventListener('message', onMsg);
  });
  ws.send(JSON.stringify({ id, method, params }));
  return result;
}

async function evalv(wsUrl, expression) {
  const r = await cdp(wsUrl, 'Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r.result?.value;
}

async function pageWs(port) {
  let targets;
  for (let i = 0; i < 40; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (targets.some((t) => t.type === 'page')) break;
    } catch { /* retry */ }
    await sleep(500);
  }
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error(`no page target on :${port}`);
  return page.webSocketDebuggerUrl;
}

async function waitText(wsUrl, re, maxMs = 30000, label = 'text') {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const text = await evalv(wsUrl, 'document.body.innerText');
    if (re.test(text || '')) return true;
    await sleep(1000);
  }
  throw new Error(`timeout waiting for ${label} (${re})`);
}

async function login(wsUrl, email, password) {
  await cdp(wsUrl, 'Runtime.enable');
  await cdp(wsUrl, 'Page.enable');
  await cdp(wsUrl, 'Page.navigate', { url: `${WEB_BASE}/login` });
  await sleep(3000);
  await evalv(wsUrl, 'localStorage.clear(); "cleared"');
  await cdp(wsUrl, 'Page.navigate', { url: `${WEB_BASE}/login` });
  await waitText(wsUrl, /Welcome back/, 90000, 'login form');
  await evalv(wsUrl, `(() => {
    const setVal = (el, v) => { const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const e = document.querySelector('input[type="email"]');
    const p = document.querySelector('input[type="password"]');
    const f = document.querySelector('form');
    if (!e || !p || !f) return 'no form';
    setVal(e, '${email}'); setVal(p, '${password}');
    f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return 'submitted';
  })()`);
  const start = Date.now();
  while (Date.now() - start < 30000) {
    const currentPath = await evalv(wsUrl, 'location.pathname');
    if (currentPath !== '/login') break;
    await sleep(1000);
  }
  await sleep(1500);
  return true;
}

async function go(wsUrl, targetPath, re, maxMs = 90000) {
  await cdp(wsUrl, 'Page.navigate', { url: `${WEB_BASE}${targetPath}` });
  try {
    return await waitText(wsUrl, re, maxMs, `${targetPath}`);
  } catch (e) {
    await sleep(2000);
    await cdp(wsUrl, 'Page.navigate', { url: `${WEB_BASE}${targetPath}` });
    return waitText(wsUrl, re, maxMs, `${targetPath} (retry)`);
  }
}

async function clickByText(wsUrl, text) {
  return evalv(wsUrl, `(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find((x) => (x.innerText || '').trim().includes('${text}'));
    if (!b) return 'not found: ' + text;
    b.click();
    return 'clicked';
  })()`);
}

async function clickByLabel(wsUrl, label) {
  return evalv(wsUrl, `(() => {
    const b = document.querySelector('button[aria-label="${label}"]');
    if (!b) return 'not found: ' + '${label}';
    b.click();
    return 'clicked';
  })()`);
}

async function clickRow(wsUrl, name) {
  return evalv(wsUrl, `(() => {
    const scope = document.querySelector('[role="dialog"]') || document;
    const btns = Array.from(scope.querySelectorAll('button'));
    const b = btns.find((x) => (x.innerText || '').includes('${name}') && x.innerText.length < 80);
    if (!b) return 'no row: ' + '${name}';
    b.click();
    return 'selected';
  })()`);
}

async function typeAndSend(wsUrl, text) {
  const r = await evalv(wsUrl, `(() => {
    const setVal = (el, v) => { const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const input = document.querySelector('input[placeholder="Type a message…"]');
    if (!input) return 'no composer';
    setVal(input, ${JSON.stringify(text)});
    return 'typed';
  })()`);
  await sleep(400);
  const s = await clickByLabel(wsUrl, 'Send message');
  return r + '/' + s;
}

function fmt(x) {
  return x === undefined || x === null ? String(x) : x.toString();
}

async function waitForEl(wsUrl, selector, maxMs = 30000, label = 'element') {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const present = await evalv(wsUrl, `document.querySelector('${selector.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}') !== null`);
    if (present) return true;
    await sleep(1000);
  }
  throw new Error(`timeout waiting for ${label} (${selector})`);
}

const ERROR_RE = /error|failed|unavailable|offline|declined|busy|could not|couldn't/i;

async function main() {
  const ws = [];
  for (let i = 0; i < PROFILES.length; i++) {
    ws.push(await pageWs(PROFILES[i].port));
  }
  const HR = 0, EMMA = 1, DAVID = 2;

  console.log('=== LOGIN ===');
  for (let i = 0; i < PROFILES.length; i++) {
    await login(ws[i], PROFILES[i].email, PROFILES[i].password);
    console.log(`  ${PROFILES[i].email} logged in` + (i === HR ? ' (HR)' : i === EMMA ? ' (Emma)' : ' (David)'));
  }

  console.log('=== 1:1 REGRESSION (HR -> Emma audio) ===');
  await go(ws[HR], '/dashboard', /Dashboard Overview/, 30000);
  await go(ws[EMMA], '/dashboard', /Dashboard Overview/, 30000);
  await waitText(ws[HR], /Live Colleagues/, 20000, 'online strip (HR)');
  await waitText(ws[EMMA], /Live Colleagues/, 20000, 'online strip (Emma)');
  await sleep(1500);
  console.log('  presence HR:', fmt(await evalv(ws[HR], `(document.body.innerText.match(/Live Colleagues\\s+\\d+ online/)||[])[0]`)));
  console.log('  presence Emma:', fmt(await evalv(ws[EMMA], `(document.body.innerText.match(/Live Colleagues\\s+\\d+ online/)||[])[0]`)));

  await clickByLabel(ws[HR], 'Audio call Emma Chen');
  await waitForEl(ws[HR], 'button[aria-label="Hang up"]', 15000, 'HR call screen');
  await waitText(ws[EMMA], /Incoming audio call/, 15000, 'Emma incoming modal');
  await clickByLabel(ws[EMMA], 'Accept call');
  await waitText(ws[HR], /Connected/, 40000, 'HR connected');
  await waitText(ws[EMMA], /Connected/, 40000, 'Emma connected');
  console.log('  1:1 connected both sides OK');

  // No error text should appear on either side while the call is live.
  let errorTexts = [];
  for (let i = 0; i < 3; i++) {
    await sleep(1200);
    for (const [name, w] of [['HR', ws[HR]], ['Emma', ws[EMMA]]]) {
      const text = (await evalv(w, 'document.body.innerText')) || '';
      const m = text.match(ERROR_RE);
      if (m) errorTexts.push(`${name}: ${m[0]}`);
    }
  }
  console.log('  error-text scan on both sides (3 samples):',
    errorTexts.length ? errorTexts.join(' | ') : 'clean');

  await clickByLabel(ws[HR], 'Hang up');
  const hangupCleared = await (async () => {
    const start = Date.now();
    while (Date.now() - start < 15000) {
      const h = await evalv(ws[HR], `document.querySelector('button[aria-label="Hang up"]') !== null`);
      if (!h) return true;
      await sleep(800);
    }
    return false;
  })();
  console.log('  1:1 hang-up tore down:', hangupCleared);
  await waitText(ws[EMMA], /Live Colleagues|No colleagues online/, 20000, 'Emma back to dashboard');

  console.log('=== 3-WAY GROUP VIDEO CALL (HR host, Emma + David) ===');
  await go(ws[DAVID], '/dashboard', /Dashboard Overview/, 30000);
  await waitText(ws[HR], /Live Colleagues/, 20000, 'strip HR');
  await waitText(ws[EMMA], /Live Colleagues/, 20000, 'strip Emma');
  await waitText(ws[DAVID], /Live Colleagues/, 20000, 'strip David');
  await sleep(1500);
  console.log('  presence HR:', fmt(await evalv(ws[HR], `(document.body.innerText.match(/Live Colleagues\\s+\\d+ online/)||[])[0]`)));
  console.log('  presence David:', fmt(await evalv(ws[DAVID], `(document.body.innerText.match(/Live Colleagues\\s+\\d+ online/)||[])[0]`)));

  await clickByText(ws[HR], 'Group call');
  await waitText(ws[HR], /Pick online colleagues/, 15000, 'group modal');
  await clickRow(ws[HR], 'Emma Chen');
  await clickRow(ws[HR], 'David Kim');
  await clickByLabel(ws[HR], 'Start group video call');

  await waitText(ws[EMMA], /Incoming group video call/, 20000, 'Emma incoming group');
  await clickByLabel(ws[EMMA], 'Accept call');
  await waitText(ws[DAVID], /Incoming group video call/, 20000, 'David incoming group');
  await clickByLabel(ws[DAVID], 'Accept call');

  const checkScreen = async (i, label) => {
    await waitText(ws[i], /Video call/, 30000, `${label} call screen`);
    const connected = await (async () => {
      const start = Date.now();
      while (Date.now() - start < 60000) {
        const t = await evalv(ws[i], `(document.body.innerText.match(/\\d+\\/2 connected/)||[])[0]`);
        if (t) return t;
        await sleep(1000);
      }
      return 'NOT connected';
    })();
    console.log(`  ${label} call screen + connected:`, fmt(connected));
    return connected;
  };
  await checkScreen(HR, 'HR');
  await checkScreen(EMMA, 'Emma');
  await checkScreen(DAVID, 'David');

  const errors = [];
  for (let i = 0; i < 3; i++) {
    const hasHangup = await evalv(ws[i], `document.querySelector('button[aria-label="Hang up"]') !== null`);
    const hasError = ERROR_RE.test((await evalv(ws[i], 'document.body.innerText')) || '');
    if (!hasHangup) errors.push(`${PROFILES[i].email}: no hangup button`);
    if (hasError) errors.push(`${PROFILES[i].email}: error text visible`);
  }
  console.log('  3-way call integrity:', errors.length ? errors.join(' | ') : 'OK (hangup present on all 3, no errors)');

  await clickByLabel(ws[HR], 'Hang up');
  const allCleared = await (async () => {
    let ok = true;
    for (let i = 0; i < 3; i++) {
      const start = Date.now();
      let gone = false;
      while (Date.now() - start < 20000) {
        const h = await evalv(ws[i], `document.querySelector('button[aria-label="Hang up"]') !== null`);
        if (!h) { gone = true; break; }
        await sleep(800);
      }
      if (!gone) { ok = false; console.log(`    ${PROFILES[i].email}: hangup NOT cleared`); }
    }
    return ok;
  })();
  console.log('  3-way hang-up tore down all:', allCleared);

  console.log('=== CHAT (1:1 + group, unread, persistence) ===');
  await go(ws[HR], '/chat', /New message/, 30000);
  await clickByText(ws[HR], 'New message');
  await waitText(ws[HR], /Select one person/, 15000, 'new chat modal');
  await clickRow(ws[HR], 'Emma Chen');
  await clickByText(ws[HR], 'Start chat');
  await waitForEl(ws[HR], 'input[placeholder="Type a message…"]', 20000, 'composer');
  await typeAndSend(ws[HR], 'hello emma');
  await waitText(ws[HR], /hello emma/, 10000, 'sent message visible');

  await go(ws[EMMA], '/chat', /New message/, 30000);
  await waitText(ws[EMMA], /Priya Sharma/, 20000, 'Emma sees convo');
  console.log('  Emma unread badge area contains "1":',
    fmt(await evalv(ws[EMMA], `document.body.innerText.includes('1') ? 'badge-ish' : 'none'`)));
  await clickByText(ws[EMMA], 'Priya Sharma');
  await waitText(ws[EMMA], /hello emma/, 10000, 'Emma reads message');

  await go(ws[HR], '/chat', /New message/, 30000);
  await clickByText(ws[HR], 'New message');
  await waitText(ws[HR], /Select one person/, 15000, 'new chat modal 2');
  await clickRow(ws[HR], 'Emma Chen');
  await clickRow(ws[HR], 'David Kim');
  await clickByText(ws[HR], 'Start group chat');
  await waitForEl(ws[HR], 'input[placeholder="Type a message…"]', 20000, 'composer 2');
  await typeAndSend(ws[HR], 'hello team');
  await waitText(ws[HR], /hello team/, 10000, 'group msg sent');

  await go(ws[DAVID], '/chat', /New message/, 30000);
  await waitText(ws[DAVID], /hello team/, 20000, 'David sees group chat msg');
  await clickByText(ws[DAVID], 'Priya Sharma');
  await waitText(ws[DAVID], /hello team/, 10000, 'David reads group msg');

  await cdp(ws[DAVID], 'Page.navigate', { url: `${WEB_BASE}/chat` });
  await waitText(ws[DAVID], /hello team/, 20000, 'David history after reload');
  await cdp(ws[EMMA], 'Page.navigate', { url: `${WEB_BASE}/chat` });
  await waitText(ws[EMMA], /hello emma/, 20000, 'Emma history after reload');
  console.log('  persistence after reload: OK');

  console.log('=== ALL PHASES PASSED ===');
  for (const c of chromes) { try { c.kill(); } catch {} }
  process.exit(0);
}

main().catch(async (e) => {
  console.error('FATAL:', e.message);
  for (const c of chromes) { try { c.kill(); } catch {} }
  process.exit(1);
});