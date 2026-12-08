// Sistema KASANOV · smoke test of the public version (local platform + synthetic data + simulated Claude).
// Opens index.html in headless Chromium and checks two things:
//   A. The public layer (since v76): the start screen with its language switch and three paths (demo, your data, API key),
//      the guided tour, switching language in the top bar, the API key settings against a SIMULATED Anthropic API
//      (no network, no cost), starting empty, and a full backup round trip (download from the app, load it in a fresh browser).
//   B. The app itself, in Spanish and in English, at 1280 px and 400 px: it boots, every main view renders, a full council
//      mission runs with the 5 agents, the event log records a Rumbo step, the Chronicle narrates it, the backup contract holds.
//
//   npm install            # installs Playwright (dev dependency)
//   npx playwright install chromium
//   npm test               # or: node tests/smoke.mjs [--shots docs/screenshots]
//
// Prints one line per check and a final "N checks passed". Exit code 1 if any check fails.
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTML = 'file://' + path.join(ROOT, 'index.html');
const SHOTS = (() => { const i = process.argv.indexOf('--shots'); return i > 0 ? path.resolve(process.argv[i + 1]) : ''; })();
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'kasanov-smoke-'));

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; console.log('  ok   ' + msg); } else { fail++; console.log('  FAIL ' + msg); } };
const wait = async (page, fn, ms = 8000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
const VIEWS = ['nexo', 'entreno', 'rumbo', 'proyectos', 'habilidades', 'repaso', 'finanzas', 'agenda', 'uso', 'diagnostico'];
const ENTERED = (lang) => ({ via: 'demo', datos: 'demo', lang, at: '2026-01-01T00:00:00.000Z', recorrido: 'visto' });
const FAKE_KEY = 'sk-ant-smoke-test-not-a-real-key';

const exe = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(exe ? { executablePath: exe } : {});

// A fresh browser profile (empty localStorage). `pre` seeds localStorage before the app loads (to skip the start screen).
async function open({ width = 1280, locale = 'en-US', pre = null, tag = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: 'reduce', locale, acceptDownloads: true });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(`${tag} page error: ${e.message}`));
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|fonts\.g|ERR_/.test(t)) errors.push(`${tag} console: ${t.slice(0, 200)}`); });
  page.on('dialog', d => d.accept().catch(() => {}));
  if (pre) await ctx.addInitScript((pre) => { if (!sessionStorage.getItem('pre')) { Object.keys(pre).forEach(k => localStorage.setItem(k, pre[k])); sessionStorage.setItem('pre', '1'); } }, pre);
  await page.goto(HTML); await page.waitForTimeout(2000);
  return { ctx, page, errors };
}
const afterReload = async (page, fn) => { await Promise.all([page.waitForEvent('load'), fn()]); await page.waitForTimeout(2200); };
const reportErrors = (errors, label) => { errors.forEach(e => ok(false, e)); ok(!errors.length, `${label} no page or console errors`); };

