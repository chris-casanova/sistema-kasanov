/* Sistema KASANOV · pieza Rumbo (P16, v59 a v61) · archivo propio desde M3.1a (v70, 17 nov 2026).
   Qué es: las misiones de Jano (estados, pasos, pulso, XP de pasos), el Umbral, la meta, los capítulos con reliquias y las decisiones.
   Cómo embona: este archivo se carga después del núcleo y de Listas, y antes del script principal. Al cargar declara su manifiesto
   (PIEZA: la etiqueta de la caja: qué trae, qué datos son suyos y con qué embona) y registra su fábrica en window.KSN.piezas.rumbo.
   El registro de piezas del núcleo (pieza()) la llama en el mismo punto del arranque donde vivía el bloque.
   Lo común lo toma directo de window.KSN.nucleo; K solo trae lo que es de otras partes del index. Lo que cambia de valor se lee en vivo
   por K (VIEW, sample, sampleOff, callJson; RKC y pEdit también se escriben): es lo único que cambió en el bloque (VIEW → K.VIEW, etc.).
   umNorm y UM_STOP se quedaron en el index (los usa también la bitácora por pasos) y llegan por K.
   Exporta a los de afuera: rmStepXP (XP de pasos, lo suma xpTotal), rmChipHTML (chips del kanban), renderRumbo (la vista),
   rmResumen (desde v71, P27: el mapa de Jano en las misiones del Nexo, solo lectura) y prueba (lo que el gancho window.__p16 necesita).
   Desde v72 (M3.1b) su manifiesto declara también sus hechos: claves (el catálogo), hechos (la regla pura que compara el antes y el
   después de un guardado: CDC) y narrar (la frase de cada fila, armada con los datos vivos). Sus escritores únicos (rmPut, rumboPut
   y el alta de «+ Nueva misión») piden al núcleo derivar los hechos después de un guardado que sí quedó, y también tras su Deshacer. Si este archivo no carga, la app abre igual: la pestaña Rumbo dice «no disponible»,
   el kanban no pinta chips, rmStepXP da 0 y el avatar no escribe rango mientras tanto. */
