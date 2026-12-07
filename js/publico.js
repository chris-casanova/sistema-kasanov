/*
 * Sistema KASANOV · capa pública (js/publico.js) · GH2a, v76
 *
 * Solo existe en la versión pública (GitHub Pages o el repo abierto en el navegador). Dentro de claude.ai no hace nada.
 * Pone encima de la app, sin tocarla:
 *   1. La pantalla de entrada: idioma y tres caminos (probar la demo · usar con tus datos · entrar con API key).
 *   2. Una barra arriba con el modo actual y los ajustes: Claude (key), Datos (cargar respaldo, empezar vacío, demo), Recorrido, ES|EN.
 *   3. El recorrido guiado (~1 minuto): Nexo, una misión del consejo, Rumbo, Crónica y Diagnóstico con el Mapa de piezas.
 * Todo lo que guarda vive en este navegador, a través de js/runtime.js (window.KASANOV_RUNTIME).
 * Para moverse por la app usa los mismos ganchos que la prueba de humo (window.__m31b, window.__p27): no cambia la app.
 * Sus textos ya vienen en los dos idiomas y llevan data-sin-t para que el traductor de la app no los toque.
 */
(function () {
  "use strict";
  const RT = window.KASANOV_RUNTIME;
  if (!RT || !RT.standalone) return; // dentro de claude.ai manda la plataforma real: no hay capa pública
  const REPO = "https://github.com/chris-casanova/sistema-kasanov";

  /* ---------------- textos (es / en) ---------------- */
  const TX = {
    es: {
      tag: "Un centro de mando personal con un consejo de agentes de IA.",
      lead: "Seis agentes, cada uno con su sala en un mapa pixel art, te ayudan a sostener hábitos, avanzar en tu carrera, repasar lo que aprendes y cuidar tu dinero, con tus propios datos.",
      idioma: "Idioma",
      aT: "Probar la demo", aB: "Recomendado", aD: "Datos inventados y Claude simulado. Sin cuenta y sin costo. Incluye un recorrido de 1 minuto.", aGo: "Entrar a la demo",
      bT: "Usar con tus datos", bD: "Empieza vacío o carga un respaldo (.json) bajado de la app. Claude simulado, salvo que pongas tu key.", bEmpty: "Empezar vacío", bLoad: "Cargar respaldo…",
      cT: "Entrar con API key", cD: "Tu propia key de Anthropic: los agentes responden con Claude de verdad. Cada llamada la pagas tú.", cGo: "Poner mi key",
      cOk: "Key guardada en este navegador. Ahora elige tus datos:", cDemo: "Con la demo", cMine: "Con mis datos",
      privacy: "Todo se guarda solo en este navegador. Nada se manda a ningún servidor, salvo tus llamadas a Claude si pones tu key.",
      code: "Código en GitHub",
      // barra
      barT: "Versión pública", mDemo: "Claude simulado", mKey: "Claude con tu key", dDemo: "Datos de demo", dMine: "Tus datos",
      bClaude: "Claude", bData: "Datos", bTour: "Recorrido", bEntry: "Entrada",
      // key
      kT: "Claude con tu API key", kLbl: "API key de Anthropic", kPh: "sk-ant-…",
      kWarn: "Tu key se guarda solo en este navegador (localStorage): no va en el código ni en el repo, y solo viaja de tu navegador a la API de Anthropic. Cada llamada la paga el dueño de la key: usa una con límite de gasto. Una misión completa del consejo hace unas 8 llamadas.",
      kTest: "Probar conexión", kSave: "Guardar", kDel: "Borrar key", kNone: "Sin key: Claude simulado.", kHas: "Hay una key guardada en este navegador.",
      kTesting: "Probando…", kOkTest: "Conexión lista: Claude respondió.", kSaved: "Key guardada. Desde ahora los agentes usan Claude de verdad.", kDeleted: "Key borrada. Vuelve Claude simulado.",
      kEmpty: "Pega tu key primero.", kModels: "Modelos",
      err: { bad_key: "La key no es válida o no tiene permiso.", billing: "La cuenta no tiene crédito.", rate_limited: "Demasiadas llamadas seguidas; intenta en un momento.",
        overloaded: "La API está saturada; intenta en un momento.", network: "Sin conexión con la API de Anthropic.", bad_model: "El modelo no está disponible para esta key.", other: "No se pudo conectar" },
      // datos
      dT: "Tus datos en este navegador", dNow: "Ahora", dLoad: "Cargar respaldo…", dEmpty: "Empezar vacío", dBack: "Volver a la demo", dDemoL: "Demo en español", dDemoO: "Demo en inglés",
      dNote: "Para bajar un respaldo de lo que tienes: engrane → Configuración → Respaldo de tus datos. Cargar uno reemplaza los datos de este navegador.",
      dSure: "Esto reemplaza los datos de este navegador. ¿Seguir?",
      bkOk: (r) => `Respaldo válido: ${r.docs} documentos en ${r.cols} colecciones${r.version ? " · " + r.version : ""}${r.fecha ? " · " + String(r.fecha).slice(0, 10) : ""}.`,
      bkInc: (n) => ` Ojo: ${n} colección(es) venían incompletas.`, bkGo: "Cargar y reemplazar", bkCancel: "Cancelar",
      bkErr: { bad_json: "El archivo no es JSON.", not_backup: "El archivo no es un respaldo de Sistema KASANOV.", empty: "El respaldo viene vacío." },
      close: "Cerrar",
      // recorrido
      tNext: "Siguiente", tBack: "Atrás", tEnd: "Terminar", tSkip: "Saltar", tOf: "de",
      tour: [
        ["El Nexo", "Tu día de un vistazo: la racha, tu rango de comandante y la misión del día. Los rangos y el cielo cambian con tu nivel y con la hora."],
        ["El consejo", "Odín recibe tu pedido, convoca a los 5 agentes (Atenea, Jano, Heracles, Moneta y Hefesto) y junta sus despachos en un plan. Cada agente solo ve sus datos.", "Correr una misión"],
        ["Rumbo", "Tu misión principal con sus pasos, horas y capítulo. Jano la cuida y revisa cada idea nueva contra tu meta antes de que la tomes."],
        ["La Crónica", "Se narra sola desde el registro de eventos: cada guardado deja un hecho (solo ids y cifras, nunca texto) y la frase se arma al leer."],
        ["Diagnóstico · Mapa de piezas", "La app está partida en piezas. Cada una declara en su archivo qué es, qué escribe y qué hechos deriva, y las pruebas leen el código para comprobarlo."],
        ["Tu turno", "Pulsa N para una nota rápida, completa un paso en Rumbo o pon tu API key para hablar con los agentes de verdad. Todo se queda en tu navegador."],
      ],
      tRunning: "Misión en curso…", tRun: "Plan de mi día: ronda completa para revisar todas mis áreas.", tKeyCost: " (usa tu key: ~8 llamadas)",
    },
    en: {
      tag: "A personal command center run by a council of AI agents.",
      lead: "Six agents, each with its own room on a pixel-art map, help you keep your habits, move your career forward, review what you learn and look after your money, using your own data.",
      idioma: "Language",
      aT: "Try the demo", aB: "Recommended", aD: "Invented data and a simulated Claude. No account, no cost. Includes a 1-minute tour.", aGo: "Enter the demo",
      bT: "Use it with your data", bD: "Start empty or load a backup (.json) downloaded from the app. Simulated Claude, unless you add your key.", bEmpty: "Start empty", bLoad: "Load a backup…",
      cT: "Enter with an API key", cD: "Your own Anthropic key: the agents answer with the real Claude. You pay for each call.", cGo: "Add my key",
      cOk: "Key saved in this browser. Now pick your data:", cDemo: "With the demo", cMine: "With my data",
      privacy: "Everything is stored only in this browser. Nothing is sent to any server, except your calls to Claude if you add your key.",
      code: "Code on GitHub",
      barT: "Public version", mDemo: "Simulated Claude", mKey: "Claude with your key", dDemo: "Demo data", dMine: "Your data",
      bClaude: "Claude", bData: "Data", bTour: "Tour", bEntry: "Start screen",
      kT: "Claude with your API key", kLbl: "Anthropic API key", kPh: "sk-ant-…",
      kWarn: "Your key is stored only in this browser (localStorage): it is not in the code or the repo, and it only travels from your browser to the Anthropic API. The key's owner pays for every call: use one with a spending limit. A full council mission makes about 8 calls.",
      kTest: "Test connection", kSave: "Save", kDel: "Delete key", kNone: "No key: simulated Claude.", kHas: "A key is saved in this browser.",
      kTesting: "Testing…", kOkTest: "Connection ready: Claude answered.", kSaved: "Key saved. From now on the agents use the real Claude.", kDeleted: "Key deleted. Back to the simulated Claude.",
      kEmpty: "Paste your key first.", kModels: "Models",
      err: { bad_key: "The key is not valid or lacks permission.", billing: "The account has no credit.", rate_limited: "Too many calls in a row; try again in a moment.",
        overloaded: "The API is overloaded; try again in a moment.", network: "No connection to the Anthropic API.", bad_model: "The model is not available for this key.", other: "Could not connect" },
      dT: "Your data in this browser", dNow: "Now", dLoad: "Load a backup…", dEmpty: "Start empty", dBack: "Back to the demo", dDemoL: "Demo in Spanish", dDemoO: "Demo in English",
      dNote: "To download a backup of what you have: gear → Settings → Backup of your data. Loading one replaces the data in this browser.",
      dSure: "This replaces the data in this browser. Continue?",
      bkOk: (r) => `Valid backup: ${r.docs} documents in ${r.cols} collections${r.version ? " · " + r.version : ""}${r.fecha ? " · " + String(r.fecha).slice(0, 10) : ""}.`,
      bkInc: (n) => ` Note: ${n} collection(s) came incomplete.`, bkGo: "Load and replace", bkCancel: "Cancel",
      bkErr: { bad_json: "The file is not JSON.", not_backup: "The file is not a Sistema KASANOV backup.", empty: "The backup is empty." },
      close: "Close",
      tNext: "Next", tBack: "Back", tEnd: "Finish", tSkip: "Skip", tOf: "of",
      tour: [
        ["The Nexus", "Your day at a glance: the streak, your commander rank and the mission of the day. Ranks and the sky change with your level and the time of day."],
        ["The council", "Odin takes your request, convenes the 5 agents (Athena, Janus, Heracles, Moneta and Hephaestus) and merges their dispatches into one plan. Each agent sees only its own data.", "Run a mission"],
        ["Heading", "Your main mission with its steps, hours and chapter. Janus guards it and checks every new idea against your goal before you take it."],
        ["The Chronicle", "It narrates itself from the event log: every save leaves a fact (ids and numbers only, never text) and the sentence is built when reading."],
        ["Diagnostics · Piece map", "The app is split into pieces. Each one declares in its own file what it is, what it writes and which facts it derives, and the tests read the code to check it."],
        ["Your turn", "Press N for a quick note, complete a step in Heading, or add your API key to talk to the agents for real. Everything stays in your browser."],
      ],
      tRunning: "Mission running…", tRun: "Plan my day: full round to review all my areas.", tKeyCost: " (uses your key: ~8 calls)",
    },
  };
  let L = RT.lang();
  const tx = () => TX[L];

  /* ---------------- utilidades ---------------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const el = (tag, attrs, html) => { const e = document.createElement(tag); Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k])); if (html != null) e.innerHTML = html; e.setAttribute("data-sin-t", ""); return e; };
  const keyMode = () => RT.claudeMode() === "api";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function pickFile(cb) {
    const inp = el("input", { type: "file", accept: ".json,application/json", hidden: "" });
    inp.addEventListener("change", () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return; const r = new FileReader(); r.onload = () => cb(String(r.result || "")); r.readAsText(f); });
    document.body.appendChild(inp); inp.click();
  }
  // Revisa el respaldo y pide confirmación dentro de `box` antes de reemplazar la base.
  function backupFlow(box, extra) {
    pickFile((txt) => {
      let r; try { r = RT.checkBackup(txt); } catch (e) { box.innerHTML = `<p class="pub-msg bad">${esc(tx().bkErr[e.message] || tx().bkErr.not_backup)}</p>`; return; }
      box.innerHTML = `<p class="pub-msg ok">${esc(tx().bkOk(r) + (r.incompletas ? tx().bkInc(r.incompletas) : ""))}</p>
        <div class="pub-row"><button type="button" class="pub-btn pri" data-a="go">${esc(tx().bkGo)}</button><button type="button" class="pub-btn" data-a="no">${esc(tx().bkCancel)}</button></div>`;
      box.querySelector('[data-a="go"]').onclick = () => RT.importBackup(txt, L, extra);
      box.querySelector('[data-a="no"]').onclick = () => { box.innerHTML = ""; };
    });
  }

  /* ---------------- formulario de la key (entrada y barra) ---------------- */
  function keyForm(host, onSaved) {
    const st = RT.getSettings(), T = tx();
    host.innerHTML = `
      <p class="pub-warn">${esc(T.kWarn)}</p>
      <label class="pub-lbl">${esc(T.kLbl)}<input type="password" id="pub-key" autocomplete="off" spellcheck="false" placeholder="${esc(T.kPh)}"></label>
      <div class="pub-row">
        <button type="button" class="pub-btn" data-k="test">${esc(T.kTest)}</button>
        <button type="button" class="pub-btn pri" data-k="save">${esc(T.kSave)}</button>
        <button type="button" class="pub-btn ghost" data-k="del" ${st.apiKey ? "" : "hidden"}>${esc(T.kDel)}</button>
      </div>
      <p class="pub-msg" id="pub-kmsg">${esc(st.apiKey ? T.kHas : T.kNone)}</p>
      <p class="pub-small">${esc(T.kModels)}: ${Object.keys(st.models).map((k) => esc(k) + " <code>" + esc(st.models[k]) + "</code>").join(" · ")}</p>`;
    const inp = host.querySelector("#pub-key"), msg = host.querySelector("#pub-kmsg");
    const say = (t, c) => { msg.textContent = t; msg.className = "pub-msg" + (c ? " " + c : ""); };
    const errText = (e) => { const E = T.err; return (E[e && e.code] || E.other) + (e && e.message && !E[e.code] ? ": " + e.message : ""); };
    host.querySelector('[data-k="test"]').onclick = async () => {
      const k = inp.value.trim(); if (!k && !RT.getSettings().apiKey) return say(T.kEmpty, "bad");
      say(T.kTesting);
      try { await RT.test(k || undefined); say(T.kOkTest, "ok"); } catch (e) { say(errText(e), "bad"); }
    };
    host.querySelector('[data-k="save"]').onclick = () => {
      const k = inp.value.trim(); if (!k) return say(T.kEmpty, "bad");
      try { RT.setSettings({ apiKey: k }); inp.value = ""; say(T.kSaved, "ok"); host.querySelector('[data-k="del"]').hidden = false; paintBar(); if (onSaved) onSaved(); }
      catch (e) { say(e.message, "bad"); }
    };
    host.querySelector('[data-k="del"]').onclick = () => { RT.setSettings({ apiKey: "" }); host.querySelector('[data-k="del"]').hidden = true; say(T.kDeleted, "ok"); paintBar(); };
  }

  /* ---------------- pantalla de entrada ---------------- */
  function showEntry() {
    closeEntry();
    const ov = el("div", { id: "pub-ent", role: "dialog", "aria-modal": "true", "aria-labelledby": "pub-ent-h" });
    document.body.appendChild(ov); document.documentElement.classList.add("pub-lock");
    paintEntry();
    setTimeout(() => { const b = ov.querySelector('[data-e="demo"]'); if (b) b.focus(); }, 50);
  }
  function paintEntry() {
    const ov = document.getElementById("pub-ent"); if (!ov) return;
    const T = tx();
    ov.innerHTML = `<div class="pub-ent-in">
      <div class="pub-ent-top">
        <div><h1 id="pub-ent-h">KASANOV</h1><p class="pub-tag">${esc(T.tag)}</p></div>
        <div class="pub-lang" role="group" aria-label="${esc(T.idioma)}">
          <button type="button" data-l="es" aria-pressed="${L === "es"}">Español</button><button type="button" data-l="en" aria-pressed="${L === "en"}">English</button>
        </div>
      </div>
      <p class="pub-lead">${esc(T.lead)}</p>
      <div class="pub-cards">
        <section class="pub-card pri"><span class="pub-badge">${esc(T.aB)}</span><h2>${esc(T.aT)}</h2><p>${esc(T.aD)}</p>
          <button type="button" class="pub-btn pri" data-e="demo">${esc(T.aGo)}</button></section>
        <section class="pub-card" id="pub-c-datos"><h2>${esc(T.bT)}</h2><p>${esc(T.bD)}</p>
          <div class="pub-row"><button type="button" class="pub-btn" data-e="empty">${esc(T.bEmpty)}</button><button type="button" class="pub-btn" data-e="load">${esc(T.bLoad)}</button></div>
          <div id="pub-bk"></div></section>
        <section class="pub-card"><h2>${esc(T.cT)}</h2><p>${esc(T.cD)}</p>
          <div id="pub-kf"><button type="button" class="pub-btn" data-e="key">${esc(T.cGo)}</button></div></section>
      </div>
      <p class="pub-foot">${esc(T.privacy)} · <a href="${REPO}" target="_blank" rel="noopener">${esc(T.code)} ↗</a></p>
    </div>`;
    ov.querySelectorAll("[data-l]").forEach((b) => b.onclick = () => { L = b.dataset.l; RT.setLang(L); paintEntry(); });
    ov.querySelector('[data-e="demo"]').onclick = () => RT.startDemo(L, { recorrido: "pendiente" });
    ov.querySelector('[data-e="empty"]').onclick = () => RT.startEmpty(L);
    ov.querySelector('[data-e="load"]').onclick = () => backupFlow(ov.querySelector("#pub-bk"));
    ov.querySelector('[data-e="key"]').onclick = () => {
      const kf = ov.querySelector("#pub-kf");
      keyForm(kf, () => {
        const next = el("div", { class: "pub-next" }, `<p class="pub-msg ok">${esc(tx().cOk)}</p><div class="pub-row">
          <button type="button" class="pub-btn pri" data-n="demo">${esc(tx().cDemo)}</button><button type="button" class="pub-btn" data-n="mine">${esc(tx().cMine)}</button></div>`);
        kf.appendChild(next);
        next.querySelector('[data-n="demo"]').onclick = () => RT.startDemo(L, { via: "key", recorrido: "pendiente" });
        next.querySelector('[data-n="mine"]').onclick = () => { const c = ov.querySelector("#pub-c-datos"); c.classList.add("pub-pulse"); c.scrollIntoView({ block: "center", behavior: "smooth" }); };
      });
      const i = kf.querySelector("#pub-key"); if (i) i.focus();
    };
  }
  function closeEntry() { const o = document.getElementById("pub-ent"); if (o) o.remove(); document.documentElement.classList.remove("pub-lock"); }

  /* ---------------- barra de la versión pública ---------------- */
  function paintBar() {
    let bar = document.getElementById("pub-bar");
    if (!bar) { bar = el("div", { id: "pub-bar", role: "region", "aria-label": "KASANOV" }); document.body.insertBefore(bar, document.body.firstChild); }
    const T = tx(), ent = RT.getEntry() || {}, mine = ent.datos && ent.datos !== "demo";
    bar.innerHTML = `<div class="pub-bar-in">
      <span class="pub-bar-t">◆ ${esc(T.barT)}</span>
      <span class="pub-chip ${keyMode() ? "on" : ""}" id="pub-mode">${esc(keyMode() ? T.mKey : T.mDemo)}</span>
      <span class="pub-chip" id="pub-dmode">${esc(mine ? T.dMine : T.dDemo)}</span>
      <span class="pub-sp"></span>
      <button type="button" data-b="claude">${esc(T.bClaude)}</button>
      <button type="button" data-b="data">${esc(T.bData)}</button>
      <button type="button" data-b="tour">${esc(T.bTour)}</button>
      <span class="pub-lang sm" role="group" aria-label="${esc(T.idioma)}"><button type="button" data-l="es" aria-pressed="${L === "es"}">ES</button><button type="button" data-l="en" aria-pressed="${L === "en"}">EN</button></span>
      <a href="${REPO}" target="_blank" rel="noopener" title="${esc(T.code)}">GitHub ↗</a>
    </div>`;
    bar.querySelector('[data-b="claude"]').onclick = () => dialog(T.kT, (b) => keyForm(b));
    bar.querySelector('[data-b="data"]').onclick = dataDialog;
    bar.querySelector('[data-b="tour"]').onclick = () => startTour();
    bar.querySelectorAll("[data-l]").forEach((b) => b.onclick = () => switchLang(b.dataset.l));
  }
  // En la demo, cambiar de idioma vuelve a sembrar la demo en ese idioma (el contenido no se traduce, por diseño).
  // Con tus datos solo cambia la interfaz, con el mismo interruptor de Configuración (que guarda config/main.idioma).
  function switchLang(l) {
    if (l === L) return;
    const ent = RT.getEntry() || {};
    if (!ent.datos || ent.datos === "demo") return RT.startDemo(l, { via: ent.via || "demo", recorrido: ent.recorrido || "visto" });
    L = l; RT.setLang(l); RT.setEntry(Object.assign({}, ent, { lang: l }));
    const sw = document.querySelector(`[data-idi="${l}"]`);
    if (sw) sw.click(); else if (window.KSN && KSN.nucleo) KSN.nucleo.ponerIdioma(l);
    paintBar();
  }

  function dialog(title, fill) {
    const old = document.getElementById("pub-dlg"); if (old) old.remove();
    const d = el("div", { id: "pub-dlg", role: "dialog", "aria-modal": "true", "aria-label": title },
      `<div class="pub-dlg-in"><div class="pub-dlg-h"><h2>${esc(title)}</h2><button type="button" class="pub-x" aria-label="${esc(tx().close)}">×</button></div><div class="pub-dlg-b"></div></div>`);
    document.body.appendChild(d);
    const close = () => { d.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    d.querySelector(".pub-x").onclick = close; d.addEventListener("click", (e) => { if (e.target === d) close(); });
    document.addEventListener("keydown", onKey);
    fill(d.querySelector(".pub-dlg-b"));
    return d;
  }
  function dataDialog() {
    const T = tx(), ent = RT.getEntry() || {};
    dialog(T.dT, (b) => {
      const now = !ent.datos || ent.datos === "demo" ? T.dDemo : T.dMine;
      b.innerHTML = `<p class="pub-small">${esc(T.dNow)}: <b>${esc(now)}</b></p>
        <div class="pub-row"><button type="button" class="pub-btn" data-d="load">${esc(T.dLoad)}</button><button type="button" class="pub-btn" data-d="empty">${esc(T.dEmpty)}</button></div>
        <div id="pub-bk2"></div>
        <div class="pub-row"><button type="button" class="pub-btn" data-d="es">${esc(T.dBack)} · ${esc(T.dDemoL)}</button><button type="button" class="pub-btn" data-d="en">${esc(T.dBack)} · ${esc(T.dDemoO)}</button></div>
        <p class="pub-small">${esc(T.dNote)}</p>
        <div class="pub-row"><button type="button" class="pub-btn ghost" data-d="entry">${esc(T.bEntry)}</button></div>`;
      b.querySelector('[data-d="load"]').onclick = () => backupFlow(b.querySelector("#pub-bk2"));
      b.querySelector('[data-d="empty"]').onclick = () => { if (confirm(T.dSure)) RT.startEmpty(L); };
      b.querySelector('[data-d="es"]').onclick = () => { if (confirm(T.dSure)) RT.startDemo("es", { recorrido: "visto" }); };
      b.querySelector('[data-d="en"]').onclick = () => { if (confirm(T.dSure)) RT.startDemo("en", { recorrido: "visto" }); };
      b.querySelector('[data-d="entry"]').onclick = () => RT.entrance();
    });
  }

  /* ---------------- recorrido guiado ---------------- */
  const H = () => ({ m: window.__m31b, p: window.__p27 });
  let TOUR = null;
  const STOPS = [
    { go: () => H().m.show("nexo"), sel: () => document.querySelector("#p-nexo .card") || document.getElementById("p-nexo"), top: true },
    { go: () => H().m.show("nexo"), sel: () => document.getElementById("scene-wrap"), act: runMission },
    { go: () => H().m.show("rumbo"), sel: () => document.querySelector("#p-rumbo .card") || document.getElementById("p-rumbo"), top: true },
    { go: openChronicle, sel: () => document.getElementById("fi-f-cron") },
    { go: () => H().m.show("diagnostico"), sel: () => document.getElementById("dg-mapa") },
    { go: () => H().m.show("nexo"), sel: () => null },
  ];
  function openChronicle() {
    const m = H().m; m.openFicha();
    setTimeout(() => { const h = document.getElementById("fi-h-cron"); if (h && h.getAttribute("aria-expanded") !== "true") h.click(); }, 150);
  }
  function closeChronicle() { try { if (document.getElementById("fi-f-cron") && document.getElementById("fi-f-cron").offsetParent) H().m.closeFicha(); } catch (e) { /* ya cerrada */ } }
  async function runMission(btn) {
    const p = H().p; if (!p || TOUR.running) return;
    TOUR.running = true; btn.disabled = true; btn.textContent = tx().tRunning;
    try { await p.run(tx().tRun, "", true, {}); } catch (e) { console.warn("[Sistema KASANOV] recorrido: misión", e); }
    for (let i = 0; i < 120 && document.querySelector("#scene-wrap.mission"); i++) await sleep(250);
    TOUR.running = false; if (TOUR && TOUR.i === 1) { btn.disabled = false; btn.textContent = tx().tour[1][2]; }
  }
  function startTour() {
    if (!H().m) return;
    closeEntry(); endTour(true);
    TOUR = { i: 0, running: false };
    const card = el("div", { id: "pub-tour", role: "dialog", "aria-live": "polite" });
    document.body.appendChild(card);
    document.addEventListener("keydown", tourKey);
    tourStep(0);
  }
  function tourKey(e) { if (!TOUR) return; if (e.key === "Escape") endTour(); else if (e.key === "ArrowRight") tourStep(TOUR.i + 1); else if (e.key === "ArrowLeft") tourStep(TOUR.i - 1); }
  function tourStep(i) {
    if (!TOUR) return;
    if (i < 0) i = 0; if (i >= STOPS.length) return endTour();
    TOUR.i = i;
    const T = tx(), S = STOPS[i], [title, body, act] = T.tour[i];
    document.querySelectorAll(".pub-foco").forEach((x) => x.classList.remove("pub-foco"));
    if (i !== 3) closeChronicle();
    try { S.go(); } catch (e) { console.warn("[Sistema KASANOV] recorrido: vista", e); }
    const card = document.getElementById("pub-tour");
    card.innerHTML = `<div class="pub-tour-h"><span class="pub-step">${i + 1} ${esc(T.tOf)} ${STOPS.length}</span><button type="button" class="pub-x" data-t="x" aria-label="${esc(T.tSkip)}">×</button></div>
      <h2>${esc(title)}</h2><p>${esc(body)}</p>
      ${act ? `<button type="button" class="pub-btn pri" data-t="act">${esc(act + (keyMode() ? T.tKeyCost : ""))}</button>` : ""}
      ${i === STOPS.length - 1 ? `<div class="pub-row"><button type="button" class="pub-btn" data-t="key">${esc(T.bClaude)}…</button><a class="pub-btn ghost" href="${REPO}" target="_blank" rel="noopener">${esc(T.code)} ↗</a></div>` : ""}
      <div class="pub-row pub-tour-nav"><button type="button" class="pub-btn ghost" data-t="back" ${i ? "" : "disabled"}>${esc(T.tBack)}</button>
        <button type="button" class="pub-btn pri" data-t="next">${esc(i === STOPS.length - 1 ? T.tEnd : T.tNext)}</button></div>`;
    card.querySelector('[data-t="x"]').onclick = () => endTour();
    card.querySelector('[data-t="back"]').onclick = () => tourStep(TOUR.i - 1);
    card.querySelector('[data-t="next"]').onclick = () => tourStep(TOUR.i + 1);
    const a = card.querySelector('[data-t="act"]'); if (a) a.onclick = () => S.act(a);
    const k = card.querySelector('[data-t="key"]'); if (k) k.onclick = () => { endTour(); dialog(T.kT, (b) => keyForm(b)); };
    setTimeout(() => {
      if (!TOUR || TOUR.i !== i) return;
      const t = S.sel(); if (!t) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      t.classList.add("pub-foco");
      t.scrollIntoView({ block: S.top || t.offsetHeight > window.innerHeight * 0.6 ? "start" : "center", behavior: "smooth" });
    }, i === 3 ? 450 : 250);
    card.querySelector('[data-t="next"]').focus();
  }
  function endTour(silent) {
    document.querySelectorAll(".pub-foco").forEach((x) => x.classList.remove("pub-foco"));
    const c = document.getElementById("pub-tour"); if (c) c.remove();
    document.removeEventListener("keydown", tourKey);
    if (TOUR && !silent) { closeChronicle(); try { H().m.show("nexo"); } catch (e) { /* sin vista */ } window.scrollTo({ top: 0 }); }
    TOUR = null;
    const ent = RT.getEntry(); if (ent && ent.recorrido === "pendiente") RT.setEntry(Object.assign({}, ent, { recorrido: "visto" }));
  }

  /* ---------------- arranque ---------------- */
  function boot() {
    paintBar();
    const ent = RT.getEntry();
    if (!ent) return showEntry();
    if (ent.recorrido === "pendiente") setTimeout(() => { if (!TOUR && !document.getElementById("pub-ent")) startTour(); }, 1200);
  }
  window.KASANOV_PUBLICO = { showEntry, startTour, endTour, dialog, dataDialog, tourStep: (i) => tourStep(i), state: () => ({ entry: RT.getEntry(), tour: TOUR && TOUR.i, lang: L }) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