// A simulated Anthropic Messages API: answers each kind of prompt with the JSON the app expects. No network, no cost.
function fakeAnthropic(calls) {
  const shape = (p) => {
    if (/Responde solo con la palabra: listo/.test(p)) return 'listo';
    if (/CORRIGE TU DESPACHO/.test(p)) return { estado: 'Fixed state' };
    if (/Eres el agente del departamento/.test(p)) return { hallazgo: 'Finding from the fake API', evidencia: 'Smoke test', recomendacion: { accion: 'One action', duracion: '10 min', terminado: 'Logged' }, confianza: 'media', para: { agente: '', porque: '' }, pregunta: '', faltan: [], cambios: [], sobre_ti: [], patron: null, proposals: [], estado: 'State from the fake API' };
    if (/Integra los despachos/.test(p)) return { summary: 'Synthesis from the fake API.', next: 'Next', rumbo_consejo: 'Shared heading', acciones: [{ accion: 'Action', hora: '18:00', terminado: 'done', basado_en: ['carrera'] }], cambios: [], descartados: [], conflicto: '', terrenos: { saber: 'k', rumbo: 'h', ritual: 'r', finanzas: 'f', sistema: 's' }, tablero: { capacidad: { nivel: 'media', minutos: 60, porque: 'x' }, urgencia: '', direccion: '', huecos: [], mision_del_dia: '', mision_pasos: [] } };
    if (/Responde solo con JSON: \{"title"/.test(p)) return { title: 'Fake round', why: 'Fake plan.', plan: ['aprendizaje', 'carrera', 'habitos', 'finanzas', 'sistema'].map(dept => ({ dept, task: 'Check your realm.' })) };
    if (/"frase"/.test(p)) return { frase: 'Fake phrase.' };
    return { summary: 'Fake answer.', items: [], pasos: [], steps: [] };
  };
  return async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } });
    const body = JSON.parse(req.postData() || '{}'); const prompt = String((body.messages || [])[0]?.content || '');
    calls.push({ key: req.headers()['x-api-key'], browser: req.headers()['anthropic-dangerous-direct-browser-access'], model: body.model, system: body.system, prompt: prompt.slice(0, 60) });
    const out = shape(prompt);
    await route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
      body: JSON.stringify({ content: [{ type: 'text', text: typeof out === 'string' ? out : JSON.stringify(out) }], stop_reason: 'end_turn' }) });
  };
}