(function () {
"use strict";
const KSN = window.KSN = window.KSN || {}; KSN.piezas = KSN.piezas || {};
/* manifiesto (M3.1a): lo valida y lo guarda el núcleo en N.manifiestos; de aquí sale el «Mapa de piezas» y el códice */
if (KSN.nucleo && typeof KSN.nucleo.PIEZA === "function") KSN.nucleo.PIEZA({
  id: "rumbo", nombre: "Rumbo",
  que: "Las misiones de Jano: estados, pasos, pulso, Umbral, meta, capítulos con reliquias y decisiones. Las misiones SON los proyectos (projects/, con campos aditivos); capítulos, horas y decisiones viven en rumbo/main.",
  archivo: "js/piezas/rumbo.js", css: "css/rumbo.css", prefijo: "rm-",
  posee: [{ col: "rumbo/main", escritor: "rumboPut" }, { col: "projects/ (desde Rumbo)", escritor: ["rmPut", "submit#rm-body"] }],
  escribe: [{ col: "changelog/", por: ["rmOp", "rmTakeGo", "rmGoalSave", "rmCapOp"] }, { col: "config/main", por: ["rmGoalSave"] }, { col: "profile/main", por: ["rmGoalSave"] }],
  lee: ["perfil (profOf, putProfile, BASEP)", "config/main (la meta)", "ritual (logOf, LF: bitácora de 14 días)", "habilidades (S.skills)", "proyectos (AREAS, ACOL, areaOf)",
        "avatares (RKC y rankCeremonyClose: ceremonia de capítulo)", "escena (portrait, spark, MYTH)", "ia (callJson, tipo «rumbo»)", "navegación (show, VIEW)", "texto (umNorm, UM_STOP)", "máscara de cifras (T)"],
  emite: [], escucha: [],
  exporta: ["rmStepXP", "rmChipHTML", "renderRumbo", "rmResumen", "prueba"],
  pesoMax: 150,
  /* M3.1b · hechos (v72): catálogo, regla pura (antes → después = filas) y frase. Solo ids, claves y cifras; nunca el texto */
  claves: ["rumbo:estado", "rumbo:paso", "rumbo:capitulo", "rumbo:decision", "rumbo:umbral", "rumbo:horas"],
  hechos: function (col, a, b) {
    const o = [], st = p => { if (!p) return ""; if ((p.status || "idea") === "done") return "done"; const m = p.ms; return m === "main" || m === "par" || m === "pause" || m === "drop" ? m : "avail" },
      pasos = p => Array.isArray(p && p.steps) ? p.steps.filter(s => s && s.id) : [], num = x => { const n = Number(x); return isFinite(n) && n > 0 ? n : 0 },
      ver = v => /^(al|di|de)$/.test(v) ? v : "x";
    if (col === "projects") {
      if (!b || !b.id) return o; const id = String(b.id), sa = st(a), sb = st(b);
      if (!a) o.push({ k: "rumbo:estado", id, a: "add" }); else if (sa !== sb) o.push({ k: "rumbo:estado", id, a: sa === "done" ? "reopen" : sb });
      const pa = new Map(pasos(a).map(s => [s.id, s])), pb = new Set();
      pasos(b).forEach(s => { pb.add(s.id); const x = pa.get(s.id), sid = id + "/" + s.id;
        if (!x) o.push(Object.assign({ k: "rumbo:paso", id: sid, a: "add" }, s.by === "jano" ? { by: "jano" } : {}));
        else if (!!x.done !== !!s.done) o.push({ k: "rumbo:paso", id: sid, a: s.done ? "done" : "undone" });
        else if (x.t !== s.t) o.push({ k: "rumbo:paso", id: sid, a: "edit" }) });
      pasos(a).forEach(s => { if (!pb.has(s.id)) o.push({ k: "rumbo:paso", id: id + "/" + s.id, a: "del" }) });
      if (((a && a.cap) || "") !== (b.cap || "")) o.push({ k: "rumbo:capitulo", id, a: b.cap ? "asigna" : "suelta" });
      const ua = a && a.um, ub = b.um; if (ub && ub.how === "igual" && (!ua || ua.how !== "igual" || ua.at !== ub.at)) o.push({ k: "rumbo:umbral", id, a: ver(ub.v) });
      if (num(a && a.hrs) !== num(b.hrs)) o.push({ k: "rumbo:horas", id, v: num(b.hrs) });
      return o }
    if (col === "rumbo") {
      a = a || {}; b = b || {}; if (num(a.hw) !== num(b.hw)) o.push({ k: "rumbo:horas", id: "presupuesto", v: num(b.hw) });
      const lst = (d, k) => (Array.isArray(d[k]) ? d[k] : []).filter(x => x && x.id), ca = new Map(lst(a, "chs").map(c => [c.id, c])), cb = new Set();
      lst(b, "chs").forEach(c => { cb.add(c.id); const x = ca.get(c.id);
        if (!x) o.push({ k: "rumbo:capitulo", id: c.id, a: "add" }); else if (!x.done && c.done) o.push({ k: "rumbo:capitulo", id: c.id, a: "close" });
        else if (x.done && !c.done) o.push({ k: "rumbo:capitulo", id: c.id, a: "reopen" }); else if (x.name !== c.name || x.aim !== c.aim) o.push({ k: "rumbo:capitulo", id: c.id, a: "edit" }) });
      ca.forEach((c, cid) => { if (!cb.has(cid)) o.push({ k: "rumbo:capitulo", id: cid, a: "del" }) });
      const da = new Set(lst(a, "dec").map(d => d.id)), dbb = new Set();
      lst(b, "dec").forEach(d => { dbb.add(d.id); if (!da.has(d.id)) o.push(Object.assign({ k: "rumbo:decision", id: d.id, a: ver(d.v) }, num(d.h) ? { v: num(d.h) } : {})) });
      da.forEach(id => { if (!dbb.has(id)) o.push({ k: "rumbo:decision", id, a: "del" }) });
      return o }
    return o },
  narrar: function (r) {
    const N = window.KSN.nucleo, S = N.S, sh = N.short, V = window.KSN.rumboVivo || {}, P = id => (S.projects || []).find(x => x.id === id),
      ti = id => { const p = P(id); return p ? "«" + sh(p.title, 48) + "»" : "una misión que ya no está" }, doc = S.rumbo || {},
      ch = id => (Array.isArray(doc.chs) ? doc.chs : []).find(c => c.id === id), dc = id => (Array.isArray(doc.dec) ? doc.dec : []).find(d => d.id === id),
      f = x => String(Math.round((+x || 0) * 10) / 10).replace(/\.0$/, ""), um = v => (V.umbral && V.umbral(v)) || v, a = r.a;
    if (r.k === "rumbo:estado") return ({ add: "Nueva misión: " + ti(r.id), main: ti(r.id) + " es tu misión principal", par: ti(r.id) + " va en paralelo", avail: ti(r.id) + " quedó disponible",
      pause: ti(r.id) + " quedó en pausa", drop: "Abandonaste " + ti(r.id), done: "Completaste " + ti(r.id), reopen: "Reabriste " + ti(r.id) })[a] || "";
    if (r.k === "rumbo:paso") { const [pid, sid] = String(r.id).split("/"), p = P(pid), s = p && Array.isArray(p.steps) ? p.steps.find(x => x.id === sid) : null, ps = s ? "«" + sh(s.t, 60) + "»" : "un paso";
      return ({ add: (r.by === "jano" ? "Agregaste un paso de Jano: " : "Nuevo paso: ") + ps + " en " + ti(pid), done: "Cumpliste " + ps + " de " + ti(pid), undone: "Desmarcaste " + ps + " de " + ti(pid),
        edit: "Editaste " + ps + " de " + ti(pid), del: "Quitaste un paso de " + ti(pid) })[a] || "" }
    if (r.k === "rumbo:capitulo") {
      if (a === "asigna") { const p = P(r.id), c = p && ch(p.cap); return ti(r.id) + " entró al capítulo " + (c ? "«" + sh(c.name, 40) + "»" : "de su campaña") }
      if (a === "suelta") return ti(r.id) + " salió de su capítulo";
      const c = ch(r.id), cn = c ? "«" + sh(c.name, 40) + "»" : "un capítulo", rel = c && c.relic && V.reliquia ? V.reliquia(c.relic) : "";
      return ({ add: "Abriste el capítulo " + cn, close: "Cerraste el capítulo " + cn + (rel ? " · reliquia: " + rel : ""), reopen: "Reabriste el capítulo " + cn, edit: "Editaste el capítulo " + cn, del: "Quitaste un capítulo" })[a] || "" }
    if (r.k === "rumbo:decision") { if (a === "del") return "Quitaste una decisión del Umbral"; const d = dc(r.id); return "Decisión al Umbral" + (d ? ": «" + sh(d.t, 60) + "»" : "") + " → " + um(a) }
    if (r.k === "rumbo:umbral") return "Tomaste " + ti(r.id) + " aunque el Umbral dijo " + um(a);
    if (r.k === "rumbo:horas") return r.id === "presupuesto" ? "Tu presupuesto para misiones quedó en " + f(r.v) + " h/sem" : ti(r.id) + (r.v ? ": " + f(r.v) + " h/sem" : ": sin horas por semana");
    return "" }
});
KSN.piezas.rumbo = function (K) {
"use strict";
const {$,esc,today,ds,short,pretty,addDays,nowISO,reduced,toast,toastUndo,S,logErr,save,del,putDoc,soon} = window.KSN.nucleo;
const {T,MYTH,show,LF,logOf,portrait,spark,errCopy,overlap,profOf,BASEP,putProfile,rankCeremonyClose,AREAS,ACOL,areaOf,umNorm,UM_STOP} = K;
/* =================== P16 · RUMBO · REGISTRO DE MISIONES (v59) ===================
   Entrega 1 (v59-v60): misiones, pasos, estados, pulso, XP y «Dividir con Jano». Entrega 2 (v61): Umbral, meta y capítulos (bloque «ENTREGA 2» más abajo).
   Las misiones SON los proyectos (projects/), con campos aditivos: ms (estado de la misión: main | par | pause | drop; sin campo = disponible, y
   «Terminado» = completada), steps [{id, t, done, at?, by}] (máx. 12), mAt (cuándo se hizo principal), pAt (cuándo se pausó),
   drop {why, at} y doneAt. Todo local y sin IA; Claude solo en «Dividir con Jano» (una llamada, bajo demanda, tipo «rumbo»).
   Un solo escritor (rmPut) y dos operaciones públicas: rmOp (estados) y rmStepOp (pasos). El XP de los pasos se DERIVA (rmStepXP), no se guarda. */
const RM_MAXPAR=2,RM_MAXSTEPS=12,RM_STEP_MAX=200,RM_XP_STEP=3,RM_XP_CAP=5,RM_XP_ST={idea:0,doing:15,review:30,done:60};
/* un paso nunca se guarda a medias: si pasa del tope se corta en un límite natural (coma, punto y coma o espacio), sin «…» y sin conectores sueltos */
function rmCut(s,max){max=max||RM_STEP_MAX;s=String(s||"").replace(/\s+/g," ").trim();if(s.length<=max)return s;
  let c=s.slice(0,max+1);const i=Math.max(c.lastIndexOf(", "),c.lastIndexOf("; "),c.lastIndexOf(": "));
  if(i>=max*.5)c=c.slice(0,i);else{const j=c.lastIndexOf(" ");c=j>0?c.slice(0,j):c.slice(0,max)}
  for(let k=0;k<4;k++)c=c.replace(/[\s,;:.\-–—]+$/,"").replace(/\s+(?:y|e|o|u|de|del|la|el|los|las|con|para|por|que|a|en|al|un|una|su|sus)$/i,"");
  return c.trim()}
const RM_ST={main:"Principal",par:"En paralelo",avail:"Disponible",pause:"En pausa",drop:"Abandonada",done:"Completada"};
const RM_UI={sort:"rel",prop:null,busy:"",ask:"",edit:"",form:false,pop:"",open:{}};
try{const u=JSON.parse(localStorage.getItem("kasanov:rumbo:v1")||"{}");if(u.sort==="apar"||u.sort==="rel")RM_UI.sort=u.sort}catch(e){}
const rmK=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const rmSteps=p=>Array.isArray(p&&p.steps)?p.steps.filter(s=>s&&s.id&&s.t):[];
const rmDone=p=>rmSteps(p).filter(s=>s.done).length;
const rmDays=(a,b)=>Math.round((Date.parse(a+"T12:00:00")-Date.parse(b+"T12:00:00"))/864e5);
function rmState(p){if((p.status||"idea")==="done")return"done";const m=p.ms;return m==="main"||m==="par"||m==="pause"||m==="drop"?m:"avail"}
function rmModel(list){list=list||S.projects||[];const g={main:null,par:[],avail:[],pause:[],drop:[],done:[]};
  const mains=list.filter(p=>rmState(p)==="main").sort((a,b)=>String(b.mAt||"").localeCompare(String(a.mAt||"")));
  list.forEach(p=>{let s=rmState(p);if(s==="main"){if(p===mains[0]){g.main=p;return}s="pause"}g[s].push(p)});   /* dos principales (p. ej. al volver de «Terminado»): gana la más reciente */
  return g}
/* relevancia = 60 % afinidad con tu meta (palabras en común) + 40 % urgencia (fecha objetivo o seguimiento más cercano) */
function rmRel(p,t){t=t||today();const goal=rmGoal(),txt=[p.title,p.goal,p.stack,p.next].filter(Boolean).join(" ");
  const al=goal?Math.min(1,overlap(goal,txt)*1.4):0;let ur=.1;const dl=[p.due,p.follow].filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x||"")).sort()[0];
  if(dl){const d=rmDays(dl,t);ur=d<=0?1:d<=7?.85:d<=21?.55:.25}else if((p.status||"idea")==="doing")ur=.3;
  return{score:Math.round(100*(.6*al+.4*ur)),al:Math.round(al*100),ur:Math.round(ur*100)}}
function rmSort(arr,t){const k=RM_UI.sort,c=(a,b)=>String(a.created||"").localeCompare(String(b.created||""));
  return arr.slice().sort((a,b)=>k==="apar"?c(a,b):(rmRel(b,t).score-rmRel(a,t).score)||c(a,b))}
function rmAdvance(p){const ats=rmSteps(p).filter(s=>s.done&&s.at).map(s=>s.at);if(p.mAt)ats.push(p.mAt);if(!ats.length)return null;ats.sort();return ds(new Date(ats[ats.length-1]))}
/* pulso de la campaña: días desde el último avance de la principal (paso cumplido o el día en que la hiciste principal) */
function rmPulse(g,t){t=t||today();const m=g.main,act=(m?1:0)+g.par.length;
  if(!m)return{k:"deriva",lab:"A la deriva",why:"Sin misión principal",days:null,act};
  const a=rmAdvance(m),d=a?Math.max(0,rmDays(t,a)):null,k=d==null||d>=10?"deriva":d>=5?"estancado":"mov";
  return{k,lab:{mov:"En movimiento",estancado:"Estancado",deriva:"A la deriva"}[k],why:d==null?"Sin avances registrados":d===0?"Avanzaste hoy":"Último avance hace "+d+(d===1?" día":" días"),days:d,act}}
function rmLine(g){const m=g.main;
  if(!m)return g.par.length||g.avail.length||g.pause.length?"Sin misión principal. Elige una de abajo: lo que no tiene rumbo se queda a la deriva.":"Aún no tienes misiones: crea una o elige uno de tus proyectos.";
  const st=rmSteps(m),cur=st.findIndex(s=>!s.done);
  if(!st.length)return "«"+short(m.title,60)+"» no tiene pasos todavía: pídele a Jano que la divida o escríbelos tú.";
  if(cur<0)return"Cumpliste todos los pasos de «"+short(m.title,60)+"»: completa la misión para cobrar su XP.";
  return"Hoy toca: «"+short(st[cur].t,80)+"» (paso "+(cur+1)+" de "+st.length+") de «"+short(m.title,50)+"»."}
/* XP de los pasos: 3 por paso cumplido, con tope de 5 pasos por día entre todas las misiones. Es derivado: desmarcar un paso lo quita. */
function rmStepXP(list){const by={};(list||S.projects||[]).forEach(p=>rmSteps(p).forEach(s=>{if(s.done&&s.at){const d=ds(new Date(s.at));by[d]=(by[d]||0)+1}}));
  return Object.values(by).reduce((a,n)=>a+Math.min(n,RM_XP_CAP)*RM_XP_STEP,0)}
/* M3.1b: después de un guardado que sí quedó (y tras su Deshacer), el núcleo corre la regla de hechos del manifiesto y los anota */
function rmHecho(col,a,b){try{const NU=window.KSN.nucleo;if(NU&&typeof NU.derivar==="function")NU.derivar("rumbo",col,a,b)}catch(e){logErr("datos","Rumbo: hechos",e)}}
/* único escritor: cambios [[id, parche|fn]] → copia optimista en S.projects, save() de cada uno (se revierte si falla) y «Deshacer» opcional */
function rmPut(changes,msg,opt){opt=opt||{};const now=nowISO(),prev=[],next=[];
  for(const [id,patch] of changes){const p=(S.projects||[]).find(x=>x.id===id);if(!p)return Promise.resolve(false);
    const np=Object.assign({},p,typeof patch==="function"?patch(p):patch,{updated:now});Object.keys(np).forEach(k=>{if(np[k]===undefined)delete np[k]});prev.push(p);next.push(np)}
  const put=o=>{const i=S.projects.findIndex(x=>x.id===o.id);if(i>=0)S.projects[i]=o;else S.projects.push(o)};
  next.forEach(put);soon();
  const wr=list=>Promise.all(list.map(o=>{const d=Object.assign({},o);delete d.id;return save("projects/"+o.id,d)}));
  return wr(next).then(oks=>{
    if(oks.some(x=>!x)){prev.forEach(put);soon();return false}
    next.forEach((o,i)=>rmHecho("projects",prev[i],o));
    if(msg)toastUndo(msg,async()=>{prev.forEach(put);soon();const ok2=await wr(prev);prev.forEach((o,i)=>{if(ok2[i])rmHecho("projects",next[i],o)});if(opt.undo)try{await opt.undo()}catch(e){logErr("interfaz","Rumbo: deshacer",e)}});
    return true})}
const rmGain=p=>Math.max(0,RM_XP_ST.done-(RM_XP_ST[p.status||"idea"]||0));
async function rmOp(kind,id,arg){const p=(S.projects||[]).find(x=>x.id===id);if(!p)return{ok:false,msg:"No encontré esa misión."};
  const m=rmModel(),st=rmState(p),now=nowISO(),ti="«"+short(p.title,50)+"»",up=(p.status||"idea")==="idea"?{status:"doing"}:{};
  const fin=async(ch,msg,ex)=>{const ok=await rmPut(ch,msg,ex);return ok?{ok:true,msg}:{ok:false,msg:"No se pudo guardar. Revisa tu conexión."}};
  if(kind==="reopen"){if(st!=="done")return{ok:false,msg:ti+" no está completada.",};return fin([[id,{status:"doing",ms:"avail",doneAt:undefined,pAt:undefined}]],ti+" reabierta: quedó disponible.")}
  if(st==="done")return{ok:false,msg:ti+" ya está completada; reábrela si quieres seguir con ella."};
  if(kind==="main"){if(st==="main")return{ok:false,msg:ti+" ya es tu misión principal."};
    const ch=[];if(m.main)ch.push([m.main.id,{ms:"pause",pAt:now}]);ch.push([id,Object.assign({ms:"main",mAt:now,pAt:undefined,drop:undefined},up,rmXo(arg))]);
    return fin(ch,ti+" es ahora tu misión principal"+(m.main?"; «"+short(m.main.title,40)+"» quedó en pausa con su avance":"")+"."+(arg&&arg.note?" "+arg.note:""),arg&&arg.cid?{undo:()=>del("changelog/"+arg.cid)}:undefined)}
  if(kind==="par"){if(st==="main")return{ok:false,msg:ti+" es tu misión principal."};if(st==="par")return{ok:false,msg:ti+" ya va en paralelo."};
    if(m.par.length>=RM_MAXPAR)return{ok:false,msg:"Ya llevas "+RM_MAXPAR+" misiones en paralelo además de la principal: deja una disponible o en pausa primero."};
    return fin([[id,Object.assign({ms:"par",pAt:undefined,drop:undefined},up,rmXo(arg))]],ti+" va en paralelo."+(arg&&arg.note?" "+arg.note:""),arg&&arg.cid?{undo:()=>del("changelog/"+arg.cid)}:undefined)}
  if(kind==="avail"){if(st==="avail")return{ok:false,msg:ti+" ya está disponible."};return fin([[id,{ms:"avail",pAt:undefined,drop:undefined}]],ti+" quedó disponible.")}
  if(kind==="pause"){if(st==="pause")return{ok:false,msg:ti+" ya está en pausa."};return fin([[id,{ms:"pause",pAt:now}]],ti+" quedó en pausa; conserva sus pasos y su avance.")}
  if(kind==="drop"){const why=short(arg,160);if(!why)return{ok:false,msg:"Dime en una línea por qué la dejas; Jano lo registra."};
    const cid="l"+Date.now().toString(36)+Math.random().toString(36).slice(2,4);
    const r=await fin([[id,{ms:"drop",drop:{why,at:now},pAt:undefined}]],ti+" abandonada. No resta XP.",{undo:()=>del("changelog/"+cid)});
    if(r.ok)save("changelog/"+cid,{date:today(),text:"Rumbo: abandonaste la misión "+ti+" — "+why});return r}
  if(kind==="done"){const g=rmGain(p);return fin([[id,{status:"done",ms:undefined,doneAt:now,pAt:undefined}]],ti+" completada"+(g?" · +"+g+" XP":"")+".")}
  return{ok:false,msg:"Acción desconocida."}}
const rmSid=()=>"s"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
async function rmStepOp(id,kind,a,b){const p=(S.projects||[]).find(x=>x.id===id);if(!p)return{ok:false,msg:"No encontré esa misión."};
  const st=rmSteps(p).map(s=>Object.assign({},s)),now=nowISO(),fail=m=>({ok:false,msg:m});let msg,undo=false;
  if(kind==="add"){const t=rmCut(a);if(!t)return fail("Escribe el paso.");if(st.length>=RM_MAXSTEPS)return fail("Máximo "+RM_MAXSTEPS+" pasos por misión.");
    if(st.some(s=>rmK(s.t)===rmK(t)))return fail("Ese paso ya está.");st.push({id:rmSid(),t,done:false,by:b==="jano"?"jano":"chris"})}
  else if(kind==="many"){let n=0;(Array.isArray(a)?a:[]).forEach(x=>{const t=rmCut(x);if(!t||st.length>=RM_MAXSTEPS||st.some(s=>rmK(s.t)===rmK(t)))return;st.push({id:rmSid(),t,done:false,by:b==="jano"?"jano":"chris"});n++});
    if(!n)return fail("No había pasos nuevos que agregar.");msg=n===1?"1 paso agregado.":n+" pasos agregados."}
  else{const i=st.findIndex(s=>s.id===a);if(i<0)return fail("No encontré ese paso.");
    if(kind==="toggle"){const on=!st[i].done;st[i].done=on;if(on)st[i].at=now;else delete st[i].at;
      const before=rmStepXP(),pr=rmPut([[id,{steps:st}]]),after=rmStepXP(),ok=await pr;if(!ok)return fail("No se pudo guardar. Revisa tu conexión.");
      if(on){RM_UI.pop=st[i].id;setTimeout(()=>{if(RM_UI.pop===st[i].id){RM_UI.pop="";if(K.VIEW==="rumbo")renderRumbo()}},1000)}
      const all=st.every(s=>s.done),mm2=on?(after>before?"+"+(after-before)+" XP · paso cumplido":"Paso cumplido (llegaste al tope de XP de hoy: "+RM_XP_CAP+" pasos)"):"Paso desmarcado";
      toast(mm2+(on&&all&&rmState(p)==="main"?". Cumpliste todos los pasos: completa la misión para cobrar su XP.":""));
      return{ok:true,msg:mm2,gain:after-before}}
    else if(kind==="edit"){const t=rmCut(b);if(!t)return fail("El paso no puede quedar vacío.");if(st.some((s,j)=>j!==i&&rmK(s.t)===rmK(t)))return fail("Ese paso ya está.");st[i].t=t}
    else if(kind==="del"){const o=st.splice(i,1)[0];msg="Paso quitado: «"+short(o.t,40)+"»."}
    else if(kind==="mv"){const j=i+(+b);if(j<0||j>=st.length)return fail("");[st[i],st[j]]=[st[j],st[i]]}
    else return fail("Acción desconocida.")}
  const ok=await rmPut([[id,{steps:st}]],kind==="del"?msg:undefined);return ok?{ok:true,msg:msg||""}:fail("No se pudo guardar. Revisa tu conexión.")}
/* «Dividir con Jano»: UNA llamada (tipo «rumbo», modelo rápido) que propone 3-6 pasos; nada se guarda hasta que apruebas. caller = simulador para pruebas */
async function rmSplit(id,caller){const p=(S.projects||[]).find(x=>x.id===id);if(!p)return{ok:false,msg:"No encontré esa misión."};
  if(RM_UI.busy)return{ok:false,msg:"Jano ya está pensando en otra misión."};
  const have=rmSteps(p);if(have.length>=RM_MAXSTEPS)return{ok:false,msg:"La misión ya tiene el máximo de pasos ("+RM_MAXSTEPS+")."};
  if(!caller&&(typeof K.sample==="undefined"||!K.sample||(typeof K.sampleOff!=="undefined"&&K.sampleOff)))return{ok:false,msg:"Para dividir con Jano se necesita Claude disponible."};
  RM_UI.busy=id;RM_UI.prop=null;if(K.VIEW==="rumbo")renderRumbo();
  try{const room=Math.min(6,RM_MAXSTEPS-have.length),goal=rmGoal();let base="";try{base=BASEP()}catch(e){}
    const pr=base+"\n\nEres Jano, guardián del rumbo profesional del usuario. Meta del usuario: "+(goal||"(sin definir)")+".\n"+
      "MISIÓN: «"+p.title+"»"+(p.area?" · área "+p.area:"")+(p.stack?" · herramientas: "+p.stack:"")+(p.goal?"\nDe qué trata: "+short(p.goal,300):"")+(p.next?"\nSiguiente paso anotado: "+short(p.next,160):"")+(p.learned?"\nLo que ya aprendió: "+short(p.learned,200):"")+"\n"+
      "Pasos que YA tiene: "+(have.length?have.map(s=>(s.done?"[hecho] ":"")+s.t).join("; "):"ninguno")+".\n"+
      "Divide lo que falta en "+Math.min(3,room)+" a "+room+" pasos concretos y en orden. Cada paso: empieza con un verbo en infinitivo, se hace en una sola sesión (máx. 2 horas), y al terminarlo se puede comprobar que existe algo hecho. Escribe cada paso COMPLETO, en una sola frase de máximo 100 caracteres, sin puntos suspensivos ni frases a medias. No repitas los que ya tiene, no inventes herramientas ni servicios que el usuario no use y no agregues consejos ni explicaciones.\n"+
      "Responde solo con JSON: {\"pasos\":[\"paso 1\",\"paso 2\"]}";
    const r=await (caller||(q=>K.callJson(q,"quick",{kind:"rumbo",need:["pasos"]})))(pr);
    const raw=(r&&Array.isArray(r.pasos)?r.pasos:[]).map(x=>rmCut(String((typeof x==="string"?x:(x&&(x.t||x.paso)))||"").replace(/\s*(?:…|\.{3,})\s*$/,""))).filter(Boolean);
    const seen=have.map(s=>rmK(s.t)),out=[];raw.forEach(t=>{const k=rmK(t);if(k&&!seen.includes(k)&&!seen.some(z=>overlap(z,t)>=.8)){seen.push(k);out.push(t)}});
    const items=out.slice(0,room).map(t=>({t,on:true}));
    if(!items.length)return{ok:false,msg:"Jano no propuso pasos nuevos."};
    RM_UI.prop={id,items};return{ok:true,n:items.length,msg:"Jano propone "+items.length+" pasos: revísalos y agrega los que quieras."}}
  catch(e){return{ok:false,msg:errCopy(e)}}
  finally{RM_UI.busy="";if(K.VIEW==="rumbo")renderRumbo()}}
async function rmPropAdd(){const pr=RM_UI.prop;if(!pr)return{ok:false,msg:""};const ts=pr.items.filter(x=>x.on).map(x=>x.t);RM_UI.prop=null;
  if(!ts.length)return{ok:false,msg:"No marcaste ningún paso."};const r=await rmStepOp(pr.id,"many",ts,"jano");if(r.ok)toast(r.msg);return r}
/* =================== P16 · ENTREGA 2 · EL UMBRAL, LA META Y LOS CAPÍTULOS (v61) ===================
   Documento nuevo rumbo/main = {hw (horas por semana para tus misiones), chs:[{id, name, aim?, at, done?, relic?}], dec:[{id, t, v, why[], h?, j?, at}], updated}.
   Campos aditivos en projects/: cap (id del capítulo), hrs (horas por semana) y um (sello del Umbral {v, at, how, ms, j?}).
   El Umbral es LOCAL (0 llamadas a Claude): ¿mueve tu meta? (conceptos en común entre tu meta y la misión), ¿ya lo practicas? (habilidades en práctica,
   bitácora y pasos de 14 días) y ¿cuánto cuesta? (horas por semana contra el presupuesto que declaras). «Pedir veredicto a Jano» es UNA llamada, bajo demanda
   (tipo «rumbo»). Los capítulos no dan XP (el XP ya viene de pasos y misiones): su recompensa es la ceremonia y la reliquia. */
const RM_MAXCHS=12,RM_MAXDEC=30,RM_HMAX=80;
Object.assign(RM_UI,{um:null,hf:"",goalf:null,dec:{t:"",h:"",ev:false,j:null},nc:{name:"",aim:""}});RM_UI.open.camp=true;
function rmFind(id){return(S.projects||[]).find(x=>x.id===id)}
function rmFmt(n){return String(Math.round((+n||0)*10)/10).replace(/\.0$/,"")}
/* la meta vigente: la del Perfil manda y la de config/main es el respaldo (igual que en los prompts de los agentes) */
function rmGoal(){let g="";try{g=profOf().goal}catch(e){}return String(g||(S.config&&S.config.goal)||"").replace(/\s+/g," ").trim()}
function rmDoc(){const r=S.rumbo||{},hw=Number(r.hw);
  return{hw:hw>0&&hw<=RM_HMAX?hw:null,
    chs:(Array.isArray(r.chs)?r.chs:[]).filter(c=>c&&c.id&&c.name).map(c=>Object.assign({},c)).sort((a,b)=>String(a.at||"").localeCompare(String(b.at||""))),
    dec:(Array.isArray(r.dec)?r.dec:[]).filter(d=>d&&d.id&&d.t).map(d=>Object.assign({},d))}}
/* único escritor de rumbo/main: fn modifica una copia (devolver false cancela); copia optimista, se revierte si falla, «Deshacer» opcional */
async function rumboPut(fn,msg,undo){const prev=S.rumbo?JSON.parse(JSON.stringify(S.rumbo)):null,cur=prev?JSON.parse(JSON.stringify(prev)):{};
  if(fn(cur)===false)return false;cur.updated=nowISO();Object.keys(cur).forEach(k=>{if(cur[k]===undefined)delete cur[k]});
  const ok=await putDoc("rumbo/main",cur);
  if(!ok){S.rumbo=prev;soon();return false}
  rmHecho("rumbo",prev,cur);soon();
  if(msg)toastUndo(msg,async()=>{S.rumbo=prev;soon();const back=prev||{updated:nowISO()};if(await putDoc("rumbo/main",back))rmHecho("rumbo",cur,back);if(undo)try{await undo()}catch(e){logErr("interfaz","Rumbo: deshacer",e)}});
  return true}

/* ---- el Umbral: conceptos en común. Cada grupo reúne palabras que en el trabajo del usuario significan lo mismo; lo que no está en un grupo se compara por su raíz ---- */
const UM_GROUPS={
  dev:"desarrollo desarrollar desarrollador desarrollando desarrollado software programar programacion programador programando codigo codigos code coding vibe javascript typescript python java html css node nodejs react vue angular api apis github git gitlab repo repos repositorio repositorios backend frontend fullstack app apps aplicacion aplicaciones web script scripts servidor servidores mcp framework deploy despliegue automatizar automatizacion automatizando bot bots terminal commit commits rust golang kotlin swift ruby php docker kubernetes linux bash vercel netlify firebase supabase npm vite flask django fastapi nextjs tailwind json yaml regex algoritmo algoritmos",
  qa:"qa pruebas prueba probar testing test tests tester playwright selenium cypress pytest regresion defecto defectos bug bugs calidad",
  datos:"datos dato sql postgres postgresql mysql sqlite database dashboard dashboards excel etl",
  ia:"ia inteligencia artificial claude anthropic llm llms gpt chatgpt prompt prompts agente agentes",
  ingreso:"ingreso ingresos dinero dolares usd mxn pesos sueldo salario cobrar cobro cobros venta ventas vender cliente clientes consultoria consultorias consultor consultores freelance servicio servicios oferta ofertas propuesta propuestas cotizar cotizacion contrato contratos empleo empleos vacante vacantes postular postulacion entrevista entrevistas curriculum cv linkedin factura facturar",
  remoto:"remoto remota remotos remotas teletrabajo distancia",
  negocio:"negocio negocios empresa empresas comercio comercios emprender emprendimiento startup producto productos mercado marketing marca",
  evidencia:"evidencia evidencias portafolio portfolio demostrar demo demos publico publica publicar publicado",
  aprender:"aprender aprende aprendo aprendiendo aprendizaje estudiar estudio curso cursos tutorial tutoriales certificacion certificaciones leer lectura libro libros",
  carrera:"carrera profesional profesionales laboral puesto",
  habilidad:"habilidad habilidades skill skills competencia competencias destreza destrezas",
  creativo:"guion historia historias narrativa trama video canal contenido musica anime cine teatro diseno arte escribir escritura"};
const UM_LABEL={dev:"desarrollo de software",qa:"pruebas y calidad",datos:"datos",ia:"IA y agentes",ingreso:"ingreso y clientes",remoto:"trabajo remoto",negocio:"negocio",evidencia:"evidencia y portafolio",aprender:"aprendizaje",carrera:"carrera",habilidad:"habilidades",creativo:"contenido creativo"};
const UM_WORD={};Object.keys(UM_GROUPS).forEach(g=>UM_GROUPS[g].split(" ").forEach(w=>{if(w&&!UM_WORD[w])UM_WORD[w]=g}));
/* palabras de relleno: no cuentan como coincidencia (ni en la meta ni en la misión) */
function umStem(w){if(w.length>=5&&w.endsWith("es"))w=w.slice(0,-2);else if(w.length>=5&&w.endsWith("s"))w=w.slice(0,-1);return w.length>=7?w.slice(0,6):w}
/* texto → Map(clave → etiqueta): una clave por concepto (g:grupo) o por raíz (s:raíz), así «desarrollo», «software» y «coding» cuentan una sola vez */
/* lit = true para medir la PRÁCTICA: el grupo «desarrollo» es tan amplio que cualquier tema de programación parecería practicado, así que ahí se compara palabra por palabra */
function umMap(text,lit){const m=new Map(),t=umNorm(text).replace(/[^a-z0-9]+/g," ").trim();if(!t)return m;
  for(const w of t.split(" ")){if(!w||/^\d+$/.test(w))continue;let g=UM_WORD[w];if(w.length<4&&!g)continue;if(UM_STOP.has(w))continue;if(lit&&g==="dev")g=undefined;
    const k=g?"g:"+g:"s:"+umStem(w);if(!m.has(k))m.set(k,g?UM_LABEL[g]:w)}
  return m}
let UM_GC={g:null,m:null};
const umGoalMap=g=>{if(UM_GC.g!==g)UM_GC={g,m:umMap(g)};return UM_GC.m};
const umText=p=>[p.title,p.goal,p.stack,p.next].concat(rmSteps(p).map(s=>s.t)).filter(Boolean).join(" . ");
/* ¿mueve tu meta? lv: alta (2 o más conceptos de tu meta), media (1), baja (0) o sm (no hay meta que medir) */
function umAlign(p,goal){goal=goal===undefined?rmGoal():String(goal||"");const G=umGoalMap(goal);if(!G.size)return{lv:"sm",n:0,hits:[],tot:0};
  const M=umMap(typeof p==="string"?p:umText(p)),hits=[];G.forEach((lab,k)=>{if(M.has(k))hits.push(lab)});
  return{lv:hits.length>=2?"alta":hits.length===1?"media":"baja",n:hits.length,hits,tot:G.size}}
/* ¿ya lo practicas? si: la anotaste en la bitácora o cumpliste pasos de ella en 14 días, o 2 habilidades en práctica se le parecen; algo: 1 habilidad o la bitácora se le parece; no: sin rastro */
const UM_WIN=14;
function umPractice(p,t){t=t||today();const from=addDays(t,-(UM_WIN-1)),isTxt=typeof p==="string",id=isTxt?"":p.id,M=umMap(isTxt?p:umText(p),true);let tagN=0,stepN=0,txt="";
  Object.keys(S.days||{}).forEach(d=>{if(d<from||d>t)return;const L=logOf(S.days[d]);
    if(id&&Object.keys(L.tags).some(f=>L.tags[f]==="p:"+id))tagN++;
    txt+=" . "+LF.map(([f])=>L[f]).join(" . ")});
  if(id)rmSteps(p).forEach(s=>{if(s.done&&s.at){const d=ds(new Date(s.at));if(d>=from&&d<=t)stepN++}});
  const sk=[];(S.skills||[]).forEach(s=>{if(!s||!(s.level==="practica"||s.level==="probada"))return;let n=0;umMap(s.name,true).forEach((lab,k)=>{if(M.has(k))n++});if(n)sk.push({name:s.name,n,pr:s.level==="probada"?1:0})});
  sk.sort((a,b)=>(b.n-a.n)||(b.pr-a.pr)||String(a.name).localeCompare(String(b.name)));const skills=sk.map(x=>x.name);
  const Lm=umMap(txt,true);let logN=0;M.forEach((lab,k)=>{if(Lm.has(k))logN++});
  const lv=tagN||stepN||skills.length>=2||(skills.length===1&&logN>=2)?"si":skills.length===1||logN>=2?"algo":"no";
  return{lv,tagN,stepN,skills,logN}}
/* ¿cuánto cuesta? horas por semana declaradas de las misiones activas (principal y en paralelo) contra el presupuesto de rumbo/main.hw.
   Al hacer principal una misión, la principal actual pasa a pausa y libera sus horas. Sin presupuesto declarado no se mide el choque (no se inventa un número). */
function umHours(kind,p){const m=rmModel(),hw=rmDoc().hw;let act=[];if(m.main)act.push(m.main);m.par.forEach(x=>act.push(x));
  if(p&&typeof p==="object")act=act.filter(x=>x.id!==p.id);if(kind==="main"&&m.main)act=act.filter(x=>x.id!==m.main.id);
  return{hw,used:act.reduce((a,x)=>a+(Number(x.hrs)>0?Number(x.hrs):0),0),act}}
const UM_LAB={al:"Alineada",di:"Dispersa",de:"Desvío"};
/* la tabla de decisión (a = alineación alta|media|baja, pr = práctica si|algo|no, choca = las horas pasan el presupuesto) */
function umCell(a,pr,choca){if(a==="alta")return choca?"di":"al";if(a==="media")return choca||pr==="no"?"di":"al";return pr==="no"?"de":"di"}
/* kind: "main" | "par" | "dec" (una decisión escrita); p: misión o texto; opt: {h horas por semana, goal, today} */
function umVerdict(kind,p,opt){opt=opt||{};const isTxt=typeof p==="string",A=umAlign(p,opt.goal),Pr=umPractice(p,opt.today),H=umHours(kind,isTxt?null:p);
  const hRaw=opt.h!==undefined&&opt.h!==null&&opt.h!==""?Number(opt.h):(!isTxt&&Number(p.hrs)>0?Number(p.hrs):0),h=hRaw>0?Math.min(RM_HMAX,hRaw):0;
  const after=H.used+h,hasB=H.hw!=null,choca=hasB&&h>0&&after>H.hw,lv=A.lv==="sm"?"media":A.lv;
  let v=umCell(lv,Pr.lv,choca),down="";
  /* cambiar la principal por una que mueve menos tu meta baja un peldaño el veredicto */
  if(kind==="main"&&!isTxt&&A.lv!=="sm"){const cur=rmModel().main;if(cur&&cur.id!==p.id){const Ac=umAlign(cur,opt.goal),R={baja:0,media:1,alta:2};
    if(Ac.lv!=="sm"&&R[Ac.lv]>R[A.lv]){down=cur.title;v=v==="al"?"di":v==="di"?"de":v}}}
  const q1=A.lv==="sm"?"Sin meta declarada: no puedo medir si mueve tu rumbo. Escríbela en «Editar meta».":A.lv==="alta"?"Sí: toca "+A.hits.slice(0,3).join(", ")+", que están en tu meta.":A.lv==="media"?"Poco: solo toca "+A.hits[0]+", que está en tu meta.":"No: no se ve conexión con tu meta.";
  const sk=Pr.skills.slice(0,2).join(" y ");
  const q2=Pr.tagN?"Sí: la anotaste "+Pr.tagN+(Pr.tagN===1?" vez":" veces")+" en tu bitácora de los últimos "+UM_WIN+" días.":Pr.stepN?"Sí: cumpliste "+Pr.stepN+(Pr.stepN===1?" paso":" pasos")+" de ella en los últimos "+UM_WIN+" días.":
    Pr.lv==="si"?"Sí: ya practicas "+sk+".":Pr.lv==="algo"?(Pr.skills.length?"Algo: se parece a lo que ya practicas ("+sk+").":"Algo: se parece a lo que anotas en tu bitácora de "+UM_WIN+" días."):"No: no hay rastro en tus habilidades en práctica ni en tu bitácora de "+UM_WIN+" días.";
  const q3=!hasB?"Sin presupuesto: di cuántas horas por semana tienes en «Editar meta» y Jano calcula el choque.":!h?"Sin horas declaradas para esto; las demás activas llevan "+rmFmt(H.used)+" de tus "+rmFmt(H.hw)+" h/sem.":
    choca?rmFmt(h)+" h/sem sumadas a las "+rmFmt(H.used)+" que ya llevas dan "+rmFmt(after)+", más que tus "+rmFmt(H.hw)+" h/sem"+(kind==="par"&&rmModel().main?": le quitaría tiempo a la principal.":"."):rmFmt(h)+" h/sem: quedas en "+rmFmt(after)+" de tus "+rmFmt(H.hw)+" h/sem.";
  const sum=down?"La principal actual («"+short(down,40)+"») mueve más tu meta que ésta.":A.lv==="sm"?"Sin meta declarada: solo puedo medir lo que ya practicas y tus horas.":v==="al"?"Mueve tu meta y cabe en tu tiempo.":v==="de"?"No mueve tu meta y no hay rastro de que la practiques.":choca?"Mueve tu meta, pero no cabe en tus horas.":A.lv==="baja"?"Lo practicas, pero no mueve tu meta.":"Roza tu meta y aún no la practicas.";
  return{v,lab:UM_LAB[v],A,Pr,h,used:H.used,hw:H.hw,after,choca,down,why:[q1,q2,q3],sum}}

/* ---- tomar una misión pasando por el Umbral ----
   Alineada y con horas ya declaradas (o sin presupuesto): se aplica directo y queda el sello. Si no, se abre el panel del Umbral y el usuario decide («Tomar igual» deja el sello
   «tomada igual» y una línea en changelog/). rmOp sigue siendo la única transición de estado: aquí solo se le pasa el sello. */
function rmXo(a){const e=Object.assign({},a&&typeof a==="object"?a:{});delete e.note;delete e.cid;return e}
async function rmTake(kind,id,opt){opt=opt||{};const p=rmFind(id);if(!p)return{ok:false,msg:"No encontré esa misión."};
  const m=rmModel(),st=rmState(p),ti="«"+short(p.title,50)+"»";
  if(st==="done")return{ok:false,msg:ti+" ya está completada; reábrela si quieres seguir con ella."};
  if(kind==="main"&&st==="main")return{ok:false,msg:ti+" ya es tu misión principal."};
  if(kind==="par"){if(st==="main")return{ok:false,msg:ti+" es tu misión principal."};if(st==="par")return{ok:false,msg:ti+" ya va en paralelo."};
    if(m.par.length>=RM_MAXPAR)return{ok:false,msg:"Ya llevas "+RM_MAXPAR+" misiones en paralelo además de la principal: deja una disponible o en pausa primero."}}
  const v=umVerdict(kind,p,{h:opt.h}),needH=rmDoc().hw!=null&&!(Number(p.hrs)>0)&&(opt.h===undefined||opt.h===""||opt.h===null);
  if(!opt.go&&(v.v!=="al"||needH||v.A.lv==="sm")){RM_UI.um={id,kind,h:Number(p.hrs)>0?p.hrs:"",j:null};RM_UI.ask="";RM_UI.hf="";return{ok:true,panel:true,v}}
  return rmTakeGo(kind,id,v,opt)}
async function rmTakeGo(kind,id,v,opt){opt=opt||{};const p=rmFind(id);if(!p)return{ok:false,msg:"No encontré esa misión."};
  const n=opt.h!==undefined&&opt.h!==""&&opt.h!==null?Number(opt.h):NaN,h=n>0?Math.round(Math.min(RM_HMAX,n)*2)/2:undefined;
  const ju=RM_UI.um&&RM_UI.um.id===id&&RM_UI.um.j?RM_UI.um.j:null,seal={v:v.v,at:nowISO(),how:"auto",ms:kind};
  if(ju)seal.j={v:ju.v,why:rmCut(ju.why,200)};
  if(v.v!=="al"||(ju&&ju.v!=="al"))seal.how="igual";
  const cid=seal.how==="igual"?"l"+Date.now().toString(36)+Math.random().toString(36).slice(2,4):"";
  const ex={um:seal,note:"Umbral: "+v.lab+(seal.how==="igual"?" (la tomaste igual)":"")+"."};if(h!==undefined)ex.hrs=h;if(cid)ex.cid=cid;
  const r=await rmOp(kind,id,ex);
  if(r.ok){RM_UI.um=null;
    if(cid)save("changelog/"+cid,{date:today(),text:"Rumbo: tomaste «"+short(p.title,50)+"» "+(kind==="main"?"como principal":"en paralelo")+" aunque el Umbral dijo "+v.lab+" — "+v.sum+(ju?" Jano dijo "+UM_LAB[ju.v]+".":"")})}
  return r}
/* horas por semana de una misión activa (0 o vacío las quita) */
async function rmHoursOp(id,v){const p=rmFind(id);if(!p)return{ok:false,msg:"No encontré esa misión."};const n=Number(v),sv="No se pudo guardar. Revisa tu conexión.";
  if(v===""||v==null||n===0){if(!(Number(p.hrs)>0))return{ok:true,msg:""};const ok=await rmPut([[id,{hrs:undefined}]],"Quitaste las horas por semana de «"+short(p.title,40)+"».");return ok?{ok:true,msg:""}:{ok:false,msg:sv}}
  if(!(n>0)||n>RM_HMAX)return{ok:false,msg:"Escribe un número de horas entre 0.5 y "+RM_HMAX+"."};
  const h=Math.round(n*2)/2,ok=await rmPut([[id,{hrs:h}]],"«"+short(p.title,40)+"»: "+rmFmt(h)+" h/sem.");return ok?{ok:true,msg:"",h}:{ok:false,msg:sv}}

/* ---- meta (Perfil + config/main, igual que el botón Guardar del Perfil) y horas por semana (rumbo/main) ---- */
async function rmGoalSave(o){o=o||{};const goal=String(o.goal||"").replace(/\s+/g," ").trim().slice(0,400),date=/^\d{4}-\d{2}-\d{2}$/.test(o.date||"")?o.date:"",hwN=Number(o.hw);
  if(!goal)return{ok:false,msg:"Escribe tu meta (una o dos frases)."};
  if(o.hw!==""&&o.hw!=null&&!(hwN>0&&hwN<=RM_HMAX))return{ok:false,msg:"Las horas por semana van de 0.5 a "+RM_HMAX+"."};
  const hw=hwN>0?Math.round(hwN*2)/2:null,old=rmGoal(),p=profOf(),c=S.config,jobs=[];
  Object.assign(p,{saved:true,goal,goalDate:date});jobs.push(putProfile(p));
  if(c&&goal!==(c.goal||"")){const nc=Object.assign({},c,{goal,updated:nowISO()});S.config=nc;jobs.push(save("config/main",nc))}
  if(goal!==old)save("changelog/l"+Date.now().toString(36),{date:today(),text:"Meta actualizada (desde Rumbo): "+short(goal,140)});
  jobs.push(rumboPut(d=>{if(hw)d.hw=hw;else delete d.hw}));
  const r=await Promise.all(jobs);return r.every(Boolean)?{ok:true,msg:"Meta guardada: Jano y todos los agentes la leen desde ya."}:{ok:false,msg:"No se pudo guardar. Revisa tu conexión."}}

/* ---- capítulos y reliquias ---- */
const RM_SVG=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+p+'</svg>';
const RM_RELICS=[
  {k:"brujula",name:"Brújula",col:"#5AD1E8",svg:RM_SVG('<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.2 5-5 2.2 2.2-5z"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>'),line:"Una brújula no te dice a dónde ir: te recuerda a dónde decidiste ir."},
  {k:"llave",name:"Llave",col:"#FFC15A",svg:RM_SVG('<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/>'),line:"Cada puerta que cierras con esfuerzo te deja la llave de la siguiente."},
  {k:"faro",name:"Faro",col:"#FFD86B",svg:RM_SVG('<path d="M9 21h6M10 21l1-11h2l1 11M10.5 10h3l-.4-4h-2.2z"/><path d="M12 6V3M6 6l2 1.5M18 6l-2 1.5M4.5 10H8M16 10h3.5"/>'),line:"Lo que construiste ya alumbra el camino de lo que sigue."},
  {k:"mapa",name:"Mapa",col:"#7EE0A1",svg:RM_SVG('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'),line:"Ahora el mapa tiene un tramo dibujado por ti, no por la suerte."},
  {k:"ancla",name:"Ancla",col:"#5AD1E8",svg:RM_SVG('<circle cx="12" cy="5" r="2"/><path d="M12 7v14M7.5 11.5h9M5 14c0 3.5 3 6.5 7 6.5s7-3 7-6.5"/>'),line:"Lo que quedó firme es el puerto desde el que zarpas de nuevo."},
  {k:"escudo",name:"Escudo",col:"#C69CFF",svg:RM_SVG('<path d="M12 3l8 3v6c0 4.6-3.3 7.9-8 9-4.7-1.1-8-4.4-8-9V6z"/><path d="M12 8v8M9 12h6"/>'),line:"Lo aprendido te cubre: eso nadie te lo quita."},
  {k:"pluma",name:"Pluma",col:"#FF9E6B",svg:RM_SVG('<path d="M20 4c-9 0-14 5-14 12l-2 4"/><path d="M6 16c6 0 11-4 14-12"/><path d="M10 13h5"/>'),line:"Lo hecho queda escrito. Lo que viene también lo escribes tú."},
  {k:"gema",name:"Gema",col:"#FF7AA8",svg:RM_SVG('<path d="M6 3h12l3 5-9 13L3 8z"/><path d="M3 8h18M9 3l-2 5 5 13M15 3l2 5-5 13"/>'),line:"Del trabajo constante sale esto: algo claro, duro y tuyo."},
  {k:"antorcha",name:"Antorcha",col:"#FF9E6B",svg:RM_SVG('<path d="M10 21l1-8h2l1 8z"/><path d="M12 13c-3.5-2-3.5-5.5 0-10 3.5 4.5 3.5 8 0 10z"/>'),line:"Pasa la llama al siguiente capítulo sin dejar que se apague."},
  {k:"sello",name:"Sello",col:"#FFC15A",svg:RM_SVG('<circle cx="12" cy="14" r="6"/><circle cx="12" cy="14" r="2"/><path d="M9.5 8.5L12 3l2.5 5.5"/>'),line:"Lo que cierras con tu sello queda cerrado. Ahora mira hacia adelante."},
  {k:"puerta",name:"Puerta",col:"#7EE0A1",svg:RM_SVG('<path d="M5 21V10a7 7 0 0 1 14 0v11z"/><path d="M9 21v-8a3 3 0 0 1 6 0v8M3 21h18"/>'),line:"Tengo dos caras para esto: una mira lo andado y la otra la puerta que abres."},
  {k:"corona",name:"Corona",col:"#FFE9A6",svg:RM_SVG('<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/><path d="M5 19h14"/>'),line:"No es un final: es el primer día de quien ya sabe cómo se hace."}];
/* avance de un capítulo: misiones asignadas (las abandonadas no cuentan). Se puede cerrar con al menos una completada y ninguna abierta */
function rmCapProg(c,list){list=list||S.projects||[];const ms=list.filter(p=>p.cap===c.id),dn=ms.filter(p=>rmState(p)==="done").length,dr=ms.filter(p=>rmState(p)==="drop").length,open=ms.length-dn-dr,live=ms.length-dr;
  const ready=!c.done&&dn>=1&&open===0;
  return{ms,dn,dr,open,live,pct:live?Math.round(100*dn/live):0,ready,why:c.done?"Cerrado":dn<1?"Aún no completas ninguna misión del capítulo":open>0?"Faltan "+open+(open===1?" misión abierta":" misiones abiertas"):""}}
async function rmCapAssign(pid,cid){const p=rmFind(pid);if(!p)return{ok:false,msg:"No encontré esa misión."};const D=rmDoc(),cur=D.chs.find(x=>x.id===p.cap),nw=cid?D.chs.find(x=>x.id===cid):null;
  if(cid&&!nw)return{ok:false,msg:"No encontré ese capítulo."};
  if(nw&&nw.done&&p.cap!==cid)return{ok:false,msg:"Ese capítulo ya está cerrado: reábrelo para sumarle misiones."};
  if(cur&&cur.done&&p.cap!==(cid||""))return{ok:false,msg:"Su capítulo está cerrado: reábrelo para mover sus misiones."};
  if((p.cap||"")===(cid||""))return{ok:true,msg:""};
  const ok=await rmPut([[pid,{cap:cid||undefined}]]);return ok?{ok:true,msg:nw?"Misión asignada a «"+short(nw.name,40)+"».":"Misión sin capítulo."}:{ok:false,msg:"No se pudo guardar. Revisa tu conexión."}}
async function rmCapOp(kind,id,arg){const D=rmDoc(),fail=m=>({ok:false,msg:m}),sv="No se pudo guardar. Revisa tu conexión.";
  if(kind==="add"){const name=rmCut(arg&&arg.name,60),aim=rmCut(arg&&arg.aim,160);if(!name)return fail("Ponle nombre al capítulo.");
    if(D.chs.length>=RM_MAXCHS)return fail("Máximo "+RM_MAXCHS+" capítulos.");if(D.chs.some(c=>rmK(c.name)===rmK(name)))return fail("Ya tienes un capítulo con ese nombre.");
    const c={id:"c"+Date.now().toString(36)+Math.random().toString(36).slice(2,4),name,at:nowISO()};if(aim)c.aim=aim;
    const ok=await rumboPut(d=>{d.chs=(Array.isArray(d.chs)?d.chs:[]).concat([c])},"Capítulo «"+short(name,40)+"» creado.");return ok?{ok:true,msg:"",id:c.id}:fail(sv)}
  const c=D.chs.find(x=>x.id===id);if(!c)return fail("No encontré ese capítulo.");const P=rmCapProg(c);
  if(kind==="close"){if(c.done)return fail("Ese capítulo ya está cerrado.");if(!P.ready)return fail("Todavía no se puede cerrar: "+P.why.toLowerCase()+".");
    const rel=RM_RELICS.find(r=>!D.chs.some(x=>x.done&&x.relic===r.k))||RM_RELICS[D.chs.filter(x=>x.done).length%RM_RELICS.length],cid="l"+Date.now().toString(36)+Math.random().toString(36).slice(2,4);
    const ok=await rumboPut(d=>{const x=d.chs.find(z=>z.id===id);x.done=nowISO();x.relic=rel.k},"Capítulo «"+short(c.name,40)+"» cerrado · reliquia: "+rel.name+".",()=>del("changelog/"+cid));
    if(!ok)return fail(sv);save("changelog/"+cid,{date:today(),text:"Rumbo: cerraste el capítulo «"+short(c.name,60)+"» — reliquia: "+rel.name});
    chapterCeremony(Object.assign({},c,{done:nowISO(),relic:rel.k}));return{ok:true,msg:"",relic:rel.k}}
  if(kind==="reopen"){if(!c.done)return fail("Ese capítulo no está cerrado.");const ok=await rumboPut(d=>{const x=d.chs.find(z=>z.id===id);delete x.done;delete x.relic},"Capítulo «"+short(c.name,40)+"» reabierto: la reliquia vuelve cuando lo cierres.");return ok?{ok:true,msg:""}:fail(sv)}
  if(kind==="del"){if(c.done)return fail("Un capítulo cerrado no se quita: reábrelo primero.");if(P.ms.length)return fail("Tiene misiones asignadas: muévelas antes de quitarlo.");
    const ok=await rumboPut(d=>{d.chs=(d.chs||[]).filter(z=>z.id!==id)},"Capítulo «"+short(c.name,40)+"» quitado.");return ok?{ok:true,msg:""}:fail(sv)}
  return fail("Acción desconocida.")}
/* ceremonia de capítulo: reutiliza por composición la de ascenso de rango (mismas clases .rkcer/.rkc-*, mismo RKC, 9 s, clic tras 1.5 s y Esc) con la reliquia en lugar del avatar */
function chapterCeremony(c,opt){opt=opt||{};rankCeremonyClose(true);const rel=RM_RELICS.find(r=>r.k===c.relic)||RM_RELICS[0],o=document.createElement("div");
  o.className="rkcer rm-cer";o.setAttribute("role","dialog");o.setAttribute("aria-label","Capítulo cerrado: "+c.name);o.style.setProperty("--rk",rel.col);
  o.innerHTML='<div class="rkc-bg"></div><div class="rkc-in"><small class="rkc-small">'+(opt.preview?"Vista previa · ":"")+'Capítulo cerrado</small><div class="rkc-av"><span class="rkc-halo" aria-hidden="true"></span><span class="rkc-rel" aria-hidden="true">'+rel.svg+'</span></div><h2 class="rkc-name rkc-cn">'+esc(c.name)+'</h2><div class="rkc-lv">Reliquia · '+esc(rel.name)+'</div><p class="rkc-odin"><b>Jano</b>«'+esc(rel.line)+'»</p><span class="rkc-x">Toca o pulsa Esc para cerrar</span></div>';
  document.body.appendChild(o);const t0=performance.now();K.RKC={el:o,t:setTimeout(()=>rankCeremonyClose(),9000),t0};
  o.addEventListener("click",()=>{if(performance.now()-t0>1500||reduced)rankCeremonyClose()});
  if(!reduced){setTimeout(()=>{if(K.RKC&&K.RKC.el===o){const a=o.querySelector(".rkc-av");spark(a,34,[rel.col,"#FFE9A6","#FFFFFF"],{r:150,lift:10})}},2900)}
  return o}

/* ---- decisiones escritas (también pasan por el Umbral) ---- */
async function rmDecSave(){const d=RM_UI.dec;if(!d||!String(d.t||"").trim())return{ok:false,msg:"Escribe la decisión."};
  const t=rmCut(d.t,200),v=umVerdict("dec",t,{h:d.h}),e={id:"d"+Date.now().toString(36)+Math.random().toString(36).slice(2,4),t,v:v.v,why:v.why.map(x=>rmCut(x,220)),at:nowISO()};
  if(v.h)e.h=v.h;if(d.j&&d.j.v&&d.j.t===d.t)e.j={v:d.j.v,why:rmCut(d.j.why,200)};
  const ok=await rumboPut(x=>{x.dec=[e].concat(Array.isArray(x.dec)?x.dec:[]).slice(0,RM_MAXDEC)},"Decisión anotada · Umbral: "+v.lab+".");
  if(!ok)return{ok:false,msg:"No se pudo guardar. Revisa tu conexión."};RM_UI.dec={t:"",h:"",ev:false,j:null};return{ok:true,msg:"",id:e.id}}
async function rmDecDel(id){const ok=await rumboPut(x=>{x.dec=(Array.isArray(x.dec)?x.dec:[]).filter(z=>z.id!==id)},"Decisión quitada.");return ok?{ok:true,msg:""}:{ok:false,msg:"No se pudo guardar. Revisa tu conexión."}}

/* ---- «Pedir veredicto a Jano»: UNA llamada bajo demanda (tipo «rumbo», modelo rápido). Nada se guarda por sí solo; caller = simulador para pruebas ---- */
async function rmJanoVerdict(info,caller){info=info||{};
  if(RM_UI.busy)return{ok:false,msg:"Jano ya está pensando en otra cosa."};
  if(!caller&&(typeof K.sample==="undefined"||!K.sample||(typeof K.sampleOff!=="undefined"&&K.sampleOff)))return{ok:false,msg:"Para pedir el veredicto de Jano se necesita Claude disponible."};
  const p=info.p||null,txt=String(info.text||"").trim(),kind=info.kind||"dec";if(!p&&!txt)return{ok:false,msg:"Escribe primero la decisión."};
  const v=umVerdict(kind,p||txt,{h:info.h}),m=rmModel();RM_UI.busy="um";if(K.VIEW==="rumbo")renderRumbo();
  try{let base="";try{base=BASEP()}catch(e){}
    const hw=rmDoc().hw,hs=x=>Number(x.hrs)>0?" ("+rmFmt(x.hrs)+" h/sem)":"",act=(m.main?["principal «"+short(m.main.title,50)+"»"+hs(m.main)]:[]).concat(m.par.map(x=>"en paralelo «"+short(x.title,50)+"»"+hs(x)));
    const sk=(S.skills||[]).filter(s=>s&&(s.level==="practica"||s.level==="probada")).slice(0,12).map(s=>s.name+" ("+s.level+")").join("; ");
    const from=addDays(today(),-6),lg=Object.keys(S.days||{}).filter(d=>d>=from).sort().map(d=>{const t=short(logOf(S.days[d]).hice,140);return t?d+": "+t:""}).filter(Boolean).join(" | ");
    const que=p?(kind==="main"?"El usuario quiere hacer PRINCIPAL la misión «"+p.title+"»":"El usuario quiere tomar EN PARALELO la misión «"+p.title+"»")+(p.area?" · área "+p.area:"")+(p.stack?" · herramientas: "+p.stack:"")+(p.goal?"\nDe qué trata: "+short(p.goal,300):"")+(p.next?"\nSiguiente paso anotado: "+short(p.next,160):""):"El usuario quiere anotar esta decisión: «"+short(txt,200)+"»";
    const pr=base+"\n\nEres Jano, guardián del rumbo profesional del usuario. Meta del usuario: "+(rmGoal()||"(sin definir)")+". Horas por semana que tiene para sus misiones: "+(hw?rmFmt(hw):"(sin declarar)")+".\n"+que+"\n"+
      "Misiones activas hoy: "+(act.length?act.join("; "):"ninguna")+". Horas por semana que costaría: "+(v.h?rmFmt(v.h):"sin declarar")+".\n"+
      "Lo que el usuario practica de verdad (habilidades): "+(sk||"(sin datos)")+".\nLo que hizo en los últimos 7 días (bitácora): "+(lg||"(sin entradas)")+"\n"+
      "Veredicto local por palabras (puede equivocarse; compáralo con tu criterio): "+v.lab+" · "+v.why.join(" ")+"\n"+
      "Da TU veredicto: «Alineada» (mueve su meta y cabe en su tiempo), «Dispersa» (mueve algo, pero abre otro frente o no cabe) o «Desvío» (no mueve su meta). Cita datos concretos de arriba y no inventes nada.\n"+
      "Responde solo con JSON: {\"veredicto\":\"Alineada|Dispersa|Desvío\",\"razon\":\"una o dos frases completas, máximo 220 caracteres\",\"sugerencia\":\"qué haría en su lugar, una frase de máximo 140 caracteres\"}";
    const r=await (caller||(q=>K.callJson(q,"quick",{kind:"rumbo",need:["veredicto"]})))(pr);
    const raw=umNorm(r&&r.veredicto),jv=/alinead/.test(raw)?"al":/dispers/.test(raw)?"di":/desvi/.test(raw)?"de":"";
    if(!jv)return{ok:false,msg:"Jano no dio un veredicto claro: inténtalo de nuevo."};
    const cl=x=>String(x||"").replace(/\s*(?:…|\.{3,})\s*$/,"");
    return{ok:true,v:jv,why:rmCut(cl(r.razon),240),tip:rmCut(cl(r.sugerencia),160),prompt:pr}}
  catch(e){return{ok:false,msg:errCopy(e)}}
  finally{RM_UI.busy="";if(K.VIEW==="rumbo")renderRumbo()}}
/* ---- pantalla ---- */
function rmChipHTML(p){const s=rmState(p),n=rmSteps(p).length,pr=n?`<span class="chip">${rmDone(p)}/${n} pasos</span>`:"";
  return(s==="avail"||s==="done"?"":`<span class="chip rm-s-${s}">${RM_ST[s]}</span>`)+pr}
function rmOrigin(p){const s=String(p.source||"");if(!s)return"";if(s==="nota")return"Idea de la Nota rápida";
  if(s.startsWith("agente:")){const w=MYTH[s.slice(7)];return"Propuesta de "+(w?w.god:"un agente")}return"Propuesta"}
function rmStepsHTML(p){const st=rmSteps(p),cur=st.findIndex(s=>!s.done),id=esc(p.id);
  const li=st.map((s,i)=>{const ed=RM_UI.edit===s.id,sid=esc(s.id);
    return`<li class="rm-st${s.done?" done":""}${i===cur?" cur":""}${RM_UI.pop===s.id?" pop":""}">
      <button type="button" class="rm-star" data-rm="tog" data-id="${id}" data-sid="${sid}" aria-pressed="${!!s.done}" aria-label="${s.done?"Desmarcar":"Cumplir"} el paso: ${esc(s.t)}">${s.done?"★":"☆"}</button>
      ${ed?`<form class="rm-sedit" data-rmf="sedit" data-id="${id}" data-sid="${sid}"><input type="text" maxlength="${RM_STEP_MAX}" value="${esc(s.t)}" aria-label="Editar el paso" data-rmin="edit:${sid}"><button class="btn" type="submit">OK</button></form>`
        :`<span class="rm-stt">${T(s.t)}${s.by==="jano"?` <span class="chip rm-by">Jano</span>`:""}</span>`}
      <span class="rm-ctl"><button type="button" class="btn ghost" data-rm="sup" data-id="${id}" data-sid="${sid}" aria-label="Subir el paso"${i===0?" disabled":""}>↑</button><button type="button" class="btn ghost" data-rm="sdn" data-id="${id}" data-sid="${sid}" aria-label="Bajar el paso"${i===st.length-1?" disabled":""}>↓</button><button type="button" class="btn ghost" data-rm="sedit" data-id="${id}" data-sid="${sid}" aria-label="Editar el paso">✎</button><button type="button" class="btn ghost" data-rm="sdel" data-id="${id}" data-sid="${sid}" aria-label="Quitar el paso">×</button></span></li>`}).join("");
  const busy=RM_UI.busy===p.id,pr=RM_UI.prop&&RM_UI.prop.id===p.id?RM_UI.prop:null;
  return(st.length?`<ol class="rm-route">${li}</ol>`:`<p class="hint">Sin pasos todavía. Escríbelos o pídele a Jano que la divida.</p>`)+
    `<form class="rm-add" data-rmf="stepadd" data-id="${id}"><input type="text" maxlength="${RM_STEP_MAX}" placeholder="Nuevo paso…" aria-label="Nuevo paso" data-rmin="add:${id}"><button class="btn" type="submit">Agregar paso</button><button class="btn" type="button" data-rm="split" data-id="${id}"${busy||st.length>=RM_MAXSTEPS?" disabled":""}>${busy?"Jano está pensando…":"Dividir con Jano"}</button></form>`+
    (pr?`<div class="rm-prop"><strong>Jano propone</strong><ul>${pr.items.map((x,i)=>`<li><label><input type="checkbox" data-rmp="${i}"${x.on?" checked":""}> ${T(x.t)}</label></li>`).join("")}</ul><div class="row"><button class="btn primary" type="button" data-rm="padd">Agregar los marcados</button><button class="btn ghost" type="button" data-rm="pno">Descartar</button></div></div>`:"")}
function rmAskHTML(p){return RM_UI.ask===p.id?`<form class="rm-ask" data-rmf="drop" data-id="${esc(p.id)}"><label class="field">¿Por qué la dejas? (una línea; Jano la registra)<input type="text" maxlength="160" required data-rmin="drop:${esc(p.id)}"></label><div class="row"><button class="btn danger" type="submit">Confirmar abandono</button><button class="btn ghost" type="button" data-rm="askx">Cancelar</button></div></form>`:""}
function rmMainHTML(p){const st=rmSteps(p),n=st.length,d=rmDone(p),a=areaOf(p),id=esc(p.id),g=rmGain(p);
  return`<div class="card rm-main stack"><div class="row between"><span class="chip ok">★ Misión principal</span><span class="chip" style="color:${ACOL[a]}">${esc(a)}</span></div>
    <h2 class="rm-title">${T(p.title)}</h2>${p.goal?`<p class="hint">${T(short(p.goal,260))}</p>`:""}
    <div class="row"><span class="chip">${d}/${n} pasos</span><span class="chip">Recompensa: +${g} XP al completarla</span><span class="chip">+${RM_XP_STEP} XP por paso (hasta ${RM_XP_CAP} al día)</span>${p.due?`<span class="chip warn">Meta: ${esc(pretty(p.due))}</span>`:""}${rmChipsHTML(p,"main")}</div>
    ${rmStepsHTML(p)}
    ${rmMetaRowHTML(p,"main")}
    <div class="row"><button class="btn primary" type="button" data-rm="done" data-id="${id}">Completar misión</button><button class="btn" type="button" data-rm="pause" data-id="${id}">Pausar</button><button class="btn" type="button" data-rm="avail" data-id="${id}">Dejar disponible</button><button class="btn ghost" type="button" data-rm="edit" data-id="${id}">Detalles</button><button class="btn danger" type="button" data-rm="ask" data-id="${id}">Abandonar</button></div>${rmAskHTML(p)}</div>`}
function rmCardHTML(p,s,t){const a=areaOf(p),id=esc(p.id),r=rmRel(p,t),n=rmSteps(p).length,o=rmOrigin(p),B=(k,l,c)=>`<button class="btn${c?" "+c:""}" type="button" data-rm="${k}" data-id="${id}">${l}</button>`;
  const acts={avail:B("main","Hacer principal","primary")+B("par","Tomar en paralelo")+B("ask","Abandonar","danger"),
    par:B("main","Hacer principal","primary")+B("avail","Dejar disponible")+B("pause","Pausar")+B("ask","Abandonar","danger"),
    pause:B("main","Hacer principal","primary")+B("avail","Dejar disponible")+B("ask","Abandonar","danger"),
    drop:B("retake","Retomar"),done:B("reopen","Reabrir")}[s]||"";
  const body=s==="drop"?`<p class="hint">Motivo: ${T((p.drop&&p.drop.why)||"sin motivo")}</p>`:"";
  return`<div class="card rm-card stack"><div class="row between"><span class="chip rm-s-${s}">${RM_ST[s]}</span><span class="chip" style="color:${ACOL[a]}">${esc(a)}</span></div>
    <div class="rm-t">${T(p.title)}</div>${o?`<div class="muted rm-o">${esc(o)}</div>`:""}${p.goal&&s!=="drop"?`<div class="muted rm-o">${T(short(p.goal,110))}</div>`:""}
    <div class="row">${s==="done"||s==="drop"?"":`<span class="chip" title="60 % afinidad con tu meta (${r.al} %) + 40 % urgencia (${r.ur} %)">Relevancia ${r.score}</span>`}${n?`<span class="chip">${rmDone(p)}/${n} pasos</span>`:""}${p.due&&s!=="done"?`<span class="chip warn">${esc(pretty(p.due))}</span>`:""}${rmChipsHTML(p,s)}</div>${body}
    ${s==="done"||s==="drop"?"":`<details data-rmo="${id}"${RM_UI.open[p.id]?" open":""}><summary>Pasos${n?" ("+rmDone(p)+"/"+n+")":""}</summary>${rmStepsHTML(p)}</details>`}
    ${rmMetaRowHTML(p,s)}
    <div class="row">${acts}${s==="done"||s==="drop"?"":B("edit","Detalles","ghost")}</div>${rmAskHTML(p)}${rmUmHTML(p)}</div>`}
function rmHeadHTML(g,pl){let src="";try{src=portrait("carrera")}catch(e){}
  return`<div class="card rm-head"><div class="rm-hrow">${src?`<img class="rm-port" src="${src}" alt="Jano">`:`<span class="rm-port ph" aria-hidden="true"></span>`}<div class="stack"><div class="row between"><h2>Jano</h2><span class="chip rm-lead">Jano lidera</span></div>
    <p class="rm-line">${T(rmLine(g))}</p><div class="row"><span class="chip rm-p rm-p-${pl.k}">${pl.lab}</span><span class="muted rm-pw">${esc(pl.why)} · ${pl.act} ${pl.act===1?"misión activa":"misiones activas"}</span></div>${rmGoalHTML()}</div></div></div>`}
/* ---- Entrega 2 · pantalla: meta, Umbral, decisiones y campaña ---- */
function rmVChip(v,t){return`<span class="chip rm-v rm-v-${v}">${esc(t||UM_LAB[v]||"")}</span>`}
function rmWhyHTML(v){return`<ul class="rm-why">${["¿Mueve tu meta?","¿Ya lo practicas?","¿Cuánto cuesta?"].map((q,i)=>`<li><b>${q}</b>${T((v.why&&v.why[i])||"")}</li>`).join("")}</ul>`}
function rmJanoHTML(j,wait){if(wait)return`<p class="hint rm-jwait" role="status">Jano está pensando…</p>`;
  return j?`<div class="rm-jano"><div class="row">${rmVChip(j.v)}<span class="muted">Veredicto de Jano</span></div><p>${T(j.why)}</p>${j.tip?`<p class="hint">Jano sugiere: ${T(j.tip)}</p>`:""}</div>`:""}
function rmUmTopHTML(v){return`<div class="rm-umtop">${rmVChip(v.v)}<span class="rm-sum">${T(v.sum)}</span></div>`}
/* horas por semana de las misiones activas contra el presupuesto */
function rmHoursHTML(){const H=umHours("par",null);
  if(H.hw==null)return`<span class="chip" title="Di cuántas horas por semana tienes para tus misiones y el Umbral mide si caben">Sin presupuesto de horas</span>`;
  return`<span class="chip${H.used>H.hw?" warn":""}" title="Horas por semana declaradas en tus misiones activas contra tu presupuesto">Activas: ${rmFmt(H.used)} de ${rmFmt(H.hw)} h/sem</span>`}
function rmGoalFormHTML(){const g=RM_UI.goalf;let pf={};try{pf=profOf()}catch(e){}
  return`<form class="rm-goalf stack" data-rmf="goal" aria-label="Editar tu meta">
    <label class="field">Tu meta (una o dos frases; la leen Jano y todos los agentes)<textarea maxlength="400" required data-rmgf="goal" data-rmin="gfg">${esc(g.goal)}</textarea></label>
    <div class="grid2"><label class="field">Fecha objetivo (opcional)<input type="date" value="${esc(g.date)}" data-rmgf="date" data-rmin="gfd"></label>
    <label class="field">Horas por semana para tus misiones (opcional)<input type="number" inputmode="decimal" min="0.5" max="${RM_HMAX}" step="0.5" value="${esc(g.hw)}" placeholder="p. ej. 6" data-rmgf="hw" data-rmin="gfh"></label></div>
    ${pf.hours&&!Number(g.hw)?`<p class="hint">En tu Perfil escribiste «${T(short(pf.hours,80))}»: súmalo y pon aquí el total por semana.</p>`:""}
    ${g.msg?`<p class="hint rm-hf" role="alert">${esc(g.msg)}</p>`:""}
    <div class="row"><button class="btn primary" type="submit">Guardar meta</button><button class="btn ghost" type="button" data-rm="goalx">Cancelar</button></div>
    <p class="hint">La meta se guarda en tu Perfil, igual que allá. Las horas son un presupuesto: el Umbral avisa cuando tus misiones activas lo pasan.</p></form>`}
function rmGoalHTML(){if(RM_UI.goalf)return rmGoalFormHTML();
  const goal=rmGoal();let pf={};try{pf=profOf()}catch(e){}
  if(!goal)return`<div class="rm-goal stack"><p class="hint">Aún no declaras tu meta: sin ella el Umbral no puede medir si una misión te acerca a ella.</p><div class="row"><button class="btn" type="button" data-rm="goal">Definir mi meta</button></div></div>`;
  let dl="";if(/^\d{4}-\d{2}-\d{2}$/.test(pf.goalDate||"")){const n=rmDays(pf.goalDate,today());
    dl=n>=0?`<span class="chip${n<=30?" warn":""}">${esc(pretty(pf.goalDate))} · ${n===0?"es hoy":"faltan "+n+(n===1?" día":" días")}</span>`:`<span class="chip bad">${esc(pretty(pf.goalDate))} · ya pasó</span>`}
  return`<div class="rm-goal stack"><p class="hint">Tu meta: ${T(short(goal,200))}</p><div class="row">${dl}${rmHoursHTML()}<button class="btn ghost" type="button" data-rm="goal">Editar meta</button></div></div>`}
/* el panel del Umbral dentro de la tarjeta de la misión: la parte que cambia al escribir las horas vive en .rm-um-dyn (se rehace en su lugar, sin tocar el campo) */
function rmUmDynHTML(p){const u=RM_UI.um,v=umVerdict(u.kind,p,{h:u.h}),wait=RM_UI.busy==="um",id=esc(p.id),ok=v.v==="al";
  return`${rmUmTopHTML(v)}${rmWhyHTML(v)}${rmJanoHTML(u.j,wait)}${RM_UI.hf?`<p class="hint rm-hf" role="alert">${esc(RM_UI.hf)}</p>`:""}<div class="row"><button class="btn${ok?" primary":""}" type="button" data-rm="umgo" data-id="${id}">${ok?"Confirmar":"Tomarla igual"}</button><button class="btn" type="button" data-rm="umj" data-id="${id}"${RM_UI.busy?" disabled":""}>${wait?"Jano está pensando…":"Pedir veredicto a Jano"}</button><button class="btn ghost" type="button" data-rm="umx" data-id="${id}">Cancelar</button></div>`}
function rmUmHTML(p){const u=RM_UI.um;if(!u||u.id!==p.id)return"";const s=rmState(p);if(s==="done"||s==="drop"||s==="main"||(u.kind==="par"&&s==="par"))return"";
  const id=esc(p.id),sv=Number(p.hrs)>0?rmFmt(p.hrs):"";
  return`<div class="rm-um stack" role="group" aria-label="Umbral de Jano" tabindex="-1" data-umid="${id}"><div class="row between"><strong>Umbral de Jano</strong><span class="muted">${u.kind==="main"?"Para hacerla principal":"Para tomarla en paralelo"}</span></div>
    <label class="field">Horas por semana que le darías<input type="number" inputmode="decimal" min="0.5" max="${RM_HMAX}" step="0.5" value="${esc(u.h)}" placeholder="${sv?sv+" (guardadas)":"opcional"}" data-rmum="h" data-rmin="umh"></label>
    <div class="rm-um-dyn">${rmUmDynHTML(p)}</div></div>`}
/* el sello que dejó el Umbral cuando la tomaste (solo mientras está activa) */
function rmSealHTML(p,s){const u=p.um;if(!u||!UM_LAB[u.v]||(s!=="main"&&s!=="par"))return"";
  const d=u.at?pretty(ds(new Date(u.at))):"",jt=u.j&&UM_LAB[u.j.v]?" · Jano: "+UM_LAB[u.j.v]:"";
  return`<span class="chip rm-v rm-v-${u.v}" title="Veredicto del Umbral cuando la tomaste (${esc(d)})${esc(jt)}">${u.how==="igual"?"Tomada igual · ":"Umbral · "}${UM_LAB[u.v]}</span>`}
function rmChipsHTML(p,s){const c=p.cap&&rmDoc().chs.find(x=>x.id===p.cap);
  return rmSealHTML(p,s)+((s==="main"||s==="par")&&Number(p.hrs)>0?`<span class="chip" title="Horas por semana que le das">${rmFmt(p.hrs)} h/sem</span>`:"")+(c?`<span class="chip rm-capc" title="Capítulo">${T(short(c.name,28))}</span>`:"")}
function rmCapSelHTML(p){const D=rmDoc();if(!D.chs.length)return"";
  return`<label class="field sm rm-cap">Capítulo<select data-rmsel="cap" data-id="${esc(p.id)}" aria-label="Capítulo de la misión «${esc(short(p.title,40))}»"><option value="">Sin capítulo</option>${D.chs.map(c=>`<option value="${esc(c.id)}"${p.cap===c.id?" selected":""}${c.done&&p.cap!==c.id?" disabled":""}>${esc(short(c.name,40))}${c.done?" (cerrado)":""}</option>`).join("")}</select></label>`}
function rmMetaRowHTML(p,s){const id=esc(p.id),act=s==="main"||s==="par";
  const hrs=act?`<form class="rm-hrsf" data-rmf="hrs" data-id="${id}"><label class="field sm">Horas por semana<input type="number" inputmode="decimal" min="0.5" max="${RM_HMAX}" step="0.5" value="${Number(p.hrs)>0?esc(p.hrs):""}" placeholder="—" data-rmin="hrs:${id}" aria-label="Horas por semana de «${esc(short(p.title,40))}»"></label><button class="btn" type="submit">OK</button></form>`:"";
  const cs=rmCapSelHTML(p);return hrs||cs?`<div class="row rm-meta">${hrs}${cs}</div>`:""}
function rmNewCapHTML(){const cs=rmDoc().chs.filter(c=>!c.done);if(!cs.length)return"";
  return`<label class="field">Capítulo (opcional)<select id="rm-n-cap"><option value="">Sin capítulo</option>${cs.map(c=>`<option value="${esc(c.id)}">${esc(short(c.name,50))}</option>`).join("")}</select></label>`}
/* decisiones escritas: se miden igual que una misión y quedan con su veredicto */
function rmDecDynHTML(){const d=RM_UI.dec,t=String(d.t||"").trim(),wait=RM_UI.busy==="um";
  if(t.length<4)return`<p class="hint">Escribe la decisión y el Umbral la mide aquí mismo.</p>`;
  const v=umVerdict("dec",t,{h:d.h}),j=d.j&&d.j.t===d.t?d.j:null;
  return`${rmUmTopHTML(v)}${rmWhyHTML(v)}${rmJanoHTML(j,wait)}<div class="row"><button class="btn primary" type="submit">Anotar decisión</button><button class="btn" type="button" data-rm="decj"${RM_UI.busy?" disabled":""}>${wait?"Jano está pensando…":"Pedir veredicto a Jano"}</button></div>`}
function rmDecHTML(){const D=rmDoc(),d=RM_UI.dec;
  const hist=D.dec.map(x=>`<li class="rm-dh"><div class="row between"><span class="rm-dht">${T(x.t)}</span><span class="row">${UM_LAB[x.v]?rmVChip(x.v):""}${x.j&&UM_LAB[x.j.v]?`<span class="chip" title="${esc(x.j.why||"")}">Jano: ${esc(UM_LAB[x.j.v])}</span>`:""}<button type="button" class="btn ghost" data-rm="decdel" data-id="${esc(x.id)}" aria-label="Quitar la decisión «${esc(short(x.t,40))}»">×</button></span></div>
    <details><summary>Por qué</summary>${rmWhyHTML({why:Array.isArray(x.why)?x.why:[]})}${x.j&&x.j.why?`<p class="hint">Jano: ${T(x.j.why)}</p>`:""}</details>
    <span class="muted rm-dhd">${esc(x.at?pretty(ds(new Date(x.at))):"")}${x.h?" · "+rmFmt(x.h)+" h/sem":""}</span></li>`).join("");
  return`<details class="card rm-fold rm-dec" data-rmo="dec"${RM_UI.open.dec?" open":""}><summary>Decisiones al Umbral (${D.dec.length})</summary><div class="stack">
    <p class="hint">Antes de aceptar algo nuevo (un curso, un cliente, un proyecto), escríbelo aquí: el Umbral lo mide contra tu meta, lo que ya practicas y tus horas, y queda anotado con su veredicto.</p>
    <form class="stack" data-rmf="dec"><label class="field">La decisión<input type="text" maxlength="200" required placeholder="p. ej. Aprender Rust este mes" value="${esc(d.t)}" data-rmdec="t" data-rmin="dect"></label>
      <label class="field sm">Horas por semana (opcional)<input type="number" inputmode="decimal" min="0.5" max="${RM_HMAX}" step="0.5" value="${esc(d.h)}" data-rmdec="h" data-rmin="dech"></label>
      <div class="rm-dec-dyn">${rmDecDynHTML()}</div></form>
    ${hist?`<ul class="rm-decs">${hist}</ul>`:""}</div></details>`}
/* campaña: capítulos con avance, cierre con ceremonia y la vitrina de reliquias */
function rmRelicsHTML(own){return`<div class="rm-relics" role="list">${RM_RELICS.map(r=>{const c=own.get(r.k);
  return c?`<div class="rm-relic own" role="listitem" style="--rk:${r.col}" title="${esc(r.name+" · "+c.name)}"><span class="rm-ri">${r.svg}</span><b>${esc(r.name)}</b><small>${esc(short(c.name,22))}</small></div>`
    :`<div class="rm-relic" role="listitem" aria-label="Reliquia por ganar"><span class="rm-ri">${RM_SVG('<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.7M12 17h.01"/>')}</span><b>???</b></div>`}).join("")}</div>`}
function rmCampHTML(){const D=rmDoc(),list=S.projects||[],own=new Map(D.chs.filter(c=>c.done&&c.relic).map(c=>[c.relic,c])),full=D.chs.length>=RM_MAXCHS,nc=RM_UI.nc;
  const items=D.chs.map(c=>{const P=rmCapProg(c,list),id=esc(c.id),pct=c.done?100:P.pct,rel=c.done?RM_RELICS.find(r=>r.k===c.relic):null;
    const ms=P.ms.map(p=>`<li><span class="chip rm-s-${rmState(p)}">${RM_ST[rmState(p)]}</span> <span class="rm-chmt">${T(short(p.title,70))}</span></li>`).join("");
    return`<div class="rm-ch${c.done?" done":""}"><div class="row between"><strong class="rm-chn">${T(c.name)}</strong>${c.done?`<span class="chip ok">Cerrado${rel?" · "+esc(rel.name):""}</span>`:`<span class="chip">${P.dn}/${P.live} ${P.live===1?"misión":"misiones"}</span>`}</div>
      ${c.aim?`<p class="hint">${T(c.aim)}</p>`:""}
      <div class="rm-bar" role="progressbar" aria-label="Avance del capítulo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
      ${ms?`<ul class="rm-chms">${ms}</ul>`:`<p class="hint">Sin misiones: asígnalas desde cada misión, en «Capítulo».</p>`}
      <div class="row">${c.done?`<button class="btn" type="button" data-rm="chreopen" data-id="${id}">Reabrir</button><button class="btn ghost" type="button" data-rm="chcer" data-id="${id}">Ver la ceremonia</button>`:`<button class="btn primary" type="button" data-rm="chclose" data-id="${id}"${P.ready?"":" disabled"}>Cerrar capítulo</button>${P.ms.length?"":`<button class="btn danger" type="button" data-rm="chdel" data-id="${id}">Quitar</button>`}`}</div>
      ${!c.done&&!P.ready?`<p class="hint">${esc(P.why)}.</p>`:""}</div>`}).join("");
  return`<details class="card rm-fold rm-camp" data-rmo="camp"${RM_UI.open.camp?" open":""}><summary>Campaña · capítulos (${D.chs.length}) · reliquias ${own.size} de ${RM_RELICS.length}</summary><div class="stack">
    <p class="hint">Un capítulo agrupa las misiones que cierran una etapa de tu meta. Al cerrarlo, Jano lo celebra y ganas una reliquia. No da XP: el XP ya lo dan tus pasos y tus misiones.</p>
    ${items}
    <form class="rm-ncf" data-rmf="chadd"><label class="field grow">Nuevo capítulo<input type="text" maxlength="60" required placeholder="p. ej. Primer ingreso por consultoría" value="${esc(nc.name)}" data-rmnc="name" data-rmin="ncn"${full?" disabled":""}></label><label class="field grow">Qué cierra (opcional)<input type="text" maxlength="160" placeholder="p. ej. Un cliente pagando" value="${esc(nc.aim)}" data-rmnc="aim" data-rmin="nca"${full?" disabled":""}></label><button class="btn" type="submit"${full?" disabled":""}>Crear capítulo</button></form>
    ${full?`<p class="hint">Llegaste al máximo de ${RM_MAXCHS} capítulos.</p>`:""}
    <h3 class="rm-h">Reliquias</h3>${rmRelicsHTML(own)}</div></details>`}
function renderRumbo(){const el=$("rm-body");if(!el)return;
  const ae=document.activeElement;if(ae&&el.contains(ae)&&/^(INPUT|TEXTAREA)$/.test(ae.tagName)&&ae.type!=="checkbox"&&ae.value)return;
  const fk=ae&&el.contains(ae)&&ae.dataset?ae.dataset.rmin:"",g=rmModel(),t=today(),pl=rmPulse(g,t);
  let h=rmHeadHTML(g,pl);
  h+=`<div class="row between"><div class="filters"><span class="muted">Ordenar las demás:</span><button type="button" data-rm="sort" data-v="rel" aria-pressed="${RM_UI.sort==="rel"}">Por relevancia</button><button type="button" data-rm="sort" data-v="apar" aria-pressed="${RM_UI.sort==="apar"}">Por aparición</button></div><button class="btn primary" type="button" data-rm="new">+ Nueva misión</button></div>`;
  if(RM_UI.form)h+=`<form class="card stack" data-rmf="new"><h2>Nueva misión</h2><div class="grid2"><label class="field">Nombre<input type="text" id="rm-n-title" required maxlength="90"></label><label class="field">Área<select id="rm-n-area">${AREAS.map(a=>`<option>${a}</option>`).join("")}</select></label></div><label class="field">De qué trata<textarea id="rm-n-goal" maxlength="300"></textarea></label>${rmNewCapHTML()}<div class="row"><button class="btn primary" type="submit">Crear misión</button><button class="btn ghost" type="button" data-rm="newx">Cancelar</button></div><p class="hint">Queda disponible; tú decides si la haces principal.</p></form>`;
  h+=g.main?rmMainHTML(g.main):`<div class="card rm-empty stack"><h2>Sin misión principal</h2><p class="hint">Elige una de las misiones de abajo con «Hacer principal» (la principal va en grande, con sus pasos) o crea una nueva. Tus proyectos ya son misiones: no hay que copiar nada.</p></div>`;
  const sec=(title,arr,s,extra)=>arr.length?`<div class="stack"><div class="row between"><h3 class="rm-h">${title}</h3><span class="chip">${arr.length}${extra||""}</span></div><div class="rm-grid">${rmSort(arr,t).map(p=>rmCardHTML(p,s,t)).join("")}</div></div>`:"";
  h+=sec("En paralelo",g.par,"par"," de "+RM_MAXPAR)+sec("Disponibles",g.avail,"avail")+sec("En pausa",g.pause,"pause");
  const fold=(title,arr,s)=>arr.length?`<details class="card rm-fold"><summary>${title} (${arr.length})</summary><div class="rm-grid">${rmSort(arr,t).map(p=>rmCardHTML(p,s,t)).join("")}</div></details>`:"";
  h+=rmDecHTML()+rmCampHTML()+fold("Completadas",g.done,"done")+fold("Abandonadas",g.drop,"drop");
  if(el.__h!==h){el.innerHTML=h;el.__h=h;if(fk){const n=el.querySelector('[data-rmin="'+fk+'"]');if(n)n.focus()}}}
$("rm-body").addEventListener("click",async e=>{const b=e.target.closest("[data-rm]");if(!b||b.disabled)return;const a=b.dataset.rm,id=b.dataset.id;let r=null;rmBlur();
  if(a==="sort"){RM_UI.sort=b.dataset.v;try{localStorage.setItem("kasanov:rumbo:v1",JSON.stringify({sort:RM_UI.sort}))}catch(x){}}
  else if(a==="new")RM_UI.form=true;else if(a==="newx")RM_UI.form=false;
  else if(a==="ask")RM_UI.ask=RM_UI.ask===id?"":id;else if(a==="askx")RM_UI.ask="";
  else if(a==="main"||a==="par"){r=await rmTake(a,id);if(r&&r.panel)rmFocusUm()}
  else if(a==="avail"||a==="pause"||a==="done"||a==="reopen"){r=await rmOp(a,id);if(r&&r.ok&&RM_UI.um&&RM_UI.um.id===id)RM_UI.um=null}
  else if(RM_A2.has(a))r=await rmAct2(a,b,id);
  else if(a==="retake")r=await rmOp("avail",id);
  else if(a==="tog")r=await rmStepOp(id,"toggle",b.dataset.sid);
  else if(a==="sup"||a==="sdn")r=await rmStepOp(id,"mv",b.dataset.sid,a==="sup"?-1:1);
  else if(a==="sedit")RM_UI.edit=RM_UI.edit===b.dataset.sid?"":b.dataset.sid;
  else if(a==="sdel")r=await rmStepOp(id,"del",b.dataset.sid);
  else if(a==="split"){const q=rmSplit(id);renderRumbo();r=await q}
  else if(a==="padd")r=await rmPropAdd();else if(a==="pno")RM_UI.prop=null;
  else if(a==="edit"){K.pEdit=id;show("proyectos");return}
  if(r&&r.msg&&!r.ok)toast(r.msg);
  renderRumbo()});
$("rm-body").addEventListener("submit",async e=>{const f=e.target.closest("[data-rmf]");if(!f)return;e.preventDefault();const k=f.dataset.rmf,id=f.dataset.id,inp=f.querySelector("input[type=text]");let r=null;
  if(RM_F2.has(k))r=await rmSubmit2(k,f,id);
  else if(k==="stepadd"){const v=inp.value;inp.value="";r=await rmStepOp(id,"add",v);if(!r.ok)inp.value=v}
  else if(k==="sedit"){r=await rmStepOp(id,"edit",f.dataset.sid,inp.value);if(r.ok)RM_UI.edit=""}
  else if(k==="drop"){r=await rmOp("drop",id,inp.value);if(r.ok)RM_UI.ask=""}
  else if(k==="new"){const title=short($("rm-n-title").value,90);if(!title)return;const now=nowISO();
    const np={title,area:$("rm-n-area").value,status:"idea",ms:"avail",goal:short($("rm-n-goal").value,300),stack:"",next:"",repo:"",learned:"",created:now,updated:now},cp=$("rm-n-cap");
    if(cp&&cp.value&&rmDoc().chs.some(c=>c.id===cp.value&&!c.done))np.cap=cp.value;
    const nid="p"+Date.now().toString(36);if(await save("projects/"+nid,np))rmHecho("projects",null,Object.assign({id:nid},np));
    RM_UI.form=false;toast("Misión creada: queda disponible.")}
  if(r&&r.msg&&!r.ok)toast(r.msg);
  if(k!=="stepadd"&&(!r||r.ok))rmBlur();   /* guardar con Enter dejaba el formulario abierto: el campo seguía con foco y la pantalla no se repintaba */
  renderRumbo()});
$("rm-body").addEventListener("change",e=>{const c=e.target.closest("input[data-rmp]");if(!c||!RM_UI.prop)return;const x=RM_UI.prop.items[+c.dataset.rmp];if(x)x.on=c.checked});
$("rm-body").addEventListener("toggle",e=>{const d=e.target;if(d&&d.dataset&&d.dataset.rmo)RM_UI.open[d.dataset.rmo]=d.open},true);
/* ---- Entrega 2 · acciones y formularios ---- */
const RM_A2=new Set(["umgo","umj","umx","goal","goalx","chclose","chreopen","chdel","chcer","decdel","decj"]);
const RM_F2=new Set(["goal","hrs","chadd","dec"]);
/* en Safari un botón no toma el foco al pulsarlo: se suelta el campo de texto para que la pantalla se pueda repintar */
function rmBlur(){const el=$("rm-body"),ae=document.activeElement;if(el&&ae&&ae.blur&&/^(INPUT|TEXTAREA)$/.test(ae.tagName)&&el.contains(ae))ae.blur()}
function rmFocusUm(){setTimeout(()=>{const n=document.querySelector("#rm-body .rm-um");if(n){try{n.scrollIntoView({block:"nearest",behavior:reduced?"auto":"smooth"})}catch(e){}try{n.focus({preventScroll:true})}catch(e){}}},40)}
/* al escribir las horas o la decisión se rehace SOLO la parte del veredicto (el campo y el foco no se tocan) */
function rmUmRefresh(){const u=RM_UI.um,p=u&&rmFind(u.id),el=$("rm-body");if(!p||!el)return;
  const box=[...el.querySelectorAll(".rm-um")].find(n=>n.dataset.umid===u.id);if(box){const d=box.querySelector(".rm-um-dyn");if(d){d.innerHTML=rmUmDynHTML(p);el.__h=""}}}
function rmDecRefresh(){const el=$("rm-body"),d=el&&el.querySelector(".rm-dec-dyn");if(d){d.innerHTML=rmDecDynHTML();el.__h=""}}
async function rmAct2(a,b,id){let r=null;
  if(a==="umgo"){const u=RM_UI.um;if(!u||u.id!==id)return{ok:true,msg:""};r=await rmTake(u.kind,id,{go:true,h:u.h})}
  else if(a==="umj"){const u=RM_UI.um,p=rmFind(id);if(!u||!p||u.id!==id)return{ok:true,msg:""};
    const j=await rmJanoVerdict({p,kind:u.kind,h:u.h});if(j.ok){if(RM_UI.um&&RM_UI.um.id===id)RM_UI.um.j={v:j.v,why:j.why,tip:j.tip};r={ok:true,msg:""}}else r=j}
  else if(a==="umx"){RM_UI.um=null;RM_UI.hf="";r={ok:true,msg:""}}
  else if(a==="goal"){let pf={};try{pf=profOf()}catch(e){}RM_UI.goalf={goal:rmGoal(),date:pf.goalDate||"",hw:rmDoc().hw||"",msg:""};r={ok:true,msg:""}}
  else if(a==="goalx"){RM_UI.goalf=null;r={ok:true,msg:""}}
  else if(a==="chclose"||a==="chreopen"||a==="chdel")r=await rmCapOp(a==="chclose"?"close":a==="chreopen"?"reopen":"del",id);
  else if(a==="chcer"){const c=rmDoc().chs.find(x=>x.id===id);if(c&&c.done)chapterCeremony(c,{preview:true});r={ok:true,msg:""}}
  else if(a==="decdel")r=await rmDecDel(id);
  else if(a==="decj"){const d=RM_UI.dec,t=String(d.t||"").trim();if(t.length<4)return{ok:false,msg:"Escribe primero la decisión."};
    const j=await rmJanoVerdict({text:t,kind:"dec",h:d.h});if(j.ok){RM_UI.dec.j={v:j.v,why:j.why,tip:j.tip,t:d.t};r={ok:true,msg:""}}else r=j}
  return r||{ok:true,msg:""}}
async function rmSubmit2(k,f,id){
  if(k==="goal"){const q=n=>f.querySelector('[data-rmgf="'+n+'"]'),g=RM_UI.goalf;if(!g)return{ok:true,msg:""};g.goal=q("goal").value;g.date=q("date").value;g.hw=q("hw").value;
    const r=await rmGoalSave({goal:g.goal,date:g.date,hw:g.hw});
    if(r.ok){RM_UI.goalf=null;toast(r.msg)}else g.msg=r.msg;return{ok:true,msg:""}}
  if(k==="hrs")return rmHoursOp(id,f.querySelector("input").value);
  if(k==="chadd"){const q=n=>f.querySelector('[data-rmnc="'+n+'"]'),nm=q("name").value,aim=q("aim").value,r=await rmCapOp("add",null,{name:nm,aim});
    if(r.ok)RM_UI.nc={name:"",aim:""};else{RM_UI.nc.name=nm;RM_UI.nc.aim=aim}return r}
  if(k==="dec"){const d=RM_UI.dec;d.t=f.querySelector('[data-rmdec="t"]').value;d.h=f.querySelector('[data-rmdec="h"]').value;return rmDecSave()}
  return{ok:false,msg:""}}
$("rm-body").addEventListener("input",e=>{const t=e.target;if(!t||!t.dataset)return;
  if(t.dataset.rmum==="h"&&RM_UI.um){RM_UI.um.h=t.value;RM_UI.hf="";rmUmRefresh()}
  else if(t.dataset.rmgf&&RM_UI.goalf)RM_UI.goalf[t.dataset.rmgf]=t.value;
  else if(t.dataset.rmdec&&RM_UI.dec){RM_UI.dec[t.dataset.rmdec]=t.value;rmDecRefresh()}
  else if(t.dataset.rmnc&&RM_UI.nc)RM_UI.nc[t.dataset.rmnc]=t.value});
$("rm-body").addEventListener("change",async e=>{const s=e.target.closest&&e.target.closest("select[data-rmsel]");if(!s)return;
  const r=await rmCapAssign(s.dataset.id,s.value);if(r&&r.msg)toast(r.msg);renderRumbo()});
/* P27 (v71) · el mapa de Jano: resumen corto de Rumbo para las misiones del Nexo. Local, sin IA, solo lectura, ≤800 caracteres.
   Misión principal, siguiente paso, pulso (días sin avance), capítulo y horas; presupuesto de horas; las demás activas; último Umbral y última decisión. */
function rmResumen(t){t=t||today();const g=rmModel(),m=g.main,pu=rmPulse(g,t),doc=rmDoc(),goal=rmGoal(),L=["RUMBO (lo arma la pieza Rumbo; solo lectura):"];
  L.push("Meta: "+(goal?short(goal,120):"sin meta declarada")+".");
  if(m){const st=rmSteps(m),cur=st.findIndex(s=>!s.done),ch=m.cap?doc.chs.find(c=>c.id===m.cap):null;
    L.push("Principal: «"+short(m.title,70)+"» · pulso "+pu.lab+" ("+pu.why+")"+(ch?" · capítulo «"+short(ch.name,40)+"»"+(ch.done?" (cerrado)":""):"")+(Number(m.hrs)>0?" · "+rmFmt(m.hrs)+" h/sem":"")+".");
    L.push("Siguiente paso: "+(cur>=0?"«"+short(st[cur].t,110)+"» (paso "+(cur+1)+" de "+st.length+")":st.length?"todos los pasos cumplidos: falta completarla":"sin pasos todavía")+".")}
  else L.push("Principal: ninguna (A la deriva).");
  if(doc.hw)L.push("Horas por semana para tus misiones: "+rmFmt(doc.hw)+".");
  L.push("Otras activas: "+(g.par.length?g.par.map(p=>"«"+short(p.title,50)+"» (paralela)").join(", "):"ninguna")+" · disponibles "+g.avail.length+" · en pausa "+g.pause.length+".");
  const um=(S.projects||[]).filter(p=>p.um&&p.um.v&&p.um.at).sort((a,b)=>String(b.um.at).localeCompare(String(a.um.at)))[0];
  if(um)L.push("Último Umbral: «"+short(um.title,50)+"» → "+(UM_LAB[um.um.v]||um.um.v)+" ("+String(um.um.at).slice(0,10)+(um.um.how==="igual"?", tomada igual":"")+(um.um.j&&UM_LAB[um.um.j.v]?"; Jano: "+UM_LAB[um.um.j.v]:"")+").");
  if(doc.dec[0])L.push("Última decisión al Umbral: «"+short(doc.dec[0].t,70)+"» → "+(UM_LAB[doc.dec[0].v]||doc.dec[0].v)+".");
  const s=L.join("\n");return s.length>800?s.slice(0,799)+"…":s}
KSN.rumboVivo={reliquia:k=>(RM_RELICS.find(x=>x.k===k)||{}).name||"",umbral:v=>UM_LAB[v]||v};   /* M3.1b: para narrar */
return {rmStepXP,rmChipHTML,renderRumbo,rmResumen,prueba:{rmCut,RM_STEP_MAX,rmModel,rmState,rmRel,rmPulse,rmLine,rmAdvance,rmOp,rmStepOp,rmStepXP,rmSplit,rmPropAdd,rmPut,rmSort,RM_UI,renderRumbo,rmGoal,rmDoc,rmFmt,umAlign,umPractice,umHours,umCell,umVerdict,umMap,umStem,rmTake,rmTakeGo,rmHoursOp,rmGoalSave,rmCapOp,rmCapAssign,rmCapProg,RM_RELICS,chapterCeremony,rmDecSave,rmDecDel,rmJanoVerdict,rumboPut,rmAct2,rmSubmit2,rmUmRefresh,rmUmHTML,rmCampHTML,rmDecHTML,rmGoalHTML,RM_MAXCHS,RM_MAXDEC}};
};
})();
