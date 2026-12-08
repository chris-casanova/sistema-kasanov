/* Sistema KASANOV · núcleo (M2.2, v69, 13 nov 2026; desde M3.1a, v70, también PIEZA() y N.manifiestos; desde M3.1b, v72, el registro de eventos; desde P28, v73-v75, el idioma) · el «motor» común de la app, en su propio archivo.
   Qué trae: utilidades de fechas y texto ($, esc, today, pretty…), avisos (toast, toastUndo), el estado S, los sensores (logErr,
   PERF, diagnóstico y avisos conocidos), el bus de eventos (BUS), las escrituras (save, del, putDoc, chains, PEND), el registro de
   piezas (pieza, PZ), la versión (APP_V), el redibujado diferido (soon), la tabla de pesos de los archivos (PESOS) y, desde v72,
   el registro de eventos (hecho, derivar, narrar, eventos: lo único que escribe events/) y, desde v73, el idioma (idioma, ponerIdioma,
   t, el traductor y el sensor «Textos sin traducir»; el catálogo vive en js/idioma/en.js).
   Regla de entrada: solo lo que usan 3 o más partes de la app y no es de ningún terreno (decisión del autor, 11 nov). Los bloques
   pasaron tal cual desde el index; lo único que cambió es que lo que el núcleo necesita de afuera lo pide por 6 ganchos (H):
   mm (la máscara de cifras, que sigue en el index con Finanzas), view (qué vista está abierta), render (redibujar todo),
   guardado (el destello de «guardado»), qncLoad (contadores de la Nota rápida) y la base de datos (usarDatos).
   Cómo embona: se carga después de js/adaptadores.js y antes de las piezas; publica window.KSN.nucleo (congelado). El script
   principal lo toma al arrancar (alias locales) y conecta los ganchos con enlazar(); las piezas lo leen directo.
   Si este archivo no carga, la app se detiene con un aviso que lo dice (sin núcleo no hay estado ni guardado). */
(function () {
"use strict";
const KSN = window.KSN = window.KSN || {};
/* ganchos: el núcleo no conoce a las piezas; el script principal le presta estas funciones al arrancar */
const H = { mm: s => String(s ?? ""), view: () => "", render: () => {}, guardado: () => {}, qncLoad: () => {} };
let db = null;   /* la base de datos la pone el arranque con usarDatos() */
/* PESOS: bytes de cada archivo publicado, que deja el Taller al publicar (respaldo de la tarjeta «Peso por archivo»
   cuando el visor no da el tamaño de cada archivo). La prueba humo69 comprueba que coincida con los archivos. */
const PESOS = {"index.html":1127767,"js/adaptadores.js":3999,"js/nucleo.js":36413,"js/piezas/listas.js":58335,"css/listas.css":7659,"js/piezas/rumbo.js":85260,"css/rumbo.css":8210,"js/piezas/cronica.js":13948,"css/cronica.css":4266,"js/idioma/en.js":166569};
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const parse=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ds(d)};
const today=()=>ds(new Date());
const monday=s=>{const d=parse(s);const w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return ds(d)};
const DOW=["lun","mar","mié","jue","vie","sáb","dom"];
const MON=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const pretty=s=>{const d=parse(s);return DOW[(d.getDay()+6)%7]+" "+d.getDate()+" "+MON[d.getMonth()]};
const short=(s,n)=>{s=String(s||"").replace(/\s+/g," ").trim();return s.length>n?s.slice(0,n-1)+"…":s};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const nowISO=()=>new Date().toISOString();
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
function isoWeek(s){const d=parse(s);const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const dn=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-dn);const y=new Date(Date.UTC(t.getUTCFullYear(),0,1));return t.getUTCFullYear()+"-W"+pad(Math.ceil(((t-y)/864e5+1)/7))}
function slug(s){return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"h"}
let toastT;function toast(m){const t=$("toast");t.textContent=H.mm(m);t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,3400)}
const S={lists:[],config:null,days:{},projects:[],cards:[],reviews:[],requests:[],changelog:[],missions:[],quests:{},inbox:[],skills:[],fin:null,decisions:[],forced:null,live:null,chats:{},dossiers:{},board:null,profile:null,signals:null,rumbo:null};
const ELOG={list:[],ses:Date.now().toString(36),t:null,prev:[],loaded:false,unseen:0,known:{},kp:{}};
const ERR_N={datos:"Datos",agentes:"Agentes",entreno:"Entreno",agenda:"Agenda",conectores:"Conectores",interfaz:"Interfaz",app:"App"};
function errMsg(e){if(e==null)return"sin detalle";if(typeof e==="string")return e;
  const m=e.message||e.msg||(e.reason&&(e.reason.message||e.reason))||"";const c=e.code||e.kind||e.name||"";
  return String(m||c||(()=>{try{return JSON.stringify(e)}catch(x){return String(e)}})()).slice(0,300)}
function logErr(area,where,e){try{
  const code=String((e&&(e.code||e.kind||e.name))||"").slice(0,40),msg=errMsg(e),at=new Date().toISOString();
  const x=ELOG.list.find(r=>r.area===area&&r.where===where&&r.msg===msg);
  if(x){x.n++;x.at=at}else{ELOG.list.unshift({at,area,where:String(where||"").slice(0,80),code,msg,n:1,ses:ELOG.ses});if(ELOG.list.length>60)ELOG.list.length=60}
  ELOG.unseen++;try{console.warn("[KASANOV]",area,where,e,e&&e.stack)}catch(x2){}
  clearTimeout(ELOG.t);ELOG.t=setTimeout(diagFlush,4000);
  if(H.view()==="diagnostico")soon()}catch(x3){}}