/* ======================= A. Public layer ======================= */
console.log('A. Public layer: start screen, tour, language, API key, your data');
let backupFile = '';
{
  // A1. First visit: start screen with the browser's language and three paths
  const { ctx, page, errors } = await open({ locale: 'en-US', tag: '[A1]' });
  const st = await page.evaluate(() => ({ vis: !!document.getElementById('pub-ent'), lang: window.KASANOV_PUBLICO.state().lang, cards: document.querySelectorAll('#pub-ent .pub-card').length,
    h: document.querySelector('#pub-ent .pub-card h2')?.textContent, entry: window.KASANOV_RUNTIME.getEntry() }));
  ok(st.vis && st.cards === 3 && !st.entry, `[A] first visit shows the start screen with 3 paths (${st.cards})`);
  ok(st.lang === 'en' && st.h === 'Try the demo', `[A] start screen follows the browser language: ${st.lang} · «${st.h}»`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'start-screen.png') });
  await page.click('#pub-ent [data-l="es"]');
  ok(await page.evaluate(() => document.querySelector('#pub-ent .pub-card h2').textContent === 'Probar la demo' && localStorage.getItem('kasanov:idioma') === 'es'), '[A] language switch on the start screen: «Probar la demo»');

  // A2. «Try the demo» in Spanish → reload → the guided tour starts by itself
  await afterReload(page, () => page.click('#pub-ent [data-e="demo"]'));
  const d = await page.evaluate(() => ({ ent: !!document.getElementById('pub-ent'), e: window.KASANOV_RUNTIME.getEntry(), tour: window.KASANOV_PUBLICO.state().tour,
    cfg: window.KSN.nucleo.S.config && window.KSN.nucleo.S.config.idioma, t: (window.KSN.nucleo.S.projects.find(p => p.id === 'demo-portafolio') || {}).title, idi: window.KSN.nucleo.idioma() }));
  ok(!d.ent && d.e && d.e.datos === 'demo' && d.e.lang === 'es', '[A] «Probar la demo» enters with demo data in Spanish');
  ok(d.t === 'Portafolio web con 3 proyectos' && d.cfg === 'es' && d.idi === 'es', `[A] Spanish demo data and interface: «${d.t}»`);
  ok(d.tour === 0, '[A] the guided tour starts on its own (step 1)');
  const TARGETS = [['nexo', '#p-nexo'], ['nexo', '#scene-wrap'], ['rumbo', '#p-rumbo'], ['', '#fi-f-cron'], ['diagnostico', '#dg-mapa'], ['nexo', '']];
  let seen = 0;
  for (let i = 0; i < TARGETS.length; i++) {
    if (i) { await page.click('#pub-tour [data-t="next"]'); }
    await page.waitForTimeout(i === 3 ? 900 : 600);
    const r = await page.evaluate(([sel]) => { const f = document.querySelector('.pub-foco'); return { step: window.KASANOV_PUBLICO.state().tour, ok: !sel || (!!f && (f.matches(sel) || !!f.closest(sel) || !!f.querySelector(sel) || f.id === sel.slice(1))) }; }, [TARGETS[i][1]]);
    if (r.step === i && r.ok) seen++;
    if (SHOTS && i === 1) await page.screenshot({ path: path.join(SHOTS, 'tour-council.png') });
  }
  ok(seen === TARGETS.length, `[A] tour walks its ${TARGETS.length} stops (Nexus, council, Heading, Chronicle, piece map, your turn) and highlights each: ${seen}`);
  await page.click('#pub-tour [data-t="next"]'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !document.getElementById('pub-tour') && window.KASANOV_RUNTIME.getEntry().recorrido === 'visto'), '[A] the tour closes and is remembered as seen');

  // A3. Language in the top bar: on the demo it reloads the demo in English
  await afterReload(page, () => page.click('#pub-bar [data-l="en"]'));
  const en = await page.evaluate(() => ({ t: (window.KSN.nucleo.S.projects.find(p => p.id === 'demo-portafolio') || {}).title, idi: window.KSN.nucleo.idioma(), tab: document.querySelector('nav.tabs button')?.innerText, bar: document.getElementById('pub-mode')?.textContent }));
  ok(en.t === 'Portfolio site with 3 projects' && en.idi === 'en', `[A] top bar EN reloads the demo in English: «${en.t}»`);
  ok(/NEXUS/i.test(en.tab || '') && en.bar === 'Simulated Claude', `[A] English interface: tab «${(en.tab || '').trim()}», bar «${en.bar}»`);

  // A4. API key against a simulated Anthropic API: test, save, a real-path mission, delete
  const calls = []; await page.route('https://api.anthropic.com/**', fakeAnthropic(calls));
  await page.click('#pub-bar [data-b="claude"]'); await page.waitForTimeout(200);
  await page.fill('#pub-key', FAKE_KEY); await page.click('#pub-dlg [data-k="test"]');
  ok(await wait(page, () => /Connection ready/.test(document.getElementById('pub-kmsg').textContent), 8000), '[A] «Test connection» works against the (simulated) API');
  ok(calls.length === 1 && calls[0].key === FAKE_KEY && calls[0].browser === 'true' && /haiku/.test(calls[0].model), `[A] the test is one small call, straight from the browser with the key (${calls[0]?.model})`);
  ok(await page.evaluate(() => window.KASANOV_RUNTIME.claudeMode() === 'demo'), '[A] testing does not save the key');
  await page.click('#pub-dlg [data-k="save"]');
  const sv = await page.evaluate((k) => ({ mode: window.KASANOV_RUNTIME.claudeMode(), chip: document.getElementById('pub-mode').textContent, inDb: (localStorage.getItem('kasanov:db:v1') || '').includes(k), inSet: (localStorage.getItem('kasanov:settings:v1') || '').includes(k), field: document.getElementById('pub-key').value }), FAKE_KEY);
  ok(sv.mode === 'api' && sv.chip === 'Claude with your key' && sv.field === '', '[A] «Save» switches to the real Claude path and clears the field');
  ok(sv.inSet && !sv.inDb, '[A] the key lives only in this browser\'s settings, never in the database (or the backup)');
  await page.click('#pub-dlg .pub-x');
  const n0 = calls.length;
  await page.evaluate(() => window.__p27.run('Plan my day: full round.', '', true, {}));
  await wait(page, () => !document.querySelector('#scene-wrap.mission'), 60000); await page.waitForTimeout(500);
  const mk = await page.evaluate(() => { const all = window.__p27.missions().slice(); const x = all.sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')))[0] || {}; return { who: (x.steps || []).filter(s => s.kind === 'report').map(s => s.who).sort().join(',') }; });
  const used = calls.slice(n0);
  ok(used.length >= 7 && mk.who === 'aprendizaje,carrera,finanzas,habitos,sistema', `[A] with a key, a council mission goes through the API: ${used.length} calls, 5 agents`);
  ok(used.every(c => c.key === FAKE_KEY && /^You answer in English/.test(c.system || '')), '[A] every call carries the key and asks for English (the app language)');
  await page.click('#pub-bar [data-b="claude"]'); await page.click('#pub-dlg [data-k="del"]');
  ok(await page.evaluate((k) => window.KASANOV_RUNTIME.claudeMode() === 'demo' && !(localStorage.getItem('kasanov:settings:v1') || '').includes(k) && document.getElementById('pub-mode').textContent === 'Simulated Claude', FAKE_KEY), '[A] «Delete key» goes back to the simulated Claude');
  await page.click('#pub-dlg .pub-x');
  await page.unroute('https://api.anthropic.com/**');

  // A5. Backup round trip, part 1: change something, then download the backup from the app (Settings → Backup)
  await page.evaluate(async () => { const N = window.KSN.nucleo, p = N.S.projects.find(x => x.id === 'demo-portafolio'), s = p.steps.find(x => !x.done); await window.__p16.rmStepOp(p.id, 'toggle', s.id); });
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__m31b.show('ajsis')); await page.waitForTimeout(300);
  await page.click('#resp-go'); await wait(page, () => !document.getElementById('resp-save').hidden, 8000);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#resp-save')]);
  backupFile = path.join(TMP, dl.suggestedFilename() || 'kasanov-backup.json'); await dl.saveAs(backupFile);
  const bk = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  ok(bk.app === 'Sistema KASANOV' && bk.formato === 1 && bk.documentos > 40 && !JSON.stringify(bk).includes(FAKE_KEY), `[A] the app downloads a full backup (${bk.documentos} documents) without the key`);
  reportErrors(errors, '[A1-A5]');
  await ctx.close();
}
{
  // A5, part 2: a fresh browser loads that backup from the start screen
  const { ctx, page, errors } = await open({ locale: 'es-MX', tag: '[A5]' });
  const bad = path.join(TMP, 'not-a-backup.json'); fs.writeFileSync(bad, JSON.stringify({ hello: 'world' }));
  let [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#pub-ent [data-e="load"]')]); await fc.setFiles(bad);
  ok(await wait(page, () => /no es un respaldo/.test(document.getElementById('pub-bk').textContent), 4000), '[A] a file that is not a backup is refused with a clear message');
  [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#pub-ent [data-e="load"]')]); await fc.setFiles(backupFile);
  ok(await wait(page, () => /Respaldo válido: \d+ documentos/.test(document.getElementById('pub-bk').textContent), 4000), '[A] the backup is checked and summarized before replacing anything');
  await afterReload(page, () => page.click('#pub-bk [data-a="go"]'));
  const r = await page.evaluate(() => { const p = window.KSN.nucleo.S.projects.find(x => x.id === 'demo-portafolio') || { steps: [] };
    return { e: window.KASANOV_RUNTIME.getEntry(), done: p.steps.filter(s => s.done).length, idi: window.KSN.nucleo.idioma(), chip: document.getElementById('pub-dmode').textContent }; });
  ok(r.e && r.e.datos === 'respaldo' && r.done === 4, `[A] loaded backup restores the data exactly (4 of 5 steps done: ${r.done})`);
  ok(r.idi === 'en' && r.chip === 'Your data', `[A] it keeps the backup's language (${r.idi}) and the bar says «${r.chip}»`);
  reportErrors(errors, '[A5]');
  await ctx.close();
}
{
  // A6. «Start empty»: the app boots with no data and no errors
  const { ctx, page, errors } = await open({ locale: 'es-MX', tag: '[A6]' });
  await afterReload(page, () => page.click('#pub-ent [data-e="empty"]'));
  const r = await page.evaluate(() => { const c = window.KSN.nucleo.S.config || {}; return { e: window.KASANOV_RUNTIME.getEntry(), n: window.KSN.nucleo.S.projects.length, ent: !!document.getElementById('pub-ent'),
    d: (c.departments || []).map(x => x.id).sort().join(','), h: (c.habits || []).length, g: c.goal, idi: c.idioma }; });
  ok(r.e && r.e.datos === 'vacio' && r.n === 0 && !r.ent && r.h === 0 && !r.g, '[A] «Empezar vacío» starts with no data (no missions, habits or goal)');
  ok(r.d === 'aprendizaje,carrera,finanzas,habitos,sistema' && r.idi === 'es', `[A] …but with the council installed: 5 departments, in the chosen language (${r.d})`);
  await page.reload(); await page.waitForTimeout(2000);
  ok(await page.evaluate(() => window.KSN.nucleo.S.projects.length === 0 && !document.getElementById('pub-ent')), '[A] after reloading, it stays empty (the demo is not seeded again)');
  for (const v of ['nexo', 'rumbo', 'finanzas', 'agenda']) { await page.evaluate(v => window.__m31b.show(v), v); await page.waitForTimeout(250); }
  reportErrors(errors, '[A6] empty app, 4 views:');
  await ctx.close();
}
{
  // A7. Mobile start screen
  const { ctx, page, errors } = await open({ width: 400, locale: 'en-US', tag: '[A7]' });
  ok(await noOverflow(page) && await page.evaluate(() => document.querySelectorAll('#pub-ent .pub-card').length === 3), '[A] [400px] start screen fits without horizontal overflow');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'mobile-start-screen.png') });
  reportErrors(errors, '[A7]');
  await ctx.close();
}

