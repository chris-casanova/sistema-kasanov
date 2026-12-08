/*
 * Sistema KASANOV · plataforma local (runtime.js)
 *
 * La app nació como un artifact de claude.ai, que le da a la página sus capacidades con window.claude.use(nombre):
 * una base de datos, llamadas a Claude, descargas y conectores. Desde la v63 SOLO js/adaptadores.js llama a
 * window.claude.use; este archivo es la plataforma que ese enchufe encuentra cuando la página corre fuera de Claude:
 *
 *   - db:        base de datos local (localStorage) con la misma API tipo Firestore que usa la app
 *   - sample:    Claude real con tu propia API key de Anthropic, o un Claude SIMULADO (modo demo) si no hay key
 *   - downloads: guardar archivos (respaldo, .ics) con una descarga normal del navegador
 *   - user:      un único dueño local
 *   - mcp:       no existe fuera de claude.ai (la app lo detecta y oculta lo que lo necesita)
 *
 * Si la página ya corre dentro de claude.ai (window.claude existe), este archivo no hace nada.
 *
 * Desde la v76 (GH2a) la versión pública tiene una pantalla de entrada (js/publico.js) con tres caminos:
 *   - «Probar la demo»: datos inventados de js/demo.js, en español o en inglés, y Claude simulado
 *   - «Usar con tus datos»: empezar vacío o cargar un respaldo (.json) bajado de la app; Claude simulado
 *   - «Entrar con API key»: tu key de Anthropic, que se guarda SOLO en este navegador (localStorage)
 * Todo vive en este navegador: la base (kasanov:db:v1), la key (kasanov:settings:v1), el idioma (kasanov:idioma)
 * y el camino elegido (kasanov:publico:v1). Nada de esto viaja a ningún servidor; solo tus llamadas a Claude, con tu key.
 *
 * Desde la consola también sirve: KASANOV_RUNTIME.setSettings({ apiKey: "sk-ant-..." }) · KASANOV_RUNTIME.reset()
 */