window.addEventListener("error",ev=>{logErr("app",(ev.filename?String(ev.filename).split("/").pop()+":"+ev.lineno:"script"),ev.error||ev.message)});
window.addEventListener("unhandledrejection",ev=>{const r=ev.reason;if(r&&(r.code==="cancelled"||r.name==="AbortError"))return;logErr("app","promesa sin atender",r)});
const BUS={h:{},on(ev,fn){(BUS.h[ev]=BUS.h[ev]||[]).push(fn);return()=>{BUS.h[ev]=(BUS.h[ev]||[]).filter(f=>f!==fn)}},emit(ev,d){(BUS.h[ev]||[]).slice().forEach(fn=>{try{fn(d)}catch(e){logErr("app","evento "+ev,e)}})}};
const PERF={t0:performance.now(),marks:{},rn:0,rsum:0,rmax:0,rlast:0,rview:{},slow:0,fr:{n:0,sum:0,max:0,t:0,fps:0},flushed:false};
function perfMark(k){if(PERF.marks[k]==null){PERF.marks[k]=Math.round(performance.now());if(k==="datos"&&!PERF.flushed)setTimeout(()=>{PERF.flushed=true;diagFlush()},20000)}}
function perfRender(v,ms){PERF.rn++;PERF.rsum+=ms;PERF.rlast=ms;if(ms>PERF.rmax)PERF.rmax=ms;if(ms>50)PERF.slow++;
  const o=PERF.rview[v]||(PERF.rview[v]={n:0,sum:0,max:0});o.n++;o.sum+=ms;if(ms>o.max)o.max=ms}
function perfFrame(ms,now){const f=PERF.fr;f.n++;f.sum+=ms;if(ms>f.max)f.max=ms;if(!f.t)f.t=now;if(now-f.t>=2000){f.fps=Math.round(f.n*1000/(now-f.t));f.last={avg:f.sum/f.n,max:f.max,fps:f.fps};f.n=0;f.sum=0;f.max=0;f.t=now}}
function perfSummary(){const o={};for(const k in PERF.rview){const v=PERF.rview[k];o[k]={n:v.n,avg:+(v.sum/v.n).toFixed(1),max:+v.max.toFixed(1)}}
  return{marks:PERF.marks,renders:PERF.rn,avg:PERF.rn?+(PERF.rsum/PERF.rn).toFixed(1):0,max:+PERF.rmax.toFixed(1),slow:PERF.slow,views:o,map:PERF.fr.last||null,ua:String(navigator.userAgent||"").slice(0,120)}}
function diagFlush(){if(!db||!ELOG.loaded)return;
  const all=ELOG.list.concat(ELOG.prev.filter(p=>!ELOG.list.some(r=>r.area===p.area&&r.where===p.where&&r.msg===p.msg&&r.ses===p.ses))).slice(0,60);
  try{const o={errors:all,known:ELOG.known,perf:perfSummary(),ses:ELOG.ses,updated:new Date().toISOString()};
    if(IDI.l==="en"&&IDI.miss.size){const e=idiomaEstado();if(e.faltan)o.sinTraducir={n:e.faltan,vistos:e.vistos,lista:e.lista.slice(0,40).map(x=>({k:x.k.slice(0,160),n:x.n})),at:o.updated}}   /* P28: el sensor, solo en inglés */
    db.doc("diag/main").set(o).catch(()=>{})}catch(e){}}
const KNOWN_N={gh_policy:"GitHub bloqueado por la política de tu organización",peso:"Un archivo de la app pasó su presupuesto de peso",eventos:"El registro de eventos de un día llegó a su tope de filas"};
function diagMigrate(errs,known){const k=Object.assign({},known||{}),keep=[],pol=[];
  (Array.isArray(errs)?errs:[]).forEach(r=>{if(r&&r.area==="conectores"&&r.where==="GitHub"&&(r.code==="blocked_by_policy"||r.code==="approval_required"))pol.push(r);else keep.push(r)});
  if(pol.length){const ses=new Set(pol.map(r=>r.ses)),ats=pol.map(r=>String(r.at||"")).filter(Boolean).sort(),x=k.gh_policy;
    k.gh_policy=x?Object.assign({},x,{first:[x.first,ats[0]].filter(Boolean).sort()[0]||"",last:[x.last,ats[ats.length-1]].filter(Boolean).sort().pop()||""})
      :{first:ats[0]||"",last:ats[ats.length-1]||"",n:ses.size,ses:"",code:pol[0].code||"blocked_by_policy",detail:String(pol[0].msg||"").slice(0,300)}}
  return{errors:keep,known:k,moved:pol.length}}
function knownNote(key,code,detail){try{ELOG.kp[key]={at:nowISO(),code:String(code||"").slice(0,40),detail:String(detail||"").slice(0,300)};if(ELOG.loaded)knownApply()}catch(e){}}
function knownApply(){const p=ELOG.kp;ELOG.kp={};let ch=false;
  for(const key in p){const v=p[key],x=ELOG.known[key];ch=true;
    if(!x)ELOG.known[key]={first:v.at,last:v.at,n:1,ses:ELOG.ses,code:v.code,detail:v.detail};
    else{x.last=v.at;x.code=v.code||x.code;x.detail=v.detail||x.detail;if(x.ses!==ELOG.ses){x.n=(x.n||0)+1;x.ses=ELOG.ses}}}
  if(ch){clearTimeout(ELOG.t);ELOG.t=setTimeout(diagFlush,4000);if(H.view()==="diagnostico")soon()}}
function diagLoad(){if(!db)return;db.doc("diag/main").get().then(s=>{const d=s&&s.exists?s.data():null,m=diagMigrate(d&&d.errors,d&&d.known);
    ELOG.known=m.known;ELOG.prev=m.errors.filter(r=>r&&r.ses!==ELOG.ses).slice(0,40);ELOG.loaded=true;
    const pend=Object.keys(ELOG.kp).length;knownApply();if(ELOG.list.length||m.moved||pend)diagFlush();if(H.view()==="diagnostico")soon()})
  .catch(e=>{ELOG.loaded=true;logErr("datos","leer diag/main",e)});H.qncLoad()}
