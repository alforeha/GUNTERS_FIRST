// Minimal Chrome DevTools Protocol driver for local Edge/Chrome (private QA tooling).
// Uses Node's built-in WebSocket; no browser-automation dependency.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_BROWSER = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

export async function launch({ port = 9333, userDataDir, headless = true, browser = process.env.CDP_BROWSER ?? DEFAULT_BROWSER, extraArgs = [] } = {}) {
  const args = [
    `--remote-debugging-port=${port}`, `--user-data-dir=${userDataDir}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
    ...(headless ? ['--headless=new'] : []), ...extraArgs, 'about:blank',
  ];
  const proc = spawn(browser, args, { stdio: 'ignore', detached: false });
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    await new Promise((r) => setTimeout(r, 150));
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* not up yet */ }
  }
  if (!target) { proc.kill(); throw new Error('browser did not expose a page target'); }
  const page = await connect(target.webSocketDebuggerUrl);
  page.close = async () => { try { await page.send('Browser.close'); } catch { /* ignore */ } proc.kill(); };
  return page;
}

export async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(`${msg.error.message} ${msg.error.data ?? ''}`)) : resolve(msg.result);
    } else if (msg.method) {
      for (const fn of listeners.get(msg.method) ?? []) fn(msg.params);
    }
  };
  const page = {
    send(method, params = {}) {
      const id = nextId++;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    },
    on(method, fn) { listeners.set(method, [...(listeners.get(method) ?? []), fn]); },
    async eval(expression, { awaitPromise = true, timeoutMs = 600_000 } = {}) {
      const r = await page.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, timeout: timeoutMs });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    async goto(url, { waitFor = null, timeoutMs = 120_000 } = {}) {
      await page.send('Page.enable');
      await page.send('Runtime.enable');
      const loaded = new Promise((r) => page.on('Page.loadEventFired', r));
      await page.send('Page.navigate', { url });
      await loaded;
      if (waitFor) await page.waitFor(waitFor, timeoutMs);
    },
    async waitFor(expression, timeoutMs = 120_000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeoutMs) {
        if (await page.eval(`Boolean(${expression})`)) return;
        await new Promise((r) => setTimeout(r, 200));
      }
      throw new Error(`timed out waiting for ${expression}`);
    },
    async viewport(width, height, { mobile = false, dpr = 1 } = {}) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
      if (mobile) await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    },
    async screenshot(file, clip) {
      const r = await page.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
      return file;
    },
  };
  return page;
}