/* ======================= B. The app, in both languages ======================= */
const LANGS = { es: { title: 'Portafolio web con 3 proyectos', cron: [/Cumpliste/, /Récords/] }, en: { title: 'Portfolio site with 3 projects', cron: [/You completed/, /Records/] } };
for (const lang of ['es', 'en']) for (const width of [1280, 400]) {
  const W = `[B ${lang} ${width}px]`; console.log(`\n${W}`);
  const shots = SHOTS && lang === 'en';
  const { ctx, page, errors } = await open({ width, pre: { 'kasanov:idioma': lang, 'kasanov:publico:v1': JSON.stringify(ENTERED(lang)) }, tag: W });

  // 1) boot on the local platform with the demo data
  const rt = await page.evaluate(() => ({ st: !!(window.KASANOV_RUNTIME && window.KASANOV_RUNTIME.standalone), seeded: window.KASANOV_RUNTIME.seededDemo, mode: window.KASANOV_RUNTIME.claudeMode(), ver: window.KSN && window.KSN.nucleo && window.KSN.nucleo.APP_V, idi: window.KSN.nucleo.idioma(), ent: !!document.getElementById('pub-ent') }));
  ok(rt.st && rt.seeded && rt.mode === 'demo' && !rt.ent, `${W} boots on the local platform, seeded with demo data, Claude in demo mode`);
  ok(/^v\d+$/.test(String(rt.ver || '')) && rt.idi === lang, `${W} app version exposed by the core: ${rt.ver}, language ${rt.idi}`);
  ok(await wait(page, () => window.KSN.nucleo.S.projects.length >= 4), `${W} demo missions loaded from the local database`);
  const apis = await page.evaluate(() => window.__p8.apis().length);
  ok(apis >= 19, `${W} read-only data APIs the agents can query: ${apis}`);

  // 2) every main view renders without errors
  for (const v of VIEWS) {
    await page.evaluate(v => window.__m31b.show(v), v); await page.waitForTimeout(350);
    const r = await page.evaluate(v => { const p = document.getElementById('p-' + v); return { vis: !!p && !p.hidden && p.offsetParent !== null, len: p ? p.innerText.trim().length : 0 }; }, v);
    ok(r.vis && r.len > 20, `${W} view «${v}» renders (${r.len} chars)`);
    if (shots && v === 'diagnostico') { await page.evaluate(() => { const e = document.getElementById('dg-mapa'); if (e) e.scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(300); }
    if (shots && width === 1280 && ['nexo', 'rumbo', 'diagnostico'].includes(v)) await page.screenshot({ path: path.join(SHOTS, { nexo: 'command-center', rumbo: 'rumbo', diagnostico: 'piece-map' }[v] + '.png') });
    if (shots && width === 400 && v === 'rumbo') await page.screenshot({ path: path.join(SHOTS, 'mobile-rumbo.png') });
  }
  await page.evaluate(() => window.__m31b.show('rumbo')); await page.waitForTimeout(300);
  ok((await page.evaluate(() => document.getElementById('p-rumbo').innerText)).includes(LANGS[lang].title), `${W} Rumbo shows the main mission: «${LANGS[lang].title}»`);
  ok(await noOverflow(page), `${W} no horizontal overflow in Rumbo`);

  // 3) a full council mission with the simulated Claude: planner, 5 dispatches, synthesis
  if (width === 1280) {
    await page.evaluate(() => window.__m31b.show('nexo'));
    await page.evaluate(() => window.__p27.run('Planear mi día: ronda completa para revisar el estado de todas mis áreas.', '', true, {}));
    const done = await wait(page, () => !document.querySelector('#scene-wrap.mission'), 60000); await page.waitForTimeout(500);
    const m = await page.evaluate(() => { const all = window.__p27.missions().slice(); const lv = window.__p27.live(); if (lv) all.push(lv);
      const x = all.sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')))[0] || {};
      return { status: x.status, who: (x.steps || []).filter(s => s.kind === 'report').map(s => s.who).sort().join(','), terr: (x.terr || []).length, sum: x.summary || '' }; });
    ok(done && m.who === 'aprendizaje,carrera,finanzas,habitos,sistema', `${W} council mission convenes the 5 agents: ${m.who} (${m.status})`);
    ok(m.terr >= 5, `${W} synthesis reports one line per domain (${m.terr})`);
    ok(lang === 'en' ? /Simulated answer/.test(m.sum) : /Respuesta simulada/.test(m.sum), `${W} the simulated Claude answers in the app language`);
    if (shots) { await page.waitForTimeout(3500); await page.evaluate(() => { const e = document.getElementById('scene-wrap'); if (e) e.scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, 'council.png') }); }
  }

  // 4) event log: completing a Rumbo step derives a flat fact row (no text) in events/<today>
  const step = await page.evaluate(async () => { const N = window.KSN.nucleo, p = N.S.projects.find(x => x.id === 'demo-portafolio'), s = p.steps.find(x => !x.done);
    await window.__p16.rmStepOp(p.id, 'toggle', s.id); await N.eventosGuardar(); const e = await N.eventos(N.today());
    return { sid: p.id + '/' + s.id, rows: (e && e.h || []).filter(r => r.k === 'rumbo:paso' && r.a === 'done').map(r => r.id), text: JSON.stringify(e).includes(s.t) }; });
  ok(step.rows.includes(step.sid), `${W} event log records the completed step as a flat row: ${step.sid}`);
  ok(!step.text, `${W} event rows carry ids and codes only, never the step text`);

  // 5) the Chronicle (profile) narrates it with live data
  await page.evaluate(() => { window.__m31b.openFicha(); document.getElementById('fi-h-cron').click(); });
  const cr = await wait(page, ([a, b]) => { const e = document.getElementById('fi-cron'); return e && new RegExp(a).test(e.textContent) && new RegExp(b).test(e.textContent); }, 8000, LANGS[lang].cron.map(r => r.source));
  ok(cr, `${W} Chronicle narrates today's step and shows the week and records`);
  if (shots) { await page.evaluate(() => document.getElementById('fi-f-cron').scrollIntoView({ block: 'start' })); await page.waitForTimeout(3500); await page.screenshot({ path: path.join(SHOTS, (width === 400 ? 'mobile-' : '') + 'chronicle.png') }); }
  await page.evaluate(() => window.__m31b.closeFicha());

  // 6) backup contract includes the event log
  ok(await page.evaluate(() => window.__m31b.RESP_COLS.includes('events') && window.__m31b.RESP_COLS.length >= 28), `${W} backup exports every collection, events included`);

  reportErrors(errors, W);
  await ctx.close();
}
await browser.close();
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${pass} checks passed${fail ? `, ${fail} failed` : ''}`);
process.exit(fail ? 1 : 0);
