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
 * La primera vez que se abre, la base se siembra con los datos de demostración de js/demo.js (inventados).
 *
 * Usar tu propia key (opcional, se guarda solo en este navegador): en la consola del navegador,
 *   KASANOV_RUNTIME.setSettings({ apiKey: "sk-ant-..." })   y recarga la página.
 * Volver a empezar con la demo:   KASANOV_RUNTIME.reset()
 */
(function () {
  "use strict";
  if (window.claude && typeof window.claude.use === "function") return; // dentro de claude.ai manda la plataforma real

  const DB_KEY = "kasanov:db:v1";
  const SET_KEY = "kasanov:settings:v1";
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

  /* ---------------- siembra: datos de demostración (inventados) ---------------- */
  function seed() {
    if (mem["config/main"]) return false;
    const demo = typeof window.KASANOV_DEMO === "function" ? window.KASANOV_DEMO(new Date()) : null;
    if (demo) Object.keys(demo).forEach((k) => { mem[k] = demo[k]; });
    else mem["config/main"] = { start: new Date().toISOString().slice(0, 10), owner: "", context: "", goal: "", habits: [], bonus: [], updated: new Date().toISOString() };
    writeStore();
    return !!demo;
  }
  const seeded = seed();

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
    const system = "Respondes en español." + (opts.json
      ? " Tu respuesta la lee un programa: responde únicamente con un valor JSON válido, sin texto antes ni después y sin bloques de código."
      : "");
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
  const FINDINGS = {
    aprendizaje: ["Llevas 3 días seguidos con minutos de estudio en la bitácora.", "Repasa hoy las tarjetas que vencen y anota un «Aprendí» corto.", "Saber: buen ritmo de estudio esta semana."],
    carrera: ["Tu misión principal tiene 2 de 5 pasos cumplidos.", "Cumple el siguiente paso de tu misión principal (45 min).", "Rumbo: la misión principal avanza; no abras otra todavía."],
    habitos: ["Cumpliste tus hábitos prioritarios 4 de los últimos 7 días.", "Entrena 30 min antes de las 19:00 y marca el hábito.", "Ritual: constancia media; cuida el sueño."],
    finanzas: ["Una cuenta de ejemplo tiene saldo al 0% de rendimiento.", "Revisa 15 min si conviene mover parte a una cuenta que rinda.", "Finanzas: el colchón está completo; hay dinero sin rendir."],
    sistema: ["La bitácora y Rumbo se usan a diario; Finanzas casi no.", "Abre Diagnóstico y revisa el Registro de eventos de hoy.", "Sistema: sin errores nuevos en el registro."],
  };
  async function simJson(p) {
    await new Promise((r) => setTimeout(r, 350));
    p = String(p || "");
    const t = hoy();
    if (/CORRIGE TU DESPACHO/.test(p)) return { estado: D + "Estado corregido al " + t };
    if (/Eres el agente del departamento/.test(p)) {
      const id = deptOf(p), f = FINDINGS[id] || FINDINGS.sistema;
      return { hallazgo: D + f[0], evidencia: "Datos de demostración al " + t, recomendacion: { accion: f[1], duracion: "30 min", terminado: "Queda anotado en la app" },
        confianza: "media", para: { agente: "", porque: "" }, pregunta: "", faltan: [], cambios: [], sobre_ti: [], patron: null, proposals: [], estado: D + f[2] };
    }
    if (/Integra los despachos/.test(p)) {
      return { summary: D + "Respuesta simulada: el consejo completo revisó tus 5 terrenos con datos de demostración. Con tu propia API key responde Claude de verdad.",
        next: "Cumple el siguiente paso de tu misión principal", rumbo_consejo: D + "Sostener la misión principal y la constancia antes de abrir frentes nuevos.",
        terrenos: { saber: FINDINGS.aprendizaje[2], rumbo: FINDINGS.carrera[2], ritual: FINDINGS.habitos[2], finanzas: FINDINGS.finanzas[2], sistema: FINDINGS.sistema[2] },
        acciones: [{ accion: "Cumplir el siguiente paso de la misión principal", hora: "18:00", terminado: "Paso marcado en Rumbo", basado_en: ["carrera"] }],
        cambios: [], descartados: [], conflicto: "",
        tablero: { capacidad: { nivel: "media", minutos: 60, porque: "demo" }, urgencia: "", direccion: "", huecos: [], mision_del_dia: "Cumplir un paso de la misión principal", mision_pasos: [] } };
    }
    if (/Responde solo con JSON: \{"title"/.test(p)) return { title: "Ronda de demostración", why: D + "Plan simulado.", plan: Object.keys(DEPTS).map((dept) => ({ dept, task: "Revisa tu terreno con los datos de hoy." })) };
    if (/"frase"/.test(p)) return { frase: "Hoy cuenta lo que terminas, no lo que empiezas." };
    if (/"reply"/.test(p)) return { reply: D + "Esto es una respuesta simulada. Para chatear de verdad con los agentes, guarda tu API key de Anthropic (ver README).", sobre_ti: [], cambios: [], recomendacion: null, patron: null };
    if (/"nombre"/.test(p) && /"parecido"/.test(p)) return { nombre: "Tema de demostración", parecido: "" };
    if (/"score"/.test(p)) return { score: 2, comment: D + "Evaluación simulada." };
    if (/"day":\{/.test(p) || /REGISTRO RÁPIDO/.test(p)) return { summary: D + "Registro simulado: en modo demo no se interpreta tu texto.", day: { hice: "", aprendi: "", trabe: "", decidi: "", studyMin: 0, habits: [], bonus: [] }, projects: [], skills: [], cards: [] };
    return { summary: D + "Respuesta simulada.", items: [], pasos: [], steps: [] };
  }
  const demoSample = { json: (input) => simJson(typeof input === "string" ? input : JSON.stringify(input)), limits: async () => ({ maxPromptBytes: 262144 }) };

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
      if (name === "sample") return getSettings().apiKey ? realSample : demoSample;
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
    test: (apiKey, model) => callClaude("Responde solo con la palabra: listo", { modelTier: "quick", apiKey, model }).then((r) => r.text),
    exportJSON: () => JSON.stringify({ app: "sistema-kasanov", version: 1, exported: new Date().toISOString(), data: mem }, null, 2),
    importJSON: (txt) => {
      const o = JSON.parse(txt);
      if (!o || o.app !== "sistema-kasanov" || !o.data || typeof o.data !== "object") throw new Error("El archivo no es un respaldo de Sistema KASANOV.");
      mem = o.data; writeStore();
    },
    reset: () => { mem = {}; writeStore(); seed(); location.reload(); },
  };
})();
