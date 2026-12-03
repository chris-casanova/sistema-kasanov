/*
 * Sistema KASANOV · datos de demostración (js/demo.js)
 *
 * TODO lo de aquí es inventado: un usuario ficticio que estudia programación, entrena y lleva una misión principal.
 * runtime.js lo usa para sembrar la base local la primera vez que abres la app fuera de claude.ai.
 * Las fechas se generan alrededor de HOY, para que la racha, la semana y la Crónica se vean vivas al abrir la demo.
 * Forma de cada documento: la misma que usa la app (ver docs/ y el códice del proyecto).
 */
(function () {
  "use strict";
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const at = (d, h, m) => { const x = new Date(d); x.setHours(h, m || 0, 0, 0); return x.toISOString(); };

  window.KASANOV_DEMO = function (now) {
    const today = new Date(now); today.setHours(12, 0, 0, 0);
    const D = (n) => addDays(today, -n);
    const start = D(34); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // lunes
    const o = {};

    o["config/main"] = {
      start: iso(start), owner: "Demo", context: "Datos de demostración (inventados).",
      goal: "Conseguir mi primer empleo como desarrollador web",
      habits: [
        { id: "estudio-bloque-1", name: "Estudio (bloque 1)", priority: true, days: [0, 1, 2, 3, 4, 5] },
        { id: "estudio-bloque-2", name: "Estudio (bloque 2)", priority: true, days: [0, 1, 2, 3, 4, 5] },
        { id: "ejercicio", name: "Ejercicio", priority: true, days: [0, 1, 3, 5] },
        { id: "sueno", name: "Dormir 8 h" },
        { id: "meditacion", name: "Meditación" },
        { id: "idiomas", name: "Inglés" },
        { id: "caminata", name: "Caminata" },
      ],
      bonus: [
        { id: "ducha", name: "Ducha fría" }, { id: "hogar", name: "Tarea del hogar" },
        { id: "commit", name: "Commit en un proyecto" }, { id: "lectura", name: "Lectura" },
      ],
      bonusPerPoint: 3, weekMins: [3, 3, 4, 4, 4, 5, 6], studyTargetMin: [120, 120, 150, 150, 180, 210, 240],
      departments: [
        { id: "aprendizaje", name: "Aprendizaje", mission: "Lee tus sesiones, convierte lo aprendido en tarjetas de repaso y señala huecos concretos." },
        { id: "carrera", name: "Rumbo profesional", mission: "Descubre con evidencia qué camino profesional te conviene y propón experimentos pequeños para validarlo." },
        { id: "habitos", name: "Hábitos y energía", mission: "Mide adherencia, racha y energía; ajusta la exigencia semanal sin culpa." },
        { id: "sistema", name: "Auditoría del sistema", mission: "Revisa si el sistema se usa, dónde hay fricción y propone cambios concretos." },
        { id: "finanzas", name: "Finanzas", mission: "Cuida el dinero con hechos y cifras: protege el colchón y busca que el capital rinda." },
      ],
      updated: at(D(1), 21),
    };

    // 28 días de ritual: hábitos, minutos de estudio, energía y bitácora (con 3 días sin registro)
    const LOGS = [
      ["Terminé la sección de flexbox del curso.", "justify-content alinea en el eje principal; align-items en el cruzado.", "", "", "Maquetar la página de proyectos."],
      ["Maqueté la página de proyectos del portafolio.", "Grid con auto-fit para tarjetas que se acomodan solas.", "Las imágenes se salían en celular.", "Usar max-width: 100% en todas las imágenes.", "Subir el portafolio a GitHub Pages."],
      ["Practiqué consultas con JOIN en DuckDB.", "LEFT JOIN conserva las filas de la tabla izquierda aunque no tengan pareja.", "", "", "Agrupar con GROUP BY."],
      ["Entrené piernas y repasé tarjetas.", "", "", "", "Escribir el README del proyecto."],
      ["Escribí el README del primer proyecto.", "Un buen README dice qué resuelve, cómo correrlo y qué aprendí.", "No sabía cómo poner capturas.", "", "Agregar capturas al README."],
    ];
    const SKIP = new Set([11, 17, 23]);
    for (let n = 27; n >= 1; n--) {
      if (SKIP.has(n)) continue;
      const d = D(n), id = iso(d), wd = d.getDay(), k = n % 5, good = n <= 10 || n % 4 !== 0;
      const habits = { "estudio-bloque-1": true, sueno: good };
      if (good || n % 3 === 0) habits["estudio-bloque-2"] = true;
      if ([1, 2, 4, 6].includes(wd) && n % 7 !== 3) habits.ejercicio = true;
      if (n % 2 === 0) habits.meditacion = true;
      if (n % 3 !== 1 || n <= 10) habits.idiomas = true;
      if (good && n % 2 === 1) habits.caminata = true;
      const bonus = {}; if (n % 3 === 0) bonus.commit = true; if (n % 4 === 1) bonus.hogar = true; if (n % 5 === 2) bonus.lectura = true;
      const L = LOGS[k];
      o["days/" + id] = { date: id, habits, bonus, studyMin: 40 + (n * 17) % 80, energy: 2 + (n * 7) % 4,
        hice: L[0], aprendi: L[1], trabe: L[2], decidi: L[3], siguiente: L[4], tags: {}, logV: 2, closed: true, closedAt: at(addDays(d, 1), 8, 30), closedAuto: n % 2 === 0 };
    }
    o["days/" + iso(today)] = { date: iso(today), habits: { "estudio-bloque-1": true, sueno: true }, bonus: {}, studyMin: 35, energy: 4,
      hice: "Repasé las tarjetas de SQL.", aprendi: "", trabe: "", decidi: "", siguiente: "", tags: {}, logV: 2 };

    // Rumbo: misiones (son los proyectos), con pasos, horas y capítulo
    const step = (sid, t, doneDaysAgo) => (doneDaysAgo == null ? { id: sid, t, done: false, by: "chris" } : { id: sid, t, done: true, at: at(D(doneDaysAgo), 19, 10), by: "chris" });
    o["projects/demo-portafolio"] = { title: "Portafolio web con 3 proyectos", area: "Portafolio", status: "doing", ms: "main", mAt: at(D(20), 10), hrs: 6, cap: "cap-1",
      goal: "Un sitio público con 3 proyectos explicados, para mandarlo a vacantes junior.", stack: "HTML, CSS, JavaScript", next: "Subir el portafolio a GitHub Pages", repo: "", learned: "",
      steps: [step("s1", "Elegir los 3 proyectos que van a ir", 18), step("s2", "Maquetar la página de proyectos", 9), step("s3", "Escribir el README de cada proyecto", 2),
        step("s4", "Subir el portafolio a GitHub Pages"), step("s5", "Pedir retroalimentación a 2 personas")], source: "demo", updated: at(D(2), 19, 10) };
    o["projects/demo-sql"] = { title: "Aprender SQL con DuckDB", area: "Aprendizaje", status: "doing", ms: "par", pAt: at(D(12), 9), hrs: 3,
      goal: "Poder responder preguntas de mis propios datos con SQL.", stack: "SQL, DuckDB", next: "Agrupar con GROUP BY", repo: "", learned: "JOIN y LEFT JOIN",
      steps: [step("s1", "Instalar DuckDB y cargar un CSV", 11), step("s2", "Practicar JOIN con 3 tablas", 4), step("s3", "Agrupar con GROUP BY y HAVING")], source: "demo", updated: at(D(4), 19, 10) };
    o["projects/demo-bot"] = { title: "Bot de recordatorios para el celular", area: "Creativo", status: "idea", goal: "Un bot pequeño que me recuerde repasar.", stack: "", next: "", repo: "", learned: "", source: "demo", updated: at(D(15), 20) };
    o["projects/demo-curso"] = { title: "Curso de JavaScript básico", area: "Aprendizaje", status: "done", doneAt: at(D(24), 18), goal: "Terminar el curso gratuito.", stack: "JavaScript", next: "", repo: "", learned: "Funciones, arreglos y el DOM", source: "demo", updated: at(D(24), 18) };
    o["rumbo/main"] = { hw: 10, chs: [{ id: "cap-1", name: "Primer portafolio", aim: "Tener algo público que enseñar en entrevistas.", at: at(D(20), 10) }], dec: [], updated: at(D(20), 10) };

    // Saber: habilidades con evidencia y tarjetas de repaso
    o["skills/git-github"] = { name: "Git y GitHub", category: "Herramientas", level: "probada", evidence: "Repositorio público con commits semanales." };
    o["skills/html-css"] = { name: "HTML y CSS", category: "Desarrollo", level: "probada", evidence: "Página de proyectos maquetada y responsiva." };
    o["skills/javascript"] = { name: "JavaScript", category: "Desarrollo", level: "practica", evidence: "Curso terminado; ejercicios del DOM." };
    o["skills/sql"] = { name: "SQL", category: "Datos", level: "practica", evidence: "Consultas con JOIN en DuckDB." };
    o["skills/ingles"] = { name: "Inglés técnico", category: "Idiomas", level: "sinprobar", evidence: "" };
    o["cards/demo-1"] = { front: "¿Qué conserva un LEFT JOIN?", back: "Todas las filas de la tabla izquierda, aunque no tengan pareja en la derecha.", topic: "SQL", due: iso(today), interval: 3, ease: 2.5, reviews: 2, created: at(D(8), 20) };
    o["cards/demo-2"] = { front: "¿Para qué sirve grid-template-columns: repeat(auto-fit, minmax(200px, 1fr))?", back: "Para que las tarjetas se acomoden solas en tantas columnas como quepan.", topic: "CSS", due: iso(addDays(today, 2)), interval: 6, ease: 2.6, reviews: 3, created: at(D(14), 20) };

    // Finanzas: cuentas y gastos inventados
    o["finance/main"] = { accounts: [
        { id: "acc-a1", name: "Banco A disponible", inst: "Banco A", amount: 12000, rate: 0 },
        { id: "acc-a2", name: "Banco A apartados", inst: "Banco A", amount: 25000, rate: 0 },
        { id: "acc-b1", name: "Cuenta B ahorro", inst: "Banco B", amount: 18000, rate: 10, exempt: true },
        { id: "acc-c1", name: "Cuenta C inversión", inst: "Banco C", amount: 8000, rate: 12, cap: 10000 },
        { id: "acc-ef", name: "efectivo", amount: 600, rate: "" }],
      expenses: [{ name: "Renta de ejemplo", amount: 5000, freq: "mensual" }, { name: "Comida de ejemplo", amount: 900, freq: "semanal" },
        { name: "Transporte de ejemplo", amount: 250, freq: "semanal" }, { name: "Celular de ejemplo", amount: 300, freq: "mensual" }],
      incomes: [{ name: "Trabajo de medio tiempo (ejemplo)", amount: 3500, freq: "semanal", status: "seguro" }],
      moves: [], notes: "Datos de demostración.", updated: at(D(3), 21) };

    // Registro de eventos (M3.1b): filas planas sin texto y contadores por colección y hora, para que la Crónica tenga historia
    const ev = {};
    const row = (d, h, k, id, a, v) => { const day = iso(d); (ev[day] = ev[day] || { n: 0, h: [], c: {}, ca: {} }); const r = { t: at(d, h, 10), k, g: "rumbo", by: "chris", id, s: "demo" };
      if (a) r.a = a; if (v != null) r.v = v; ev[day].h.push(r); ev[day].n++; };
    const cnt = (d, col, h, n) => { const day = iso(d); (ev[day] = ev[day] || { n: 0, h: [], c: {}, ca: {} }); const c = ev[day].c[col] = ev[day].c[col] || {}; c[pad(h)] = (c[pad(h)] || 0) + n; };
    row(D(9), 19, "rumbo:paso", "demo-portafolio/s2", "done"); row(D(4), 19, "rumbo:paso", "demo-sql/s2", "done"); row(D(2), 19, "rumbo:paso", "demo-portafolio/s3", "done");
    row(D(5), 21, "rumbo:horas", "demo-portafolio", null, 6);
    for (let n = 13; n >= 1; n--) { if (SKIP.has(n)) continue; const d = D(n); cnt(d, "days", 8, 2 + n % 3); cnt(d, "days", 22, 1); if (n % 2) cnt(d, "projects", 19, 1 + n % 2); if (n % 4 === 1) cnt(d, "finance", 21, 1); if (n % 3 === 0) cnt(d, "cards", 20, 2); if (n % 5 === 0) cnt(d, "missions", 9, 1); if (n % 3 === 1) cnt(d, "entreno", 18, 3); if (n % 4 === 2) cnt(d, "agenda", 10, 1); }
    Object.keys(ev).forEach((day) => { ev[day].updated = at(new Date(day + "T12:00:00"), 23); o["events/" + day] = ev[day]; });

    return o;
  };
})();