document.addEventListener("visibilitychange",()=>{if(document.hidden&&(ELOG.list.length||PERF.marks.datos))diagFlush()});
const chains={};
function save(path,data){
  if(!db){toast("Sin conexión con la base de datos: los cambios no se guardan.");return Promise.resolve(false)}
  chains[path]=(chains[path]||Promise.resolve()).then(()=>db.doc(path).set(data)).then(()=>{evCuenta(path);try{H.guardado(path)}catch(e){}return true}).catch(e=>{
    logErr(pathArea(path),"guardar "+path,e);toast(e&&e.code==="quota_exceeded"?"Base de datos llena: borra tarjetas o proyectos viejos.":"No se pudo guardar ("+(e&&e.code||"error")+"). Revisa tu conexión.");return false});
  return chains[path];
}
const PEND={};
function putDoc(path,data){PEND[path]=(PEND[path]||0)+1;const i=path.indexOf("/"),c=path.slice(0,i),id=path.slice(i+1),cp=JSON.parse(JSON.stringify(data));
  if(c==="chats"||c==="dossiers")S[c][id]=cp;else if(path==="system/board")S.board=cp;else if(path==="profile/main")S.profile=cp;else if(path==="signals/github")S.signals=cp;else if(path==="rumbo/main")S.rumbo=cp;
  return save(path,data).finally(()=>{PEND[path]--})}
function snapMap(c,s){const o={};s.docs.forEach(d=>{o[d.id]=d.data()});for(const id in S[c])if(PEND[c+"/"+id]>0)o[id]=S[c][id];return o}
function del(path){if(!db)return;chains[path]=(chains[path]||Promise.resolve()).then(()=>db.doc(path).delete()).catch(e=>{logErr(pathArea(path),"borrar "+path,e);toast("No se pudo borrar.")})}
function pathArea(path){const c=String(path||"").split("/")[0];return c==="entreno"?"entreno":c==="agenda"?"agenda":c==="chats"||c==="dossiers"||c==="missions"?"agentes":"datos"}
const APP_V="v77";
function toastUndo(msg,fn){const t=$("toast");t.textContent="";const s=document.createElement("span");s.textContent=H.mm(msg);const b=document.createElement("button");b.type="button";b.className="btn";b.textContent="Deshacer";b.style.cssText="margin-left:12px;padding:4px 10px;min-height:0";b.onclick=()=>{t.hidden=true;fn()};t.append(s,b);t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,9000)}
const PZ={};
function pieza(id,archivo,K,sust){const f=window.KSN&&window.KSN.piezas&&window.KSN.piezas[id];
  if(typeof f==="function"){try{const r=f(K);PZ[id]={ok:true,off:false,archivo};return r}
    catch(e){logErr("app","pieza «"+id+"»: falló al arrancar",e);PZ[id]={ok:false,off:true,archivo,why:"falló al arrancar"};return sust()}}
  logErr("app","pieza «"+id+"»: no cargó",{code:"pieza_faltante",message:"No se cargó "+archivo+"; la app sigue sin esta pieza."});
  PZ[id]={ok:false,off:true,archivo,why:"no cargó"};return sust()}
/* M3.1a · manifiestos: la etiqueta de la caja de cada pieza (qué trae, qué datos son suyos, qué emite y escucha, con qué embona y
   cuánto puede pesar). Cada archivo de pieza llama a PIEZA() al cargar; el núcleo lo valida y lo guarda congelado en N.manifiestos.
   Un manifiesto mal hecho no tumba la app: queda en el registro de errores y la pieza sigue (solo no sale en el Mapa). */
const MANI={},MANI_FN={};   /* MANI_FN (M3.1b): las funciones del manifiesto (hechos y narrar), que la copia JSON no puede guardar */
const MANI_CAMPOS=["id","nombre","que","archivo","css","prefijo","posee","escribe","lee","emite","escucha","exporta","pesoMax","claves","hechos","narrar"];
function maniError(m){const e=[],str=x=>typeof x==="string"&&x.length>0,lst=x=>Array.isArray(x)&&x.every(str);
  if(!m||typeof m!=="object")return["no es un objeto"];
  Object.keys(m).forEach(k=>{if(!MANI_CAMPOS.includes(k))e.push("campo desconocido «"+k+"»")});
  if(!/^[a-z][a-z0-9-]*$/.test(String(m.id||"")))e.push("id inválido");
  if(!str(m.archivo)||!/^js\/.+\.js$/.test(m.archivo))e.push("archivo inválido");
  if(m.css!=null&&!(str(m.css)&&/^css\/.+\.css$/.test(m.css)))e.push("css inválido");
  ["nombre","que","prefijo"].forEach(k=>{if(m[k]!=null&&typeof m[k]!=="string")e.push(k+" debe ser texto")});
  if(!Array.isArray(m.posee)||!m.posee.every(p=>p&&str(p.col)&&(str(p.escritor)||lst(p.escritor)&&p.escritor.length)))e.push("posee: [{col, escritor}]");
  if(m.escribe!=null&&!(Array.isArray(m.escribe)&&m.escribe.every(p=>p&&str(p.col)&&lst(p.por)&&p.por.length)))e.push("escribe: [{col, por:[…]}]");
  ["lee","emite","escucha","exporta"].forEach(k=>{if(!lst(m[k]))e.push(k+": lista de textos")});
  if(!(typeof m.pesoMax==="number"&&m.pesoMax>0&&m.pesoMax<=1024))e.push("pesoMax en KB");
  /* M3.1b: claves = catálogo de hechos que deriva (rumbo:estado…); hechos(col, antes, despues) → [filas] y narrar(fila) → frase son funciones opcionales */
  if(m.claves!=null&&!(lst(m.claves)&&m.claves.every(k=>/^[a-z]+:[a-z_]+$/.test(k))))e.push("claves: lista de «terreno:hecho»");
  ["hechos","narrar"].forEach(k=>{if(m[k]!=null&&typeof m[k]!=="function")e.push(k+" debe ser una función")});
  if(m.hechos!=null&&!(m.claves&&m.claves.length))e.push("hechos pide claves");
  return e}
