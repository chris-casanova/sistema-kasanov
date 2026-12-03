// Sistema KASANOV · smoke test of the public demo (local platform + synthetic data + simulated Claude).
// Opens index.html in headless Chromium at 1280 px and 400 px and checks that the app boots, every main view renders,
// a full council mission runs with the 5 agents, the event log records a Rumbo step, and the Chronicle narrates it.
//
//   npm install            # installs Playwright (dev dependency)
//   npx playwright install chromium
//   npm test               # or: node tests/smoke.mjs [--shots docs/screenshots]
//
// Prints one line per check and a final "N checks passed". Exit code 1 if any check fails.
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTML = 'file://' + path.join(ROOT, 'index.html');
const SHOTS = (() => { const i = process.argv.indexOf('--shots'); return i > 0 ? path.resolve(process.argv[i + 1]) : ''; })();
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; console.log('  ok   ' + msg); } else { fail++; console.log('  FAIL ' + msg); } };
const wait = async (page, fn, ms = 8000) => { try { await page.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
const VIEWS = ['nexo', 'entreno', 'rumbo', 'proyectos', 'habilidades', 'repaso', 'finanzas', 'agenda', 'uso', 'diagnostico'];

const exe = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
for (const width of [1280, 400]) {
  const W = `[${width}px]`;
  const ctx = await browser.newContext({ viewport: { width, height: width > 600 ? 860 : 860 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push('page error: ' + e.message));
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|fonts\.g|ERR_/.test(t)) errors.push('console: ' + t.slice(0, 200)); });
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.goto(HTML); await page.waitForTimeout(2500);

  // 1) boot on the local platform with the demo data
  const rt = await page.evaluate(() => ({ st: !!(window.KASANOV_RUNTIME && window.KASANOV_RUNTIME.standalone), seeded: window.KASANOV_RUNTIME.seededDemo, mode: window.KASANOV_RUNTIME.claudeMode(), ver: window.KSN && window.KSN.nucleo && window.KSN.nucleo.APP_V }));
  ok(rt.st && rt.seeded && rt.mode === 'demo', `${W} boots on the local platform, seeded with demo data, Claude in demo mode`);
  ok(/^v\d+$/.test(String(rt.ver || '')), `${W} app version exposed by the core: ${rt.ver}`);
  ok(await wait(page, () => window.KSN.nucleo.S.projects.length >= 4), `${W} demo missions loaded from the local database`);
  const apis = await page.evaluate(() => window.__p8.apis().length);
  ok(apis >= 19, `${W} read-only data APIs the agents can query: ${apis}`);

  // 2) every main view renders without errors
  for (const v of VIEWS) {
    await page.evaluate(v => window.__m31b.show(v), v); await page.waitForTimeout(350);
    const r = await page.evaluate(v => { const p = document.getElementById('p-' + v); return { vis: !!p && !p.hidden && p.offsetParent !== null, len: p ? p.innerText.trim().length : 0 }; }, v);
    ok(r.vis && r.len > 20, `${W} view «${v}» renders (${r.len} chars)`);
    if (SHOTS && v === 'diagnostico') { await page.evaluate(() => { const e = document.getElementById('dg-mapa'); if (e) e.scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(300); }
    if (SHOTS && width === 1280 && ['nexo', 'rumbo', 'diagnostico', 'agenda'].includes(v)) await page.screenshot({ path: path.join(SHOTS, v + '-1280.png') });
    if (SHOTS && width === 400 && ['nexo', 'rumbo'].includes(v)) await page.screenshot({ path: path.join(SHOTS, v + '-400.png') });
  }
  await page.evaluate(() => window.__m31b.show('rumbo')); await page.waitForTimeout(300);
  ok(/Portafolio web con 3 proyectos/.test(await page.evaluate(() => document.getElementById('p-rumbo').innerText)), `${W} Rumbo shows the main mission`);
  ok(await noOverflow(page), `${W} no horizontal overflow in Rumbo`);

  // 3) a full council mission with the simulated Claude: planner, 5 dispatches, synthesis
  if (width === 1280) {
    await page.evaluate(() => window.__m31b.show('nexo'));
    await page.evaluate(() => window.__p27.run('Planear mi día: ronda completa para revisar el estado de todas mis áreas.', '', true, {}));
    const done = await wait(page, () => !document.querySelector('#scene-wrap.mission'), 60000); await page.waitForTimeout(500);
    const m = await page.evaluate(() => { const all = window.__p27.missions().slice(); const lv = window.__p27.live(); if (lv) all.push(lv);
      const x = all.sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')))[0] || {};
      return { status: x.status, who: (x.steps || []).filter(s => s.kind === 'report').map(s => s.who).sort().join(','), terr: (x.terr || []).length }; });
    ok(done && m.who === 'aprendizaje,carrera,finanzas,habitos,sistema', `${W} council mission convenes the 5 agents: ${m.who} (${m.status})`);
    ok(m.terr >= 5, `${W} synthesis reports one line per domain (${m.terr})`);
    if (SHOTS) { await page.waitForTimeout(3500); await page.evaluate(() => { const e = document.querySelector('#p-nexo .squad, #squad, [id*=escuadron]') || [...document.querySelectorAll('#p-nexo h2,#p-nexo h3,#p-nexo .lbl')].find(x => /Escuadr/i.test(x.textContent)); if (e) e.scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, 'mission-1280.png') }); }
  }

  // 4) event log: completing a Rumbo step derives a flat fact row (no text) in events/<today>
  const step = await page.evaluate(async () => { const N = window.KSN.nucleo, p = N.S.projects.find(x => x.id === 'demo-portafolio'), s = p.steps.find(x => !x.done);
    await window.__p16.rmStepOp(p.id, 'toggle', s.id); await N.eventosGuardar(); const e = await N.eventos(N.today());
    return { sid: p.id + '/' + s.id, rows: (e && e.h || []).filter(r => r.k === 'rumbo:paso' && r.a === 'done').map(r => r.id), text: JSON.stringify(e).includes(s.t) }; });
  ok(step.rows.includes(step.sid), `${W} event log records the completed step as a flat row: ${step.sid}`);
  ok(!step.text, `${W} event rows carry ids and codes only, never the step text`);

  // 5) the Chronicle (profile) narrates it with live data
  await page.evaluate(() => { window.__m31b.openFicha(); document.getElementById('fi-h-cron').click(); });
  const cr = await wait(page, () => { const e = document.getElementById('fi-cron'); return e && /Cumpliste/.test(e.textContent) && /Récords/.test(e.textContent); }, 8000);
  ok(cr, `${W} Chronicle narrates today's step and shows the week and records`);
  if (SHOTS) { await page.evaluate(() => document.getElementById('fi-f-cron').scrollIntoView({ block: 'start' })); await page.waitForTimeout(3500); await page.screenshot({ path: path.join(SHOTS, 'chronicle-' + width + '.png') }); }
  await page.evaluate(() => window.__m31b.closeFicha());

  // 6) backup contract includes the event log
  ok(await page.evaluate(() => window.__m31b.RESP_COLS.includes('events') && window.__m31b.RESP_COLS.length >= 28), `${W} backup exports every collection, events included`);

  errors.forEach(e => ok(false, `${W} ${e}`));
  ok(!errors.length, `${W} no page or console errors`);
  await ctx.close();
}
await browser.close();
console.log(`\n${pass} checks passed${fail ? `, ${fail} failed` : ''}`);
process.exit(fail ? 1 : 0);
