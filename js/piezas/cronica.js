/* Sistema KASANOV · pieza Crónica (M3.1b, v72, 2 dic 2026) · la pantalla de estadísticas del Perfil.
   Qué es: lee el registro de eventos (events/, que escribe SOLO el núcleo) y lo cuenta en tres partes: Hoy (línea de tiempo con hora,
   glifo del terreno y la frase que arma cada pieza con su narrar), Semana (actividad por día y barras por terreno con los contadores,
   y cuántos días lleva cada terreno sin tocar) y Récords (derivados, no guardados: días seguidos con avance en Rumbo, tu hora de avance
   y el día más activo). No escribe nada. También pinta la tarjeta técnica «Registro de eventos» de Diagnóstico.
   Cómo embona: se carga después de Rumbo y antes del script principal; declara su manifiesto y registra su fábrica. El index la conecta
   con pieza("cronica", …, crSust) y le pide pintar(el, resumen) al abrir el pliegue «Crónica» del Perfil y diag(el) en Diagnóstico.
   Escucha «hecho» del bus para repintar el día mientras la ves. Si este archivo no carga, el registro se sigue escribiendo igual (es
   del núcleo): el Perfil y Diagnóstico dicen «no disponible». */
(function () {
"use strict";
const KSN = window.KSN = window.KSN || {}; KSN.piezas = KSN.piezas || {};
if (KSN.nucleo && typeof KSN.nucleo.PIEZA === "function") KSN.nucleo.PIEZA({
  id: "cronica", nombre: "Crónica",
  que: "La pantalla de estadísticas del Perfil: lo que pasó hoy, tu semana por terreno y tus récords, leídos del registro de eventos. No escribe nada.",
  archivo: "js/piezas/cronica.js", css: "css/cronica.css", prefijo: "cr-",
  posee: [],
  lee: ["events/ (N.eventos: hechos y contadores por día)", "frases de cada pieza (N.narrar)", "estado del registro (N.eventosEstado)"],
  emite: [], escucha: ["hecho"],
  exporta: ["pintar", "diag", "resumen", "prueba"],
  pesoMax: 40
});
KSN.piezas.cronica = function (K) {
"use strict";
const {esc,today,addDays,pretty,pad,logErr,BUS} = window.KSN.nucleo;
const N = window.KSN.nucleo;
/* terrenos: a qué terreno pertenece cada colección (los contadores se guardan por colección y se agrupan al leer: derivar, no guardar).
   Los hechos finos traen su terreno en g (el id de la pieza que los derivó). */
const CR_T=[
  {k:"rumbo",n:"Rumbo",g:"◈",c:"#C69CFF",cols:["projects","rumbo"]},
  {k:"ritual",n:"Ritual",g:"☀︎",c:"#FF6F61",cols:["days","quests","config","patron","constellations","avatar"]},
  {k:"entreno",n:"Entreno",g:"⚔︎",c:"#FF9E6B",cols:["entreno"]},
  {k:"saber",n:"Saber",g:"✦",c:"#5AD1E8",cols:["skills","cards","inbox"]},
  {k:"finanzas",n:"Finanzas",g:"◉",c:"#5BE39A",cols:["finance","decisions"]},
  {k:"agenda",n:"Agenda",g:"◷",c:"#9DB4FF",cols:["agenda"]},
  {k:"listas",n:"Listas",g:"☰",c:"#FFD86B",cols:["lists"]},
  {k:"consejo",n:"Consejo",g:"⬢",c:"#FFE2A8",cols:["missions","chats","dossiers"]},
  {k:"sistema",n:"Sistema",g:"⚒︎",c:"#FFA23D",cols:["profile","system","usage","requests","reviews","changelog","signals"]}];
const CR_OTROS={k:"otros",n:"Otros",g:"·",c:"#8A93A6",cols:[]};
const crCol=col=>CR_T.find(t=>t.cols.includes(col))||CR_OTROS;
const crTer=g=>CR_T.find(t=>t.k===g)||CR_OTROS;
const CR_DIAS=28,CR_AV={"rumbo:paso":"done","rumbo:estado":"done","rumbo:capitulo":"close"};
const crAvance=r=>!!r&&CR_AV[r.k]===r.a;
const hhmm=t=>{const d=new Date(t);return isNaN(d)?"--:--":pad(d.getHours())+":"+pad(d.getMinutes())};
const kb=n=>(Math.round(n/102.4)/10).toLocaleString("es-MX")+" KB";
const pl=(n,a,b)=>n+" "+(n===1?a:b);
const CR={dias:{},t:0,leyendo:null,err:"",ver:0,el:null,sum:null,dg:null,dgT:0};

/* ---------- lectura: los últimos CR_DIAS días (los pasados se guardan en memoria; hoy se relee) ---------- */
function crCargar(nuevo){const hoy=today();
  if(CR.leyendo)return CR.leyendo;
  if(!nuevo&&Date.now()-CR.t<4000&&hoy in CR.dias)return Promise.resolve(CR.dias);
  const ds=[];for(let i=0;i<CR_DIAS;i++)ds.push(addDays(hoy,-i));
  CR.leyendo=Promise.all(ds.map(d=>!nuevo&&d!==hoy&&d in CR.dias?CR.dias[d]:N.eventos(d)))
    .then(r=>{const o={};ds.forEach((d,i)=>{o[d]=r[i]||null});CR.dias=o;CR.t=Date.now();CR.err="";return o})
    .catch(e=>{CR.err=String(e&&(e.code||e.message)||"error").slice(0,60);logErr("datos","Crónica: leer events/",e);throw e})
    .finally(()=>{CR.leyendo=null});
  return CR.leyendo}
/* lo que se cuenta de un día: tus escrituras por terreno (c: las que siguen a un toque o tecla tuyos), las que la app hizo sola (ca)
   y los hechos finos. La Crónica cuenta solo las tuyas: «por dónde caminaste» no se ensucia con lo que la app escribe al abrir */
function crDia(doc){const o={tot:0,ter:{},auto:0,n:0,h:[]};if(!doc)return o;
  for(const col in doc.c||{}){let s=0;for(const h in doc.c[col])s+=+doc.c[col][h]||0;const t=crCol(col).k;o.ter[t]=(o.ter[t]||0)+s;o.tot+=s}
  for(const col in doc.ca||{})for(const h in doc.ca[col])o.auto+=+doc.ca[col][h]||0;
  o.n=+doc.n||0;o.h=Array.isArray(doc.h)?doc.h:[];return o}
function crInicio(){const ks=Object.keys(CR.dias).filter(d=>CR.dias[d]).sort();return ks[0]||""}

/* ---------- récords (derivados, nunca guardados) ---------- */
function crRacha(){const hoy=today();let d=hoy,n=0;const av=x=>crDia(CR.dias[x]).h.some(crAvance);
  if(!av(hoy))d=addDays(hoy,-1);
  while(d in CR.dias&&av(d)){n++;d=addDays(d,-1)}
  return{n,hoy:av(hoy)}}
function crHora(){const c={};let tot=0;
  for(const d in CR.dias)crDia(CR.dias[d]).h.forEach(r=>{if(crAvance(r)){const h=new Date(r.t).getHours();c[h]=(c[h]||0)+1;tot++}});
  let best=-1;for(const h in c)if(best<0||c[h]>c[best])best=+h;
  return{tot,h:best,n:best<0?0:c[best]}}
function crPico(){let best="",bn=0;for(const d in CR.dias){const x=crDia(CR.dias[d]),v=x.tot+x.n;if(v>bn||(v===bn&&v&&d>best)){bn=v;best=d}}return{d:best,n:bn}}
function crPasosDia(){let best="",bn=0;for(const d in CR.dias){const v=crDia(CR.dias[d]).h.filter(r=>r.k==="rumbo:paso"&&r.a==="done").length;if(v>bn){bn=v;best=d}}return{d:best,n:bn}}

/* ---------- pintar ---------- */
function crGlifo(t){return`<span class="cr-g" style="--c:${t.c}" title="${esc(t.n)}" aria-hidden="true">${t.g}</span>`}
function crHoyHTML(){const hoy=today(),x=crDia(CR.dias[hoy]),filas=x.h.slice().reverse();
  if(filas.length){const L=filas.slice(0,40).map(r=>{const t=crTer(r.g),f=N.narrar(r)||r.k;
      return`<li><time class="num" datetime="${esc(r.t)}">${hhmm(r.t)}</time>${crGlifo(t)}<span class="cr-f"><span class="cr-sr">${esc(t.n)}: </span>${esc(f)}</span></li>`}).join("");
    return`<ol class="cr-tl">${L}</ol>${filas.length>40?`<p class="hint">y ${filas.length-40} más</p>`:""}${x.n>x.h.length?`<p class="hint">${pl(x.n-x.h.length,"hecho más pasó","hechos más pasaron")} del tope de ${N.EV_MAX} por día: se contaron, sin detalle.</p>`:""}`}
  const toq=CR_T.concat([CR_OTROS]).filter(t=>x.ter[t.k]).map(t=>t.n+" "+x.ter[t.k]).join(" · ");
  return`<p class="hint cr-vacio">${toq?"Hoy aún no hay hechos con detalle (por ahora solo Rumbo los da). Por dónde caminaste: "+esc(toq)+".":"Aún no hay nada en tu crónica de hoy. Lo que hagas en Rumbo (estados, pasos, capítulos, decisiones) aparece aquí solo, con su hora; lo demás se cuenta abajo, por terreno."}</p>`}
function crSemanaHTML(){const hoy=today(),ds=[];for(let i=6;i>=0;i--)ds.push(addDays(hoy,-i));const X=ds.map(d=>crDia(CR.dias[d]));
  const mx=Math.max(1,...X.map(x=>x.tot+x.n)),ini=crInicio();
  const cols=ds.map((d,i)=>{const v=X[i].tot+X[i].n,h=Math.round(v/mx*100),sin=ini&&d<ini;
    return`<li class="${d===hoy?"cr-hoy":""}${sin?" cr-sin":""}" title="${esc(pretty(d))}: ${v} movimientos"><span class="cr-col"><i style="height:${v?Math.max(6,h):0}%"></i></span><b class="num">${v}</b><small>${esc(pretty(d).split(" ")[0])}</small></li>`}).join("");
  const ter=CR_T.map(t=>({t,s:X.reduce((a,x)=>a+(x.ter[t.k]||0),0)})),tm=Math.max(1,...ter.map(r=>r.s));
  const ult=k=>{for(let i=0;i<CR_DIAS;i++){const d=addDays(hoy,-i),x=crDia(CR.dias[d]);if(x.ter[k])return i}return-1};
  const rows=ter.map(({t,s})=>{const u=ult(t.k);
    const lab=u===0?"hoy":u===1?"ayer":u>1?"hace "+u+" días":ini&&ini>addDays(hoy,-CR_DIAS+1)?"sin tocar desde que empezó el registro ("+pretty(ini)+")":"sin tocar en "+CR_DIAS+" días";
    return`<li class="cr-tr${s?"":" cr-cero"}" style="--c:${t.c}">${crGlifo(t)}<span class="cr-n">${esc(t.n)}<small>${esc(lab)}</small></span><span class="cr-bar" aria-hidden="true"><i style="width:${(s/tm*100).toFixed(1)}%"></i></span><b class="num">${s}</b></li>`}).join("");
  const sinTocar=ter.filter(r=>!r.s).map(r=>r.t.n);
  return`<ol class="cr-dias" aria-label="Movimientos por día">${cols}</ol>
  <p class="hint">Cada guardado tuyo cuenta como un movimiento en su terreno (lo que la app escribe sola no cuenta)${sinTocar.length?" · sin tocar esta semana: "+esc(sinTocar.join(", ")):" · tocaste todos tus terrenos esta semana"}.</p>
  <ul class="cr-ter" aria-label="Movimientos de la semana por terreno">${rows}</ul>`}
function crRecHTML(){const r=crRacha(),h=crHora(),p=crPico(),pd=crPasosDia(),ini=crInicio();
  const T=(ic,lab,val,sub)=>`<li><span class="cr-ri" aria-hidden="true">${ic}</span><span class="cr-rl">${esc(lab)}</span><b class="cr-rv num">${esc(val)}</b><small>${esc(sub)}</small></li>`;
  return`<ul class="cr-rec">${[
    T("◈","Avance en Rumbo",pl(r.n,"día seguido","días seguidos"),r.n?(r.hoy?"hoy ya cuenta":"avanza hoy para no cortarla"):"cumple un paso o cierra algo para empezarla"),
    T("◷","Tu hora de avance",h.tot>=3?pad(h.h)+":00–"+pad((h.h+1)%24)+":00":"aún no",h.tot>=3?pl(h.n,"avance","avances")+" a esa hora":"faltan datos: van "+pl(h.tot,"avance","avances")+" (con 3 se sabe)"),
    T("★","Día más activo",p.n?pretty(p.d):"—",p.n?pl(p.n,"movimiento","movimientos"):"todavía no hay movimientos"),
    T("✓","Más pasos en un día",pd.n?String(pd.n):"—",pd.n?pretty(pd.d):"ningún paso cumplido aún")].join("")}</ul>
  <p class="hint">Se calculan de las últimas ${CR_DIAS} jornadas del registro${ini?" (empezó el "+esc(pretty(ini))+")":""}; no se guardan: salen del registro cada vez.</p>`}
function crHTML(){const hay=Object.keys(CR.dias).some(d=>CR.dias[d]);
  if(!hay)return`<div class="cr-vacio-g"><p><b>Tu crónica empieza hoy.</b></p><p class="hint">Desde la v72 el sistema anota solo lo que pasa: lo que hagas en Rumbo, con su hora, y cuántas veces tocas cada terreno. Vuelve después de mover algo.</p></div>`;
  return`<section class="cr-sec" aria-label="Hoy"><h4>Hoy</h4>${crHoyHTML()}</section>
  <section class="cr-sec" aria-label="Semana"><h4>Tu semana</h4>${crSemanaHTML()}</section>
  <section class="cr-sec" aria-label="Récords"><h4>Récords</h4>${crRecHTML()}</section>`}
function crNoHTML(){return`<p class="hint cr-no">No pude leer tu crónica ahora (${esc(CR.err||"sin conexión")}). Lo que haces se sigue anotando; cierra y abre el Perfil para reintentar.</p>`}
function resumen(){const x=crDia(CR.dias[today()]);return x.n?pl(x.n,"hecho hoy","hechos hoy"):x.tot?pl(x.tot,"movimiento hoy","movimientos hoy"):"hoy, tu semana y tus récords"}
function pintar(el,sum,nuevo){if(!el)return Promise.resolve();CR.el=el;CR.sum=sum||null;const tok=++CR.ver;
  if(!el.__h){el.innerHTML='<p class="hint">Leyendo tu crónica…</p>'}
  return crCargar(!!nuevo).then(()=>{if(tok!==CR.ver)return;const h=crHTML();if(el.__h!==h){el.innerHTML=h;el.__h=h}if(sum)sum.textContent=resumen()})
    .catch(()=>{if(tok!==CR.ver)return;const h=crNoHTML();el.innerHTML=h;el.__h=h;if(sum)sum.textContent="no disponible"})}

/* ---------- Diagnóstico: tarjeta técnica «Registro de eventos» ---------- */
function diagHTML(){const E=N.eventosEstado(),hoy=today(),ds=[];for(let i=0;i<7;i++)ds.push(addDays(hoy,-i));
  const enc=s=>{try{return new TextEncoder().encode(s).length}catch(e){return s.length}};
  const rows=ds.map(d=>{const doc=CR.dias[d],x=crDia(doc),b=doc?enc(JSON.stringify(doc)):0;
    return`<tr${d===hoy?' class="cr-hoy"':""}><td>${esc(pretty(d))}</td><td class="num">${doc?x.h.length+(x.n>x.h.length?" de "+x.n:""):"—"}</td><td class="num">${doc?x.tot+(x.auto?" · "+x.auto+" solas":""):"—"}</td><td class="num">${doc?kb(b):"—"}</td></tr>`}).join("");
  const x0=crDia(CR.dias[hoy]),lleno=x0.h.length>=E.tope;
  return`<div class="row between"><h2>Registro de eventos</h2><span class="chip${lleno?" warn":""}">hoy: ${pl(x0.h.length,"fila","filas")} de ${E.tope}</span></div>
  <p class="hint" style="margin:0">Lo escribe solo el núcleo en events/ (un documento por día): hechos finos que derivan las piezas con manifiesto (hoy, Rumbo) y contadores de escrituras por colección y hora (tuyas, si siguen a un toque o tecla en ${Math.round(E.gesto/1000)} s; «solas», las que la app hace por su cuenta). Solo ids, claves y cifras: nunca el texto de una nota o misión. Tope de ${E.tope} filas por día.</p>
  <div class="cr-dgw"><table class="cr-dg"><thead><tr><th>Día</th><th>Hechos</th><th>Escrituras</th><th>Peso</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="hint" style="margin:0">En esta sesión: ${pl(E.n,"hecho","hechos")} · ${E.pendientes} por guardar · ${pl(E.guardadas,"guardado","guardados")}${E.ult?" (último "+hhmm(E.ult)+")":""}${E.fallos?" · "+pl(E.fallos,"fallo","fallos")+": "+esc(E.err):""}${CR.err?" · no se pudo leer: "+esc(CR.err):""}.</p>`}
function diag(el){if(!el)return Promise.resolve();CR.dg=el;
  return crCargar(false).then(()=>{const h=diagHTML();if(el.__h!==h){el.innerHTML=h;el.__h=h}})
    .catch(()=>{const h=diagHTML();if(el.__h!==h){el.innerHTML=h;el.__h=h}})}

/* mientras la ves, un hecho nuevo repinta el día (sin releer los días pasados) */
let crT=null;
BUS.on("hecho",()=>{clearTimeout(crT);crT=setTimeout(()=>{const a=CR.el;CR.t=0;
  if(a&&a.isConnected&&a.offsetParent!==null)pintar(a,CR.sum);
  const g=CR.dg;if(g&&g.isConnected&&g.offsetParent!==null)diag(g)},700)});

return {pintar,diag,resumen,prueba:{CR,CR_T,CR_DIAS,crCol,crTer,crCargar,crDia,crRacha,crHora,crPico,crPasosDia,crHTML,diagHTML,crAvance}};
};
})();