function maniFreeze(o){if(o&&typeof o==="object"){Object.values(o).forEach(maniFreeze);Object.freeze(o)}return o}
function PIEZA(m){const e=maniError(m),id=m&&m.id||"?";
  if(!e.length&&MANI[id])e.push("ya hay un manifiesto con ese id");
  if(e.length){logErr("app","manifiesto «"+id+"»",{code:"manifiesto",message:e.join("; ")});return null}
  MANI_FN[id]={hechos:typeof m.hechos==="function"?m.hechos:null,narrar:typeof m.narrar==="function"?m.narrar:null};
  return MANI[id]=maniFreeze(JSON.parse(JSON.stringify(m)))}
/* =================== M3.1b · REGISTRO DE EVENTOS (v72) ===================
   La memoria del sistema, como el registro de combate de un juego: nadie anota a mano «derroté al jefe»; el motor ve el antes y el
   después y lo escribe. Un documento por día, events/AAAA-MM-DD = {n, h:[filas], c:{colección:{hora:n}}, ca:{…}, updated}:
   · hechos finos (h): filas planas {t, k, g, by, id, v?, a?, s}, con forma de tabla desde el nacimiento. Las DERIVA la regla
     hechos(col, antes, despues) del manifiesto de cada pieza (CDC: captura de cambios), y la corre derivar() cuando el escritor
     único de la pieza guardó de verdad (nunca en uno que se revirtió). Solo ids, claves y cifras: nunca el texto de una nota,
     misión o paso; la frase la arma la pieza al leer, con narrar(fila) y sus datos vivos. Cada hecho también sale por el BUS («hecho»).
   · contadores del cuello: save() cuenta cada guardado que sí quedó por colección y por hora, sin detalle: la niebla del minimapa
     (no dice qué pasó, pero sí por dónde caminaste). En c, los que siguen a un toque o una tecla tuyos (EV_GESTO); en ca, los que la
     app hace sola (al abrir: patrono, agenda automática, avatar; o un agente que tarda): así «no tocaste Entreno» no se ensucia con
     lo que la app escribe por su cuenta. No cuentan events/ ni diag/.
   Solo el núcleo escribe events/: agrupa unos segundos (y al ocultar la página), lee el día y le suma lo nuevo. Tope de EV_MAX filas
   por día: lo que pase se cuenta en n pero no se guarda la fila, y deja el aviso conocido «eventos» una vez por día. Si guardar falla,
   la app sigue igual: queda logErr «datos» y lo pendiente vuelve a la fila para la siguiente escritura. */
const EV_MAX=400,EV_ESPERA=4000,EV_GESTO=15000,EV_FUERA=["events","diag"];
const EV={q:{},c:{},ca:{},vuelo:{},t:null,cadena:Promise.resolve(),aviso:{},n:0,guardadas:0,fallos:0,ult:"",err:"",gesto:0};
["pointerdown","keydown"].forEach(ev=>document.addEventListener(ev,()=>{EV.gesto=Date.now()},true));
const EV_RK=/^[a-z]+:[a-z_]+$/,EV_RA=/^[a-z0-9_-]{1,24}$/,EV_RID=/^[A-Za-z0-9_.:\/-]{1,60}$/,EV_RBY=/^[a-z][a-z0-9_-]{1,23}$/,EV_RT=/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
function evMal(k,why){logErr("datos","eventos: fila rechazada",{code:"evento",message:String(k||"?").slice(0,40)+" · "+why});return null}
/* hecho(fila): valida y encola una fila. g es el terreno (el id de la pieza), by quién lo hizo ("chris", "auto" o un guardián) */
function hecho(f){try{
  if(!f||typeof f!=="object")return evMal("","no es un objeto");
  if(!EV_RK.test(f.k||""))return evMal(f.k,"clave");if(!/^[a-z]+$/.test(f.g||""))return evMal(f.k,"terreno");
  const id=String(f.id==null?"":f.id);if(!EV_RID.test(id))return evMal(f.k,"id");
  const r={t:EV_RT.test(f.t||"")?f.t:nowISO(),k:f.k,g:f.g,by:EV_RBY.test(f.by||"")?f.by:"chris",id};
  if(f.v!=null){const v=Number(f.v);if(!isFinite(v))return evMal(f.k,"cifra");r.v=Math.round(v*100)/100}
  if(f.a!=null){if(!EV_RA.test(String(f.a)))return evMal(f.k,"valor");r.a=String(f.a)}
  r.s=ELOG.ses;const d=ds(new Date(r.t));(EV.q[d]=EV.q[d]||[]).push(r);EV.n++;evPronto();
  BUS.emit("hecho",r);return r}catch(e){logErr("datos","eventos: hecho",e);return null}}
/* la regla de hechos del manifiesto, sin anotar nada (pura: la usan derivar y las pruebas) */
function hechosDe(id,col,antes,despues){const f=MANI_FN[id]&&MANI_FN[id].hechos;if(typeof f!=="function")return[];
  const cp=x=>x==null?null:JSON.parse(JSON.stringify(x)),r=f(col,cp(antes),cp(despues));return Array.isArray(r)?r.filter(Boolean):[]}
