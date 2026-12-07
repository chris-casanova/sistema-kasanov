/*
 * Sistema KASANOV · datos de demostración (js/demo.js)
 *
 * TODO lo de aquí es inventado: un usuario ficticio que estudia programación, entrena y lleva una misión principal.
 * runtime.js lo usa para sembrar la base local la primera vez que abres la app fuera de claude.ai.
 * Las fechas se generan alrededor de HOY, para que la racha, la semana y la Crónica se vean vivas al abrir la demo.
 * Forma de cada documento: la misma que usa la app (ver docs/ y el códice del proyecto).
 * Desde la v76 (GH2a) hay demo en español y en inglés: KASANOV_DEMO(hoy, "es" | "en"). El contenido del usuario no se traduce
 * en la app (por diseño), así que la demo en inglés trae sus textos ya en inglés. Los ids y los códigos (área, nivel, frecuencia)
 * son los mismos en las dos: la app los traduce al mostrarlos.
 */
(function () {
  "use strict";
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const at = (d, h, m) => { const x = new Date(d); x.setHours(h, m || 0, 0, 0); return x.toISOString(); };

  window.KASANOV_DEMO = function (now, lang) {
    const EN = lang === "en", T = (es, en) => (EN ? en : es);
    const today = new Date(now); today.setHours(12, 0, 0, 0);
    const D = (n) => addDays(today, -n);
    const start = D(34); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // lunes
    const o = {};

    o["config/main"] = {
      start: iso(start), owner: "Demo", context: T("Datos de demostración (inventados).", "Demo data (invented)."), idioma: EN ? "en" : "es",
      goal: T("Conseguir mi primer empleo como desarrollador web", "Land my first job as a web developer"),
      habits: [
        { id: "estudio-bloque-1", name: T("Estudio (bloque 1)", "Study (block 1)"), priority: true, days: [0, 1, 2, 3, 4, 5] },
        { id: "estudio-bloque-2", name: T("Estudio (bloque 2)", "Study (block 2)"), priority: true, days: [0, 1, 2, 3, 4, 5] },
        { id: "ejercicio", name: T("Ejercicio", "Exercise"), priority: true, days: [0, 1, 3, 5] },
        { id: "sueno", name: T("Dormir 8 h", "Sleep 8 h") },
        { id: "meditacion", name: T("Meditación", "Meditation") },
        { id: "idiomas", name: T("Inglés", "Spanish") },
        { id: "caminata", name: T("Caminata", "Walk") },
      ],
      bonus: [
        { id: "ducha", name: T("Ducha fría", "Cold shower") }, { id: "hogar", name: T("Tarea del hogar", "House chore") },
        { id: "commit", name: T("Commit en un proyecto", "Commit to a project") }, { id: "lectura", name: T("Lectura", "Reading") },
      ],
      bonusPerPoint: 3, weekMins: [3, 3, 4, 4, 4, 5, 6], studyTargetMin: [120, 120, 150, 150, 180, 210, 240],
      departments: [
        { id: "aprendizaje", name: T("Aprendizaje", "Learning"), mission: T("Lee tus sesiones, convierte lo aprendido en tarjetas de repaso y señala huecos concretos.", "Read your sessions, turn what you learn into review cards and point out concrete gaps.") },
        { id: "carrera", name: T("Rumbo profesional", "Career heading"), mission: T("Descubre con evidencia qué camino profesional te conviene y propón experimentos pequeños para validarlo.", "Find out with evidence which career path suits you and propose small experiments to test it.") },
        { id: "habitos", name: T("Hábitos y energía", "Habits and energy"), mission: T("Mide adherencia, racha y energía; ajusta la exigencia semanal sin culpa.", "Measure adherence, streak and energy; adjust the weekly demand without guilt.") },
        { id: "sistema", name: T("Auditoría del sistema", "System audit"), mission: T("Revisa si el sistema se usa, dónde hay fricción y propone cambios concretos.", "Check whether the system is used, where it creaks, and propose concrete changes.") },
        { id: "finanzas", name: T("Finanzas", "Finance"), mission: T("Cuida el dinero con hechos y cifras: protege el colchón y busca que el capital rinda.", "Look after the money with facts and figures: protect the runway and make idle money earn.") },
      ],
      updated: at(D(1), 21),
    };

    // 28 días de ritual: hábitos, minutos de estudio, energía y bitácora (con 3 días sin registro)
    const LOGS = EN ? [
      ["Finished the flexbox section of the course.", "justify-content aligns on the main axis; align-items on the cross axis.", "", "", "Lay out the projects page."],
      ["Laid out the portfolio's projects page.", "Grid with auto-fit for cards that arrange themselves.", "Images overflowed on mobile.", "Use max-width: 100% on every image.", "Publish the portfolio on GitHub Pages."],
      ["Practiced JOIN queries in DuckDB.", "LEFT JOIN keeps the rows of the left table even without a match.", "", "", "Group with GROUP BY."],
      ["Trained legs and reviewed cards.", "", "", "", "Write the project's README."],
      ["Wrote the README of the first project.", "A good README says what it solves, how to run it and what I learned.", "I didn't know how to add screenshots.", "", "Add screenshots to the README."],
    ] : [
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
      hice: T("Repasé las tarjetas de SQL.", "Reviewed the SQL cards."), aprendi: "", trabe: "", decidi: "", siguiente: "", tags: {}, logV: 2 };

    // Rumbo: misiones (son los proyectos), con pasos, horas y capítulo
    const step = (sid, t, doneDaysAgo) => (doneDaysAgo == null ? { id: sid, t, done: false, by: "chris" } : { id: sid, t, done: true, at: at(D(doneDaysAgo), 19, 10), by: "chris" });
    o["projects/demo-portafolio"] = { title: T("Portafolio web con 3 proyectos", "Portfolio site with 3 projects"), area: "Portafolio", status: "doing", ms: "main", mAt: at(D(20), 10), hrs: 6, cap: "cap-1",
      goal: T("Un sitio público con 3 proyectos explicados, para mandarlo a vacantes junior.", "A public site with 3 explained projects, to send to junior openings."), stack: "HTML, CSS, JavaScript", next: T("Subir el portafolio a GitHub Pages", "Publish the portfolio on GitHub Pages"), repo: "", learned: "",
      steps: [step("s1", T("Elegir los 3 proyectos que van a ir", "Pick the 3 projects that go in"), 18), step("s2", T("Maquetar la página de proyectos", "Lay out the projects page"), 9), step("s3", T("Escribir el README de cada proyecto", "Write the README of each project"), 2),
        step("s4", T("Subir el portafolio a GitHub Pages", "Publish the portfolio on GitHub Pages")), step("s5", T("Pedir retroalimentación a 2 personas", "Ask 2 people for feedback"))], source: "demo", updated: at(D(2), 19, 10) };
    o["projects/demo-sql"] = { title: T("Aprender SQL con DuckDB", "Learn SQL with DuckDB"), area: "Aprendizaje", status: "doing", ms: "par", pAt: at(D(12), 9), hrs: 3,
      goal: T("Poder responder preguntas de mis propios datos con SQL.", "Answer questions about my own data with SQL."), stack: "SQL, DuckDB", next: T("Agrupar con GROUP BY", "Group with GROUP BY"), repo: "", learned: T("JOIN y LEFT JOIN", "JOIN and LEFT JOIN"),
      steps: [step("s1", T("Instalar DuckDB y cargar un CSV", "Install DuckDB and load a CSV"), 11), step("s2", T("Practicar JOIN con 3 tablas", "Practice JOIN with 3 tables"), 4), step("s3", T("Agrupar con GROUP BY y HAVING", "Group with GROUP BY and HAVING"))], source: "demo", updated: at(D(4), 19, 10) };
    o["projects/demo-bot"] = { title: T("Bot de recordatorios para el celular", "Reminder bot for my phone"), area: "Creativo", status: "idea", goal: T("Un bot pequeño que me recuerde repasar.", "A small bot that reminds me to review."), stack: "", next: "", repo: "", learned: "", source: "demo", updated: at(D(15), 20) };
    o["projects/demo-curso"] = { title: T("Curso de JavaScript básico", "Basic JavaScript course"), area: "Aprendizaje", status: "done", doneAt: at(D(24), 18), goal: T("Terminar el curso gratuito.", "Finish the free course."), stack: "JavaScript", next: "", repo: "", learned: T("Funciones, arreglos y el DOM", "Functions, arrays and the DOM"), source: "demo", updated: at(D(24), 18) };
    o["rumbo/main"] = { hw: 10, chs: [{ id: "cap-1", name: T("Primer portafolio", "First portfolio"), aim: T("Tener algo público que enseñar en entrevistas.", "Have something public to show in interviews."), at: at(D(20), 10) }], dec: [], updated: at(D(20), 10) };

    // Saber: habilidades con evidencia y tarjetas de repaso
    o["skills/git-github"] = { name: T("Git y GitHub", "Git and GitHub"), category: T("Herramientas", "Tools"), level: "probada", evidence: T("Repositorio público con commits semanales.", "Public repository with weekly commits.") };
    o["skills/html-css"] = { name: T("HTML y CSS", "HTML and CSS"), category: T("Desarrollo", "Development"), level: "probada", evidence: T("Página de proyectos maquetada y responsiva.", "Responsive projects page, laid out by hand.") };
    o["skills/javascript"] = { name: "JavaScript", category: T("Desarrollo", "Development"), level: "practica", evidence: T("Curso terminado; ejercicios del DOM.", "Course finished; DOM exercises.") };
    o["skills/sql"] = { name: "SQL", category: T("Datos", "Data"), level: "practica", evidence: T("Consultas con JOIN en DuckDB.", "JOIN queries in DuckDB.") };
    o["skills/ingles"] = { name: T("Inglés técnico", "Technical Spanish"), category: T("Idiomas", "Languages"), level: "sinprobar", evidence: "" };
    o["cards/demo-1"] = { front: T("¿Qué conserva un LEFT JOIN?", "What does a LEFT JOIN keep?"), back: T("Todas las filas de la tabla izquierda, aunque no tengan pareja en la derecha.", "Every row of the left table, even without a match on the right."), topic: "SQL", due: iso(today), interval: 3, ease: 2.5, reviews: 2, created: at(D(8), 20) };
    o["cards/demo-2"] = { front: T("¿Para qué sirve grid-template-columns: repeat(auto-fit, minmax(200px, 1fr))?", "What is grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)) for?"), back: T("Para que las tarjetas se acomoden solas en tantas columnas como quepan.", "So the cards arrange themselves in as many columns as fit."), topic: "CSS", due: iso(addDays(today, 2)), interval: 6, ease: 2.6, reviews: 3, created: at(D(14), 20) };

    // Finanzas: cuentas y gastos inventados
    o["finance/main"] = { accounts: [
        { id: "acc-a1", name: T("Banco A disponible", "Bank A checking"), inst: T("Banco A", "Bank A"), amount: 12000, rate: 0 },
        { id: "acc-a2", name: T("Banco A apartados", "Bank A savings pockets"), inst: T("Banco A", "Bank A"), amount: 25000, rate: 0 },
        { id: "acc-b1", name: T("Cuenta B ahorro", "Account B savings"), inst: T("Banco B", "Bank B"), amount: 18000, rate: 10, exempt: true },
        { id: "acc-c1", name: T("Cuenta C inversión", "Account C investment"), inst: T("Banco C", "Bank C"), amount: 8000, rate: 12, cap: 10000 },
        { id: "acc-ef", name: T("efectivo", "cash"), amount: 600, rate: "" }],
      expenses: [{ name: T("Renta de ejemplo", "Example rent"), amount: 5000, freq: "mensual" }, { name: T("Comida de ejemplo", "Example groceries"), amount: 900, freq: "semanal" },
        { name: T("Transporte de ejemplo", "Example transport"), amount: 250, freq: "semanal" }, { name: T("Celular de ejemplo", "Example phone plan"), amount: 300, freq: "mensual" }],
      incomes: [{ name: T("Trabajo de medio tiempo (ejemplo)", "Part-time job (example)"), amount: 3500, freq: "semanal", status: "seguro" }],
      moves: [], notes: T("Datos de demostración.", "Demo data."), updated: at(D(3), 21) };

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