(function () {
  "use strict";
  if (window.claude && typeof window.claude.use === "function") return; // dentro de claude.ai manda la plataforma real

  const DB_KEY = "kasanov:db:v1";
  const SET_KEY = "kasanov:settings:v1";
  const ENT_KEY = "kasanov:publico:v1";   // el camino elegido en la entrada: {via, datos, lang, at, recorrido}
  const LANG_KEY = "kasanov:idioma";      // el mismo que usa el núcleo (N.ponerIdioma)
  const API_URL = "https://api.anthropic.com/v1/messages";
  // Modelos por defecto. Si alguno deja de existir, cámbialo con setSettings({models:{...}}):
  // https://docs.claude.com/en/docs/about-claude/models/overview
  const DEFAULT_MODELS = { quick: "claude-haiku-5-5", default: "claude-sonnet-5-5", complex: "claude-opus-5-5" };
  const MAX_TOKENS = { quick: 1500, default: 3000, complex: 4000 };

  const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));

  /* ---------------- almacenamiento ---------------- */
  let storageOK = true;
  function readStore() {
    try { const raw = localStorage.getItem(DB_KEY); return raw ? JSON.parse(raw) : {}; }
    catch (e) { storageOK = false; return {}; }
  }
  let mem = readStore();
  function writeStore() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(mem)); }
    catch (e) { storageOK = false; console.warn("[Sistema KASANOV] No se pudo guardar en localStorage.", e); }
  }

  /* ---------------- idioma y entrada ---------------- */
  function lang() { try { return localStorage.getItem(LANG_KEY) === "en" ? "en" : "es"; } catch (e) { return "es"; } }
  function guessLang() {
    try { const l = localStorage.getItem(LANG_KEY); if (l === "en" || l === "es") return l; } catch (e) { /* sin almacenamiento */ }
    return /^es\b/i.test(navigator.language || "") ? "es" : "en";
  }
  function setLang(l) { try { localStorage.setItem(LANG_KEY, l === "en" ? "en" : "es"); } catch (e) { /* sin almacenamiento */ } }
  function getEntry() { try { return JSON.parse(localStorage.getItem(ENT_KEY) || "null"); } catch (e) { return null; } }
  function setEntry(o) { try { if (o) localStorage.setItem(ENT_KEY, JSON.stringify(o)); else localStorage.removeItem(ENT_KEY); } catch (e) { storageOK = false; } }

  function getSettings() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(SET_KEY) || "{}"); } catch (e) { s = {}; }
    return { apiKey: s.apiKey || "", models: Object.assign({}, DEFAULT_MODELS, s.models || {}) };
  }
  function setSettings(patch) {
    const cur = getSettings();
    const next = {
      apiKey: patch.apiKey !== undefined ? String(patch.apiKey).trim() : cur.apiKey,
      models: Object.assign({}, cur.models, patch.models || {}),
    };
    try { localStorage.setItem(SET_KEY, JSON.stringify(next)); }
    catch (e) { throw new Error("Este navegador bloquea el almacenamiento local; no se pudo guardar."); }
    return { apiKey: next.apiKey ? "(guardada)" : "", models: next.models };
  }

  /* ---------------- base de datos (API tipo Firestore) ---------------- */
  const docListeners = new Map(); // ruta -> Set(callback)
  const queryListeners = new Set(); // {coll, emit}
  const parentOf = (p) => p.split("/").slice(0, -1).join("/");
  const lastSeg = (p) => { const s = p.split("/"); return s[s.length - 1]; };
  const meta = { fromCache: false, hasPendingWrites: false };

  function snap(path) {
    const d = mem[path];
    return { id: lastSeg(path), exists: d !== undefined, data: () => clone(d), metadata: meta };
  }
  function checkPath(p, even) {
    const segs = typeof p === "string" ? p.split("/") : [];
    if (!segs.length || segs.some((x) => !x) || (segs.length % 2 === 0) !== even) {
      throw new TypeError("Ruta inválida para " + (even ? "documento" : "colección") + ": " + p);
    }
  }

  const pending = new Set();
  let flushTimer = null;
  function changed(path) { pending.add(path); if (!flushTimer) flushTimer = setTimeout(flush, 0); }
  function flush() {
    flushTimer = null;
    const paths = [...pending]; pending.clear();
    const colls = new Set(paths.map(parentOf));
    paths.forEach((p) => { const ls = docListeners.get(p); if (ls) ls.forEach((cb) => { try { cb(snap(p)); } catch (e) { console.error(e); } }); });
    queryListeners.forEach((q) => { if (colls.has(q.coll)) q.emit(); });
  }

  function compare(a, op, b) {
    switch (op) {
      case "==": return a === b;
      case "!=": return a !== b;
      case "<": return a < b;
      case "<=": return a <= b;
      case ">": return a > b;
      case ">=": return a >= b;
      case "in": return Array.isArray(b) && b.includes(a);
      case "not-in": return Array.isArray(b) && !b.includes(a);
      case "array-contains": return Array.isArray(a) && a.includes(b);
      default: return false;
    }
  }

  function makeQuery(coll, filters, order, lim) {
    function run() {
      let rows = Object.keys(mem).filter((p) => parentOf(p) === coll).map((p) => ({ p, d: mem[p] }));
      filters.forEach(([f, op, v]) => { rows = rows.filter((r) => compare(r.d[f], op, v)); });
      if (order) {
        const [f, dir] = order;
        rows.sort((x, y) => {
          const a = x.d[f], b = y.d[f];
          if (a === undefined && b === undefined) return 0;
          if (a === undefined) return 1;
          if (b === undefined) return -1;
          return (a < b ? -1 : a > b ? 1 : 0) * (dir === "desc" ? -1 : 1);
        });
      } else rows.sort((x, y) => (x.p < y.p ? -1 : 1));
      if (lim) rows = rows.slice(0, lim);
      const docs = rows.map((r) => snap(r.p));
      return { docs, size: docs.length, empty: !docs.length, metadata: meta,
        docChanges: () => docs.map((doc, i) => ({ type: "added", doc, oldIndex: -1, newIndex: i })) };
    }
    return {
      where: (f, op, v) => makeQuery(coll, filters.concat([[f, op, v]]), order, lim),
      orderBy: (f, dir) => makeQuery(coll, filters, [f, dir || "asc"], lim),
      limit: (n) => makeQuery(coll, filters, order, n),
      get: () => Promise.resolve(run()),
      onSnapshot(next) {
        const entry = { coll, emit: () => { try { next(run()); } catch (e) { console.error(e); } } };
        queryListeners.add(entry); setTimeout(entry.emit, 0);
        return () => queryListeners.delete(entry);
      },
    };
  }

  function deepMerge(a, b) {
    const o = Object.assign({}, a);
    Object.keys(b).forEach((k) => {
      const v = b[k];
      if (v && typeof v === "object" && v.__delete__ === true) { delete o[k]; return; }
      if (v && typeof v === "object" && !Array.isArray(v) && o[k] && typeof o[k] === "object" && !Array.isArray(o[k])) o[k] = deepMerge(o[k], v);
      else o[k] = v;
    });
    return o;
  }
  const newId = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function docRef(path) {
    checkPath(path, true);
    return {
      id: lastSeg(path), path,
      get: () => Promise.resolve(snap(path)),
      set(data) {
        if (!data || typeof data !== "object" || Array.isArray(data)) return Promise.reject({ code: "invalid_argument", message: "El documento debe ser un objeto." });
        mem[path] = clone(data); writeStore(); changed(path); return Promise.resolve();
      },
      update(data) {
        if (mem[path] === undefined) return Promise.reject({ code: "invalid_argument", message: "El documento no existe." });
        mem[path] = deepMerge(mem[path], clone(data)); writeStore(); changed(path); return Promise.resolve();
      },
      delete() { delete mem[path]; writeStore(); changed(path); return Promise.resolve(); },
      onSnapshot(next) {
        if (!docListeners.has(path)) docListeners.set(path, new Set());
        docListeners.get(path).add(next);
        setTimeout(() => { try { next(snap(path)); } catch (e) { console.error(e); } }, 0);
        return () => { const s = docListeners.get(path); if (s) s.delete(next); };
      },
      collection: (sub) => colRef(path + "/" + sub),
    };
  }
  function colRef(path) {
    checkPath(path, false);
    return Object.assign({}, makeQuery(path, [], null, 0), {
      path,
      doc: (id) => docRef(path + "/" + (id || newId())),
      add: (data) => { const r = docRef(path + "/" + newId()); return r.set(data).then(() => r); },
    });
  }
  const db = { doc: docRef, collection: colRef };

  // Si abres el sistema en dos pestañas, ambas se mantienen al día.
  window.addEventListener("storage", (e) => {
    if (e.key !== DB_KEY) return;
    const old = mem; mem = readStore();
    new Set(Object.keys(old).concat(Object.keys(mem))).forEach((k) => {
      if (JSON.stringify(old[k]) !== JSON.stringify(mem[k])) changed(k);
    });
  });

  /* ---------------- siembra: datos de demostración (inventados) ----------------
     Solo si la base está vacía y no elegiste «Empezar vacío». La primera visita (sin camino elegido) siembra la demo en el
     idioma de tu navegador para que detrás de la pantalla de entrada se vea la app viva. */
  function demoData(l) { return typeof window.KASANOV_DEMO === "function" ? window.KASANOV_DEMO(new Date(), l) : null; }
  // «Empezar vacío» no deja la base en blanco del todo: sin config/main la app no tiene departamentos y en el mapa solo
  // queda Odín. El arranque vacío trae el consejo instalado (los 5 departamentos con su misión, en tu idioma) y la
  // configuración base de la demo, pero sin hábitos, metas ni ningún otro dato.
  function starterConfig(l) {
    const d = demoData(l), c = d && d["config/main"];
    if (!c) return null;
    const t = new Date(), loc = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    return Object.assign({}, c, { owner: "", context: "", goal: "", habits: [], bonus: [], start: loc, updated: t.toISOString() });
  }
  function seed() {
    const ent = getEntry();
    if (ent && ent.datos === "vacio") {
      if (mem["config/main"]) return false;
      const c = starterConfig(ent.lang || lang());
      if (c) { mem["config/main"] = c; writeStore(); }
      return false;
    }
    if (Object.keys(mem).length) return false;
    const l = ent ? ent.lang || lang() : guessLang();
    if (!ent) setLang(l);
    const demo = demoData(l);
    if (!demo) return false;
    Object.keys(demo).forEach((k) => { mem[k] = demo[k]; });
    writeStore();
    return true;
  }
  const seeded = seed();

  /* ---------------- cargar un respaldo ----------------
     Acepta el archivo que baja la app (Configuración → Respaldo: {app:"Sistema KASANOV", formato:1, colecciones:{col:{id:datos}}})
     y el de esta plataforma (exportJSON). Reemplaza TODA la base de este navegador; la app no cambia. */
  function parseBackup(txt) {
    let o;
    try { o = JSON.parse(txt); } catch (e) { throw new Error("bad_json"); }
    const out = {};
    if (o && o.app === "Sistema KASANOV" && o.colecciones && typeof o.colecciones === "object") {
      Object.keys(o.colecciones).forEach((col) => {
        const docs = o.colecciones[col] || {};
        Object.keys(docs).forEach((id) => { out[col + "/" + id] = docs[id]; });
      });
    } else if (o && o.app === "sistema-kasanov" && o.data && typeof o.data === "object") {
      Object.assign(out, o.data);
    } else throw new Error("not_backup");
    const keys = Object.keys(out);
    if (!keys.length) throw new Error("empty");
    if (keys.some((k) => { const s = k.split("/"); return s.length % 2 !== 0 || s.some((x) => !x); }) ||
        keys.some((k) => !out[k] || typeof out[k] !== "object" || Array.isArray(out[k]))) throw new Error("not_backup");
    return { data: out, docs: keys.length, cols: new Set(keys.map((k) => k.split("/")[0])).size,
      version: o.version || "", fecha: o.fecha || o.exported || "", incompletas: (o.incompletas || []).length };
  }

  /* ---------------- Claude real (API de Anthropic, con tu key) ---------------- */
  const fail = (code, message, extra) => Object.assign({ code, message }, extra || {});

  async function callClaude(input, opts) {
    opts = opts || {};
    const st = getSettings();
    const key = (opts.apiKey || st.apiKey || "").trim();
    if (!key) throw fail("no_key", "Falta la API key de Anthropic.");
    const tier = ["quick", "default", "complex"].includes(opts.modelTier) ? opts.modelTier : "default";
    const messages = typeof input === "string"
      ? [{ role: "user", content: input }]
      : Array.isArray(input) ? input.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content) })) : null;
    if (!messages || !messages.length || !messages[0].content) throw fail("invalid_request", "La entrada está vacía.");
    const system = lang() === "en"
      ? "You answer in English." + (opts.json ? " A program reads your answer: reply only with one valid JSON value, with no text before or after it and no code fences." : "")
      : "Respondes en español." + (opts.json ? " Tu respuesta la lee un programa: responde únicamente con un valor JSON válido, sin texto antes ni después y sin bloques de código." : "");
    let res;
    try {
      res = await fetch(API_URL, {
        method: "POST",
        signal: opts.signal,
        headers: {
          "content-type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({ model: opts.model || st.models[tier], max_tokens: MAX_TOKENS[tier], system, messages }),
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw fail("cancelled", "Cancelado.");
      throw fail("network", "Sin conexión con la API de Anthropic.");
    }
    let body = null;
    try { body = await res.json(); } catch (e) { body = null; }
    if (!res.ok) {
      const msg = (body && body.error && body.error.message) || "HTTP " + res.status;
      const type = body && body.error && body.error.type;
      if (res.status === 401 || res.status === 403 || type === "authentication_error" || type === "permission_error") throw fail("bad_key", msg);
      if (res.status === 429) throw fail("rate_limited", msg);
      if (res.status === 529 || type === "overloaded_error") throw fail("overloaded", msg);
      if (/credit|billing|balance/i.test(msg)) throw fail("billing", msg);
      if (res.status === 404 || /model/i.test(msg)) throw fail("bad_model", msg);
      if (res.status === 413) throw fail("prompt_too_large", msg);
      if (res.status >= 500) throw fail("upstream_error", msg);
      throw fail("invalid_request", msg);
    }
    const text = ((body && body.content) || []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    if (!text) throw fail("empty_completion", "Claude respondió vacío.");
    return { text, truncated: body.stop_reason === "max_tokens", modelTierApplied: tier };
  }

  function parseJSON(t) {
    const tries = [t];
    const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) tries.push(fence[1]);
    const a = t.search(/[\[{]/), b = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
    if (a >= 0 && b > a) tries.push(t.slice(a, b + 1));
    for (const s of tries) { try { return { ok: true, value: JSON.parse(s) }; } catch (e) { /* siguiente intento */ } }
    return { ok: false };
  }

  const realSample = {
    json: async function (input, opts) {
      const r = await callClaude(input, Object.assign({}, opts, { json: true }));
      const p = parseJSON(r.text);
      if (!p.ok || r.truncated) throw fail("invalid_json", "La respuesta no fue JSON válido.", { text: r.text });
      return p.value;
    },
    limits: async () => ({ maxPromptBytes: 262144 }),
  };

  /* ---------------- Claude SIMULADO (modo demo, sin key y sin red) ----------------
     Reconoce el tipo de llamada por su prompt y devuelve un JSON con la forma que la app espera, marcado como demo.
     Sirve para recorrer la orquestación completa (planner → 5 despachos → revisión → síntesis) sin gastar nada. */
  const DEPTS = { aprendizaje: "Atenea", carrera: "Jano", habitos: "Heracles", finanzas: "Moneta", sistema: "Hefesto" };
  const D = "[demo] ";
  const hoy = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  function deptOf(p) {
    const ag = (/Eres el agente del departamento ([^,.\n]+)/.exec(p) || [])[1] || "";
    return /Aprendizaje/.test(ag) ? "aprendizaje" : /Rumbo/.test(ag) ? "carrera" : /Hábitos/.test(ag) ? "habitos" : /Finanzas/.test(ag) ? "finanzas" : /Auditor/.test(ag) ? "sistema" : "";
  }
  const FINDINGS_ES = {
    aprendizaje: ["Llevas 3 días seguidos con minutos de estudio en la bitácora.", "Repasa hoy las tarjetas que vencen y anota un «Aprendí» corto.", "Saber: buen ritmo de estudio esta semana."],
    carrera: ["Tu misión principal tiene 3 de 5 pasos cumplidos.", "Cumple el siguiente paso de tu misión principal (45 min).", "Rumbo: la misión principal avanza; no abras otra todavía."],
    habitos: ["Cumpliste tus hábitos prioritarios 4 de los últimos 7 días.", "Entrena 30 min antes de las 19:00 y marca el hábito.", "Ritual: constancia media; cuida el sueño."],
    finanzas: ["Una cuenta de ejemplo tiene saldo al 0% de rendimiento.", "Revisa 15 min si conviene mover parte a una cuenta que rinda.", "Finanzas: el colchón está completo; hay dinero sin rendir."],
    sistema: ["La bitácora y Rumbo se usan a diario; Finanzas casi no.", "Abre Diagnóstico y revisa el Registro de eventos de hoy.", "Sistema: sin errores nuevos en el registro."],
  };
  const FINDINGS_EN = {
    aprendizaje: ["You logged study minutes 3 days in a row.", "Review today's due cards and write a short «Learned» note.", "Knowledge: good study pace this week."],
    carrera: ["Your main mission has 3 of 5 steps done.", "Complete the next step of your main mission (45 min).", "Heading: the main mission is moving; don't open another one yet."],
    habitos: ["You met your priority habits 4 of the last 7 days.", "Train 30 min before 7 pm and check the habit.", "Ritual: medium consistency; protect your sleep."],
    finanzas: ["One example account holds money at 0% interest.", "Spend 15 min checking whether to move part of it to an account that pays.", "Finance: the runway is full; some money is idle."],
    sistema: ["The journal and Heading are used daily; Finance barely.", "Open Diagnostics and check today's Event log.", "System: no new errors in the log."],
  };
  // Los textos simulados salen en el idioma de la app; los prompts de la app siguen en español (el reconocimiento no cambia).
  const SIM = {
    es: { F: FINDINGS_ES, ev: "Datos de demostración al ", done: "Queda anotado en la app", fixed: "Estado corregido al ",
      sum: "Respuesta simulada: el consejo completo revisó tus 5 terrenos con datos de demostración. Con tu propia API key responde Claude de verdad.",
      next: "Cumple el siguiente paso de tu misión principal", rc: "Sostener la misión principal y la constancia antes de abrir frentes nuevos.",
      act: "Cumplir el siguiente paso de la misión principal", actDone: "Paso marcado en Rumbo", mdd: "Cumplir un paso de la misión principal",
      title: "Ronda de demostración", why: "Plan simulado.", task: "Revisa tu terreno con los datos de hoy.", frase: "Hoy cuenta lo que terminas, no lo que empiezas.",
      reply: "Esto es una respuesta simulada. Para chatear de verdad con los agentes, pon tu API key de Anthropic (barra de arriba → Claude).",
      tema: "Tema de demostración", score: "Evaluación simulada.", reg: "Registro simulado: en modo demo no se interpreta tu texto.", otro: "Respuesta simulada." },
    en: { F: FINDINGS_EN, ev: "Demo data as of ", done: "Logged in the app", fixed: "State fixed as of ",
      sum: "Simulated answer: the full council reviewed your 5 realms with demo data. With your own API key, the real Claude answers.",
      next: "Complete the next step of your main mission", rc: "Keep the main mission and consistency going before opening new fronts.",
      act: "Complete the next step of the main mission", actDone: "Step checked in Heading", mdd: "Complete one step of the main mission",
      title: "Demo round", why: "Simulated plan.", task: "Review your realm with today's data.", frase: "Today counts what you finish, not what you start.",
      reply: "This is a simulated answer. To really chat with the agents, add your Anthropic API key (top bar → Claude).",
      tema: "Demo topic", score: "Simulated review.", reg: "Simulated entry: demo mode does not read your text.", otro: "Simulated answer." },
  };
  async function simJson(p) {
    await new Promise((r) => setTimeout(r, 350));
    p = String(p || "");
    const t = hoy(), L = SIM[lang()], F = L.F;
    if (/CORRIGE TU DESPACHO/.test(p)) return { estado: D + L.fixed + t };
    if (/Eres el agente del departamento/.test(p)) {
      const id = deptOf(p), f = F[id] || F.sistema;
      return { hallazgo: D + f[0], evidencia: L.ev + t, recomendacion: { accion: f[1], duracion: "30 min", terminado: L.done },
        confianza: "media", para: { agente: "", porque: "" }, pregunta: "", faltan: [], cambios: [], sobre_ti: [], patron: null, proposals: [], estado: D + f[2] };
    }
    if (/Integra los despachos/.test(p)) {
      return { summary: D + L.sum, next: L.next, rumbo_consejo: D + L.rc,
        terrenos: { saber: F.aprendizaje[2], rumbo: F.carrera[2], ritual: F.habitos[2], finanzas: F.finanzas[2], sistema: F.sistema[2] },
        acciones: [{ accion: L.act, hora: "18:00", terminado: L.actDone, basado_en: ["carrera"] }],
        cambios: [], descartados: [], conflicto: "",
        tablero: { capacidad: { nivel: "media", minutos: 60, porque: "demo" }, urgencia: "", direccion: "", huecos: [], mision_del_dia: L.mdd, mision_pasos: [] } };
    }
    if (/Responde solo con JSON: \{"title"/.test(p)) return { title: L.title, why: D + L.why, plan: Object.keys(DEPTS).map((dept) => ({ dept, task: L.task })) };
    if (/"frase"/.test(p)) return { frase: L.frase };
    if (/"reply"/.test(p)) return { reply: D + L.reply, sobre_ti: [], cambios: [], recomendacion: null, patron: null };
    if (/"nombre"/.test(p) && /"parecido"/.test(p)) return { nombre: L.tema, parecido: "" };
    if (/"score"/.test(p)) return { score: 2, comment: D + L.score };
    if (/"day":\{/.test(p) || /REGISTRO RÁPIDO/.test(p)) return { summary: D + L.reg, day: { hice: "", aprendi: "", trabe: "", decidi: "", studyMin: 0, habits: [], bonus: [] }, projects: [], skills: [], cards: [] };
    return { summary: D + L.otro, items: [], pasos: [], steps: [] };
  }
  const demoSample = { json: (input) => simJson(typeof input === "string" ? input : JSON.stringify(input)), limits: async () => ({ maxPromptBytes: 262144 }) };
  // La app pide «sample» una vez al arrancar; este despachador decide en CADA llamada, así guardar o borrar la key
  // en la barra cambia de Claude simulado a real (y al revés) sin recargar la página.
  const pick = () => (getSettings().apiKey ? realSample : demoSample);
  const sample = { json: (input, opts) => pick().json(input, opts), limits: () => pick().limits() };

  /* ---------------- descargas ---------------- */
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data], { type: /\.json$/i.test(filename) ? "application/json" : "application/octet-stream" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename || "kasanov.txt";
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },
  };
  const user = { id: async () => "local", can: async () => true, canEdit: async () => true, isOwner: async () => true };

  /* ---------------- interfaz pública: la misma que da claude.ai ---------------- */
  window.claude = {
    use: async (name) => {
      if (name === "db") return db;
      if (name === "sample") return sample;
      if (name === "downloads") return downloads;
      if (name === "user") return user;
      return null; // mcp, permissions y demás capacidades de claude.ai no existen aquí
    },
  };

  window.KASANOV_RUNTIME = {
    standalone: true,
    seededDemo: seeded,
    claudeMode: () => (getSettings().apiKey ? "api" : "demo"),
    DEFAULT_MODELS,
    storageOK: () => storageOK,
    getSettings: () => { const s = getSettings(); return { apiKey: s.apiKey ? "(guardada)" : "", models: s.models }; },
    setSettings,
    // Prueba la conexión con una llamada mínima (modelo rápido, ~10 tokens). No guarda la key.
    test: (apiKey, model) => callClaude("Responde solo con la palabra: listo", { modelTier: "quick", apiKey, model }).then((r) => r.text),
    exportJSON: () => JSON.stringify({ app: "sistema-kasanov", version: 1, exported: new Date().toISOString(), data: mem }, null, 2),
    lang, guessLang, setLang, getEntry, setEntry,
    // Caminos de la entrada. Todos reemplazan la base de ESTE navegador y recargan la página.
    startDemo(l, extra) {
      setLang(l); setEntry(Object.assign({ via: "demo", datos: "demo", lang: l, at: new Date().toISOString() }, extra || {}));
      mem = demoData(l) || {}; writeStore(); location.reload();
    },
    startEmpty(l, extra) {
      setLang(l); setEntry(Object.assign({ via: "datos", datos: "vacio", lang: l, at: new Date().toISOString() }, extra || {}));
      mem = {}; writeStore(); location.reload();
    },
    checkBackup: (txt) => { const r = parseBackup(txt); return { docs: r.docs, cols: r.cols, version: r.version, fecha: r.fecha, incompletas: r.incompletas }; },
    importBackup(txt, l, extra) {
      const r = parseBackup(txt);
      const cl = r.data["config/main"] && r.data["config/main"].idioma;
      const L = cl === "en" || cl === "es" ? cl : l || lang();
      setLang(L); setEntry(Object.assign({ via: "datos", datos: "respaldo", lang: L, at: new Date().toISOString() }, extra || {}));
      mem = r.data; writeStore(); location.reload();
    },
    importJSON(txt) { const r = parseBackup(txt); mem = r.data; writeStore(); },
    reset: () => { const e = getEntry(); mem = {}; writeStore(); if (e && e.datos === "vacio") setEntry(Object.assign({}, e, { datos: "demo" })); seed(); location.reload(); },
    // Volver a la pantalla de entrada (la base se queda como está hasta que elijas otro camino).
    entrance: () => { setEntry(null); location.reload(); },
  };
})();