/* derivar: lo llama el escritor único de la pieza DESPUÉS de un guardado que sí quedó; anota cada fila con g = la pieza */
function derivar(id,col,antes,despues){let filas;try{filas=hechosDe(id,col,antes,despues)}catch(e){logErr("datos","hechos de «"+id+"»",e);return 0}
  const cl=(MANI[id]&&MANI[id].claves)||[];let n=0;
  filas.forEach(r=>{if(!cl.includes(r.k)){evMal(r.k,"no está en las claves de «"+id+"»");return}if(hecho(Object.assign({},r,{g:id})))n++});return n}
/* narrar: la frase de una fila, armada por su pieza con sus datos vivos ("" si la pieza no está o no narra) */
function narrar(r){const f=r&&MANI_FN[r.g]&&MANI_FN[r.g].narrar;if(typeof f!=="function")return"";
  try{return String(f(r)||"").replace(/\s+/g," ").trim().slice(0,220)}catch(e){logErr("interfaz","narrar «"+(r&&r.g)+"»",e);return""}}
function evCuenta(path){try{const c=String(path||"").split("/")[0];if(!/^[a-z]+$/.test(c)||EV_FUERA.includes(c))return;
  const now=new Date(),d=ds(now),h=pad(now.getHours()),T=Date.now()-EV.gesto<=EV_GESTO?EV.c:EV.ca,x=T[d]=T[d]||{},y=x[c]=x[c]||{};y[h]=(y[h]||0)+1;evPronto()}catch(e){}}
function evPronto(){clearTimeout(EV.t);EV.t=setTimeout(eventosGuardar,EV_ESPERA)}
function evSuma(o,c){for(const k in c||{}){const y=o[k]=o[k]||{};for(const h in c[k])y[h]=(+y[h]||0)+(+c[k][h]||0)}return o}
function evYa(d){const x=ELOG.known.eventos;try{return!!(x&&x.last&&ds(new Date(x.last))===d)}catch(e){return false}}
function evUnir(cur,filas,cont,contA,d,avisar){const ok=cur&&typeof cur==="object",obj=x=>x&&typeof x==="object"?x:{};
  const o={n:ok?Math.max(0,+cur.n||0):0,h:ok&&Array.isArray(cur.h)?cur.h.slice():[],c:evSuma({},ok?obj(cur.c):{}),ca:evSuma({},ok?obj(cur.ca):{})};
  let fuera=0;(filas||[]).forEach(r=>{o.n++;if(o.h.length<EV_MAX)o.h.push(r);else fuera++});evSuma(o.c,cont);evSuma(o.ca,contA);
  if(fuera&&avisar&&!EV.aviso[d]){EV.aviso[d]=1;if(!evYa(d))knownNote("eventos","tope","El registro del "+d+" llegó a "+EV_MAX+" filas: las siguientes se cuentan en n, sin guardar su fila.")}
  o.updated=nowISO();return o}
/* guardar lo pendiente: por cada día, lee su documento y le suma lo nuevo (así no pisa lo que guardó otra sesión antes) */
function eventosGuardar(){clearTimeout(EV.t);EV.t=null;if(!db)return EV.cadena;
  const q=EV.q,c=EV.c,ca=EV.ca,dias=[...new Set(Object.keys(q).concat(Object.keys(c),Object.keys(ca)))].sort();if(!dias.length)return EV.cadena;EV.q={};EV.c={};EV.ca={};
  EV.cadena=EV.cadena.then(async()=>{for(const d of dias){EV.vuelo[d]={q:q[d]||[],c:c[d]||{},ca:ca[d]||{}};const ref=db.doc("events/"+d);
    try{const s=await ref.get();await ref.set(evUnir(s&&s.exists?s.data():null,q[d],c[d],ca[d],d,true));EV.guardadas++;EV.ult=nowISO()}
    catch(e){EV.fallos++;EV.err=errMsg(e).slice(0,120);
      EV.q[d]=(q[d]||[]).concat(EV.q[d]||[]).slice(0,EV_MAX);EV.c[d]=evSuma(EV.c[d]||{},c[d]);EV.ca[d]=evSuma(EV.ca[d]||{},ca[d]);
      logErr("datos","eventos: guardar events/"+d,e)}
    finally{delete EV.vuelo[d]}}}).catch(e=>logErr("datos","eventos",e));
  return EV.cadena}
/* leer un día: lo guardado más lo que aún está en camino o por guardar (null si no hay nada); falla si la base no responde */
async function eventos(d){const v=EV.vuelo[d]||{q:[],c:{},ca:{}},q=(v.q||[]).concat(EV.q[d]||[]),c=evSuma(evSuma({},v.c),EV.c[d]),ca=evSuma(evSuma({},v.ca),EV.ca[d]);
  let cur=null;if(db){const s=await db.doc("events/"+d).get();cur=s&&s.exists?s.data():null}
  if(!cur&&!q.length&&!Object.keys(c).length&&!Object.keys(ca).length)return null;
  return evUnir(cur,q,c,ca,d,false)}
function eventosEstado(){let p=0;for(const d in EV.q)p+=EV.q[d].length;
  return{n:EV.n,pendientes:p,guardadas:EV.guardadas,fallos:EV.fallos,ult:EV.ult,err:EV.err,tope:EV_MAX,gesto:EV_GESTO}}
