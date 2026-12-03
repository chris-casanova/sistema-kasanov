/* Sistema KASANOV · adaptadores (los enchufes) · M2.1, v63 (10 nov 2026)
   La ÚNICA parte de la app que sabe que corre como artifact de Claude: nada más llama a window.claude.use
   (la prueba humo63 lo comprueba). Cada enchufe es un envoltorio delgado sobre la capacidad de hoy, con el mismo
   comportamiento; el día de montar la app fuera de Claude se reescribe este archivo y ninguna pieza cambia (plano, 4.1).
   Se carga antes que todo; si falta, la app se detiene con un mensaje que lo dice. Cada enchufe resuelve su capacidad
   al llamarse (la plataforma ya memoriza use()) y devuelve null si esta vista no la tiene: quien lo llama decide qué hacer.

   Contrato (window.KSN.ad):
   datos()       → Promise<Datos|null>  Datos = {doc(ruta), collection(ruta)} con la forma de hoy:
                   doc: get, set, update, delete, onSnapshot, collection · colección: where, orderBy, limit, get, onSnapshot, doc, add.
                   RAIZ es el prefijo de todas las rutas: hoy "", para varios usuarios después (plano 8.1, punto 5).
   ia()          → Promise<IA|null>     IA = {json(prompt, opciones), limits()}. El contador de uso (useWrap) sigue en el núcleo.
   conectores()  → Promise<Con|null>    Con = {callTool(servidor, herramienta, entrada, opciones)}.
   permiso(clave)→ Promise<"granted"|"denied"|"prompt">  estado del permiso de un conector ("mcp:<servidor>"); sin dato, "prompt".
   identidad()   → Promise<Yo|null>     Yo = {id(), can(accion), canEdit(), isOwner()}; hoy nadie lo usa (llega con M7).
   descargas()   → Promise<Des|null>    Des = {save({filename, data})}; el visor pide confirmar. Lo usan el Respaldo y el .ics de la Agenda.
   «Lugar y reloj» no está aquí: es configuración (M7). */
(function () {
"use strict";
const KSN = window.KSN = window.KSN || {};
const RAIZ = "";
const ruta = r => RAIZ ? RAIZ + "/" + r : r;
async function cap(nombre) {
  try { return window.claude && typeof window.claude.use === "function" ? await window.claude.use(nombre) : null }
  catch (e) { return null }
}
/* datos: envoltorios con la misma forma que la capacidad db; las lecturas devuelven las instantáneas tal cual */
function envDoc(r) {
  return { id: r.id, path: r.path,
    get: (...a) => r.get(...a), set: (...a) => r.set(...a), update: (...a) => r.update(...a), delete: (...a) => r.delete(...a),
    onSnapshot: (...a) => r.onSnapshot(...a), collection: c => envCol(r.collection(c)) };
}
function envQ(q) {
  return { where: (...a) => envQ(q.where(...a)), orderBy: (...a) => envQ(q.orderBy(...a)), limit: (...a) => envQ(q.limit(...a)),
    get: (...a) => q.get(...a), onSnapshot: (...a) => q.onSnapshot(...a) };
}
function envCol(c) {
  const o = envQ(c); o.path = c.path;
  o.doc = (...a) => envDoc(c.doc(...a));
  o.add = d => c.add(d).then(envDoc);
  return o;
}
async function datos() {
  const db = await cap("db"); if (!db) return null;
  return { doc: r => envDoc(db.doc(ruta(r))), collection: r => envCol(db.collection(ruta(r))) };
}
async function ia() {
  const s = await cap("sample"); if (!s) return null;
  return { json: (...a) => s.json(...a), limits: (...a) => s.limits ? s.limits(...a) : Promise.reject({ code: "unsupported" }) };
}
async function conectores() {
  const m = await cap("mcp"); if (!m) return null;
  return { callTool: (...a) => m.callTool(...a) };
}
async function permiso(clave) {
  try { const P = await cap("permissions"); return P ? await P.state(clave) : "prompt" } catch (e) { return "prompt" }
}
async function identidad() {
  const u = await cap("user"); if (!u) return null;
  const f = n => (...a) => typeof u[n] === "function" ? u[n](...a) : Promise.resolve(null);
  return { id: f("id"), can: f("can"), canEdit: f("canEdit"), isOwner: f("isOwner") };
}
async function descargas() {
  const d = await cap("downloads"); if (!d) return null;
  return { save: (...a) => d.save(...a) };
}
KSN.ad = Object.freeze({ datos, ia, conectores, permiso, identidad, descargas, RAIZ, version: 1 });
})();