document.addEventListener("visibilitychange",()=>{if(document.hidden)eventosGuardar()});
window.addEventListener("pagehide",()=>{eventosGuardar()});
/* =================== P28 · IDIOMA (v73): español e inglés con un interruptor ===================
   Cómo funciona, como los subtítulos de una película: la app se sigue «filmando» en español (el código no cambió sus textos) y,
   si eliges inglés, un traductor pone los subtítulos encima de lo que se ve. El catálogo vive en js/idioma/en.js (español → inglés,
   estilo gettext: el texto en español ES la clave). Así el español queda idéntico bit a bit y nada del diccionario llega a la base.
   · idioma(): "es" o "en". ponerIdioma(l): cambia, guarda la copia del dispositivo (kasanov:idioma) y repinta; la preferencia que
     sigue al usuario entre dispositivos es config/main.idioma (la escribe Configuración; aditiva, sin campo = español).
   · traductor: con "en", un observador del DOM traduce cada texto visible y los atributos placeholder, title y aria-label al
     aparecer. Busca en este orden: la frase exacta; la frase con sus fechas ({t}) y números ({n}) apartados; los patrones con
     huecos ({x} se copia tal cual —tu contenido—, {r} y {t} se traducen, {n} es un número); y si trae « · », cada tramo por separado.
     Lo que no está en el catálogo se queda en español (nunca un hueco). Nunca toca lo que escribes (textarea, contenido editable) ni [data-sin-t]; del textarea sí traduce su ejemplo gris (P28e).
     Recuerda el original de cada texto: volver a español lo restaura sin recargar.
   · t(texto, datos): lo mismo para el código (avisos del navegador, título); con "es" devuelve el texto tal cual.
   · sensor «Textos sin traducir»: cuenta lo que se vio en pantalla con pinta de español y no está en el catálogo; al leerlo
     (idiomaEstado) quita lo que es contenido tuyo (aparece tal cual en tus datos). Se guarda en diag/main.sinTraducir solo con "en". */
const IDI={l:"es",cat:null,ex:null,pat:null,orig:new WeakMap(),oa:new WeakMap(),mo:null,cache:new Map(),miss:new Map(),ok:0,falta:0,err:""};
try{if(localStorage.getItem("kasanov:idioma")==="en")IDI.l="en"}catch(e){}
const IDI_NUM=/[-+]?\$?\d[\d,]*(?:\.\d+)?/g;
const IDI_DOW={lun:"Mon",mar:"Tue","mié":"Wed",jue:"Thu",vie:"Fri","sáb":"Sat",dom:"Sun"},IDI_MON={ene:"Jan",feb:"Feb",mar:"Mar",abr:"Apr",may:"May",jun:"Jun",jul:"Jul",ago:"Aug",sep:"Sep",oct:"Oct",nov:"Nov",dic:"Dec"};
const IDI_FECHA=/(?:\b(lun|mar|mié|jue|vie|sáb|dom) )?\b(\d{1,2}) (ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\b(?: (\d{4}))?/g;
const IDI_ES=/[áéíóúñ¿¡]|\b(?:de|la|el|los|las|del|que|con|por|para|sin|hoy|ayer|una?|tus?|más|aún|ya|se|al|es|y|o|días?|semana|nivel|meses|mes|anual|tasa|gastos?|fijos?|ingresos?|ahorro|neto|semanas|minutos|horas|sesión|sesiones|series|pendientes?|tarjetas?|notas?|veces|ej|bloque|libre)\b/i;
const IDI_SKIP="script,style,textarea,[contenteditable],[data-sin-t],code,pre",IDI_SKIP_A=IDI_SKIP.replace("textarea,","");   /* P28e: un textarea guarda lo que escribes, pero su ejemplo gris (placeholder) y su título sí se traducen */
const idiNorm=s=>String(s??"").replace(/\s+/g," ").trim();
function idiFecha(m,dw,d,mo,y){return(dw?IDI_DOW[dw]+" ":"")+IDI_MON[mo]+" "+d+(y?", "+y:"")}
function idiCat(){if(IDI.cat)return IDI.cat;const d=window.KSN&&KSN.idiomas&&KSN.idiomas.en;if(!d||!d.t){IDI.err="no cargó js/idioma/en.js";return null}
  const ex=new Map(),pat=[],reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  for(const k in d.t){const v=d.t[k];if(typeof v!=="string")continue;const kn=idiNorm(k);
    if(!/\{[xr]\}/.test(kn)){ex.set(kn,v);continue}
    const toks=[],src=reEsc(kn).replace(/\\\{([xrtn])\\\}/g,(m,c)=>{toks.push(c);return c==="n"?"([-+]?\\$?\\d[\\d,]*(?:\\.\\d+)?)":"(.+?)"});
    pat.push({re:new RegExp("^"+src+"$"),toks,v,lit:kn.replace(/\{[xrtn]\}/g,"").length})}
  pat.sort((a,b)=>b.lit-a.lit);IDI.ex=ex;IDI.pat=pat;return IDI.cat=d}
function idiLlenar(v,slots){const c={n:0,t:0,x:0,r:0};return v.replace(/\{([xrtn])\}/g,(m,k)=>{const a=slots[k]||[],i=c[k]++;return i<a.length?a[i]:m})}
function idiTexto(s){if(/\S\s*\n\s*\S/.test(String(s??""))){const ls=String(s).split("\n"),tr=ls.map(l=>l.trim()?idiTexto(l):null);return tr.some(x=>x!=null)?ls.map((l,i)=>tr[i]??l).join("\n"):null}   /* P28c: un texto de varias líneas (respuestas locales) se traduce línea por línea */
  const k=idiNorm(s);if(k.length<2)return null;if(IDI.cache.has(k))return IDI.cache.get(k);if(!idiCat())return null;
  let r=IDI.ex.get(k);
  if(r==null){const t=[],n=[];let kk=k.replace(IDI_FECHA,(...a)=>{t.push(idiFecha(...a));return"{t}"});kk=kk.replace(IDI_NUM,m=>{n.push(m);return"{n}"});
    if(kk!==k){if(kk==="{t}")r=t[0];else{const v=IDI.ex.get(kk);if(v!=null)r=idiLlenar(v,{t,n})}}}
  if(r==null)for(const p of IDI.pat){const m=p.re.exec(k);if(!m)continue;const sl={x:[],t:[],n:[],r:[]};
    p.toks.forEach((c,i)=>{const g=m[i+1];sl[c].push(c==="t"||c==="r"?idiHueco(g):g)});r=idiLlenar(p.v,sl);break}
  if(r==null&&k.includes(" · ")){const ps=k.split(" · "),tp=ps.map(x=>idiTexto(x));if(tp.some(x=>x!=null))r=ps.map((x,i)=>tp[i]??x).join(" · ")}
  if(IDI.cache.size>6000)IDI.cache.clear();IDI.cache.set(k,r??null);return r??null}
/* P28e: un tramo {r} o {t} que no está entero en el catálogo se intenta como lista («Heracles, Moneta, Jano»); si aun así no está, se queda
   como venía y el sensor lo anota (antes la frase contaba como traducida aunque el tramo siguiera en español) */
function idiHueco(g){let r=idiTexto(g);if(r==null&&g.includes(", ")){const ps=g.split(", "),tp=ps.map(x=>idiTexto(x));if(tp.some(x=>x!=null))r=ps.map((x,i)=>tp[i]??x).join(", ")}
  if(r==null)idiFalta(g);return r??g}
function idiFalta(s){if(!IDI_ES.test(s))return;const k=idiNorm(s).replace(IDI_FECHA,"{t}").replace(IDI_NUM,"{n}");if(k.length<2||!/[a-záéíóúñ]{2}/i.test(k))return;
  IDI.falta++;const x=IDI.miss.get(k);if(x){x.n++;return}if(IDI.miss.size<400)IDI.miss.set(k,{n:1,ej:idiNorm(s).slice(0,160)})}
function idiSalta(el,a){try{return!el||!!el.closest(a?IDI_SKIP_A:IDI_SKIP)}catch(e){return true}}
function idiNodo(n){const s=n.nodeValue;if(!s||s.length<2||!/[A-Za-zÁ-ú¿¡]/.test(s))return;const o=IDI.orig.get(n);if(o&&o.en===s)return;
  if(idiSalta(n.parentElement))return;const r=idiTexto(s);
  if(r==null){idiFalta(s);return}
  const out=s.match(/^\s*/)[0]+r+s.match(/\s*$/)[0];IDI.ok++;if(out!==s){IDI.orig.set(n,{es:s,en:out});n.nodeValue=out}}
const IDI_ATR=["placeholder","title","aria-label"];
function idiAtr(el,a){const s=el.getAttribute(a);if(!s)return;const m=IDI.oa.get(el)||{};if(m[a]&&m[a].en===s)return;
  const r=idiTexto(s);if(r==null){idiFalta(s);return}if(r!==s){m[a]={es:s,en:r};IDI.oa.set(el,m);el.setAttribute(a,r)}}
function idiArbol(root){if(!root)return;if(root.nodeType===3){idiNodo(root);return}if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1){if(!idiSalta(root,1))IDI_ATR.forEach(a=>{if(root.hasAttribute(a))idiAtr(root,a)});if(idiSalta(root))return}
  const w=document.createTreeWalker(root,5);let x;while((x=w.nextNode())){if(x.nodeType===3)idiNodo(x);else if(x.attributes&&x.attributes.length)for(const a of IDI_ATR)if(x.hasAttribute(a)&&!idiSalta(x,1))idiAtr(x,a)}}
function idiObservar(on){if(IDI.mo){IDI.mo.disconnect();IDI.mo=null}if(!on||!document.body)return;
  IDI.mo=new MutationObserver(ms=>{try{for(const m of ms){if(m.type==="characterData")idiNodo(m.target);else if(m.type==="attributes"){if(!idiSalta(m.target,1))idiAtr(m.target,m.attributeName)}else m.addedNodes.forEach(idiArbol)}}catch(e){logErr("interfaz","traductor",e)}});
  IDI.mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:IDI_ATR})}
function idiRestaurar(){const w=document.createTreeWalker(document.body,5);let x;
  while((x=w.nextNode())){if(x.nodeType===3){const o=IDI.orig.get(x);if(o&&x.nodeValue===o.en)x.nodeValue=o.es;IDI.orig.delete(x)}
    else{const m=IDI.oa.get(x);if(m){for(const a in m)if(x.getAttribute(a)===m[a].en)x.setAttribute(a,m[a].es);IDI.oa.delete(x)}}}}
function idiAplicar(){try{document.documentElement.lang=IDI.l;if(IDI.l==="en"){idiArbol(document.body);idiObservar(true)}else{idiObservar(false);idiRestaurar()}}catch(e){logErr("interfaz","idioma: aplicar",e)}}
function idioma(){return IDI.l}
function ponerIdioma(l){l=l==="en"?"en":"es";if(l===IDI.l)return false;IDI.l=l;IDI.cache.clear();try{localStorage.setItem("kasanov:idioma",l)}catch(e){}
  idiAplicar();BUS.emit("idioma",l);soon();return true}
function t(s,d){let r=String(s??"");if(IDI.l==="en"){const x=idiTexto(r);if(x!=null)r=x}return d?r.replace(/\{(\w+)\}/g,(m,k)=>k in d?String(d[k]):m):r}
/* P28c · las respuestas de Claude en el idioma elegido: una línea al final de cada prompt (sin costo extra), solo con "en".
   Los formatos fijos (claves del JSON, veredictos, estados, códigos) y los nombres que el usuario escribió no se traducen: los lee el código. */
const IDI_PROMPT="IDIOMA DE LA RESPUESTA: inglés (en-US). Escribe en inglés todo el texto que va a leer el usuario (hallazgos, estados, acciones, resúmenes, frases, preguntas). NO traduzcas: las claves del JSON ni los valores fijos que el formato pide tal cual (veredictos como «Alineada», «Dispersa», «Desvío», «Sí», «No», «Depende», «Esperar»; estados, tipos, códigos e ids), ni los nombres que escribió el usuario (hábitos, misiones, pasos, cuentas, listas). Los dioses, con su nombre en inglés: Odin, Athena, Janus, Heracles, Moneta, Hephaestus.";
function idiomaPrompt(p){if(IDI.l!=="en")return p;try{if(typeof p==="string")return p+"\n\n"+IDI_PROMPT;
  if(Array.isArray(p)){const q=p.slice();for(let i=q.length-1;i>=0;i--)if(q[i]&&q[i].role==="user"&&typeof q[i].content==="string"){q[i]=Object.assign({},q[i],{content:q[i].content+"\n\n"+IDI_PROMPT});break}return q}}catch(e){logErr("agentes","idioma: prompt",e)}return p}
/* lo que ves en pantalla pero el navegador pinta por fuera del DOM: confirmar, preguntar y avisar */
["confirm","prompt","alert"].forEach(f=>{const o=window[f];if(typeof o!=="function")return;window[f]=function(m,...a){return o.call(window,IDI.l==="en"?t(m):m,...a)}});
/* idiomaEstado: el sensor. Sin el contenido del usuario: se quita lo que aparece tal cual en sus datos (S) */
function idiomaEstado(){let datos="";try{datos=JSON.stringify(S)}catch(e){}
  const lista=[...IDI.miss.entries()].filter(([k,v])=>!(datos&&datos.includes(JSON.stringify(v.ej).slice(1,-1)))).map(([k,v])=>({k,n:v.n,ej:v.ej})).sort((a,b)=>b.n-a.n);
  const c=idiCat();return{idioma:IDI.l,catalogo:c?IDI.ex.size+IDI.pat.length:0,error:IDI.err,traducidos:IDI.ok,vistos:IDI.falta,faltan:lista.length,lista}}
/* la tarjeta «Idioma · textos sin traducir» de Diagnóstico: la cara del sensor (el index solo le presta el lugar, #dg-idi) */
function idiHTML(){const E=idiomaEstado(),en=E.idioma==="en",top=E.lista.slice(0,15);
  return `<div class="row between"><h2>Idioma · textos sin traducir</h2><span class="chip${E.error?" bad":en?(E.faltan?" warn":" ok"):""}" data-sin-t>${E.error?"sin catálogo":en?(E.faltan?E.faltan+" sin traducir":"todo traducido"):"Español"}</span></div>
    <p class="hint">${E.error?esc("El catálogo de inglés no está disponible ("+E.error+"): la app sigue en español."):en?`En esta sesión se tradujeron ${E.traducidos} textos con un catálogo de ${E.catalogo} frases. Abajo, lo que se vio en pantalla en español y aún no está en el catálogo (sin contar lo que tú escribiste): pégalo en el Taller para completarlo.`:`La app está en español. Al cambiar a inglés (Sistema → Idioma), aquí se cuenta lo que aún no tiene traducción. Catálogo: ${E.catalogo} frases.`}</p>
    ${en&&top.length?`<ul class="erl">${top.map(x=>`<li class="er"><b class="er-n num">×${x.n}</b><span class="er-m" data-sin-t>${esc(x.ej)}</span></li>`).join("")}</ul>`:""}
    ${en&&E.faltan?`<div class="row"><button class="btn" type="button" data-idic>Copiar la lista para el Taller</button><span class="savestate" id="idi-st" aria-live="polite"></span></div>`:""}`}
function idiomaPintar(el){if(!el)return;const h=idiHTML();if(el.__h!==h){el.innerHTML=h;el.__h=h}
  if(!el.__idi){el.__idi=1;el.addEventListener("click",e=>{if(!e.target.closest("[data-idic]"))return;const E=idiomaEstado(),st=el.querySelector("#idi-st"),txt="TEXTOS SIN TRADUCIR · "+APP_V+" · "+E.faltan+"\n"+E.lista.map(x=>x.n+" · "+x.k+(x.ej!==x.k?" · ej.: "+x.ej:"")).join("\n");
    try{navigator.clipboard.writeText(txt).then(()=>{if(st)st.textContent="Copiado"},()=>{if(st)st.textContent="No se pudo copiar"})}catch(x){if(st)st.textContent="No se pudo copiar"}})}}
if(IDI.l==="en"&&document.body){document.documentElement.lang="en";idiArbol(document.body);idiObservar(true)}
let rT;function soon(){clearTimeout(rT);rT=setTimeout(()=>H.render(),60)}
KSN.nucleo = Object.freeze({ $, esc, pad, ds, parse, addDays, today, monday, DOW, MON, pretty, short, sleep, nowISO, reduced, isoWeek, slug, toast, toastUndo, S, ELOG, ERR_N, errMsg, logErr, BUS, PERF, perfMark, perfRender, perfFrame, perfSummary, diagFlush, KNOWN_N, diagMigrate, knownNote, knownApply, diagLoad, chains, save, PEND, putDoc, snapMap, del, pathArea, PZ, pieza, PIEZA, APP_V, soon, PESOS,
  hecho, derivar, hechosDe, narrar, eventos, eventosGuardar, eventosEstado, EV_MAX,
  idioma, ponerIdioma, t, idiomaEstado, idiomaPintar, idiomaPrompt, traducir: el => { if (IDI.l === "en") idiArbol(el || document.body) },
  get manifiestos() { return Object.freeze(Object.assign({}, MANI)) },
  enlazar(o) { for (const k in o) if (typeof o[k] === "function" && k in H) H[k] = o[k] },
  usarDatos(x) { db = x || null }, datos: () => db, ganchos: () => Object.keys(H) });
})();
