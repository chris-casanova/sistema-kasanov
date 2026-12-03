/* Sistema KASANOV · pieza Listas (P11, v55) · archivo propio en la app viva desde M2.1 (v63, 10 nov 2026; ensayada en M1.2).
   Ficha: posee lists/{id} (solo LST la escribe, con save del núcleo) · emite lst:cambio · lee agenda (agParse, agT, agFold, agSet)
   · la usan Agenda (plegable #lst-card), Nota rápida (pestaña Listas, lsSplit y qnToLista), misión local y respuesta «hoy» (LST.due)
   y la suscripción de lists/ del núcleo (LPEND, lstRefresh).
   Cómo embona: este archivo se carga antes del script principal y solo registra su fábrica en window.KSN.piezas.listas.
   El registro de piezas del núcleo (pieza()) la llama en el mismo punto del arranque donde vivía el bloque. Desde M2.2 (v69)
   lo común lo toma directo de window.KSN.nucleo y el objeto K solo trae lo que es de otras piezas. Todo se toma una vez al arrancar, salvo K.QN, que cambia y se lee en vivo.
   Si este archivo no carga, la app abre sin Listas (el núcleo usa un sustituto que dice «no disponible").
   Desde P19 (v64) también recibe K.ia (la IA del núcleo, o null) y exporta lstMem (memoria system/listas). */
(function () {
"use strict";
const KSN = window.KSN = window.KSN || {}; KSN.piezas = KSN.piezas || {};
/* manifiesto (M3.1a, v70): lo valida y lo guarda el núcleo en N.manifiestos; de aquí sale el «Mapa de piezas» y el códice */
if (KSN.nucleo && typeof KSN.nucleo.PIEZA === "function") KSN.nucleo.PIEZA({
  id: "listas", nombre: "Listas",
  que: "Pendientes, Súper y listas libres. Las listas de compras se acomodan solas por zona, juntan repetidos, recuerdan «lo de siempre» y tienen Mapa de tienda y «Acomodar con Claude».",
  archivo: "js/piezas/listas.js", css: "css/listas.css", prefijo: "lst-",
  posee: [{ col: "lists/", escritor: "LST" }, { col: "system/listas", escritor: "memPut" }],
  lee: ["agenda (agParse, agT, agFold, agSet)", "nota rápida (QN)", "ia (K.ia, tipo «listas»)", "máscara de cifras (T)"],
  emite: ["lst:cambio"], escucha: ["lst:cambio"],
  exporta: ["LST", "LSTUI", "LPEND", "lsSplit", "lstRender", "lstRefresh", "qnLsRender", "qnToLista", "lstMem"],
  pesoMax: 150
});
KSN.piezas.listas = function (K) {
"use strict";
/* M2.2 (v69): lo común se toma directo del núcleo; K solo trae lo que es de otras piezas (la máscara de cifras T y la Agenda; QN e ia en vivo) */
const {$,esc,today,pretty,short,nowISO,toast,S,logErr,BUS,save,del,toastUndo,soon} = window.KSN.nucleo;
const {T,agT,agFold,agParse,agSet} = K;
/* =================== P11 · LISTAS LIBRES (v55) ===================
   Pendientes, Súper y las listas que quieras. Colección lists/{id} = {name,color,order,archived?,items:[{id,t,done,at,due?,doneAt?}],created,updated}.
   «Pendientes» y «Súper» existen siempre (ids fijos pendientes y super; se crean en la base con la primera escritura, sin migración).
   Todo cambio pasa por LST (el dueño del dato): se ve al instante, se guarda con save() y se revierte si falla. Local: 0 llamadas a Claude. */
const LST_BASE=[{id:"pendientes",name:"Pendientes",color:"c1"},{id:"super",name:"Súper",color:"c2"}];
const LST_COLORS=["c1","c2","c3","c4","c5","c6"];
const LPEND={};
var LSTUI={open:false,sel:"pendientes",qsel:"super",filter:"todos",menu:"",store:"",arch:false,newOpen:false};
try{const u=JSON.parse(localStorage.getItem("kasanov:lst:v1")||"{}");if(u&&typeof u==="object"){LSTUI.open=!!u.open;if(typeof u.sel==="string")LSTUI.sel=u.sel;if(["hoy","vencidos","todos"].includes(u.filter))LSTUI.filter=u.filter}}catch(e){}
function lstSaveUI(){try{localStorage.setItem("kasanov:lst:v1",JSON.stringify({open:LSTUI.open,sel:LSTUI.sel,filter:LSTUI.filter}))}catch(e){}}
/* partir un texto en ítems: 0 = solo saltos de línea y «;» · 1 = + comas · 2 = + « y » */
function lsSplit(s,lvl){
  let p=String(s||"").replace(/\r/g,"").split(/\n+|;/);
  if(lvl>=1)p=p.flatMap(x=>x.split(/,(?!\d)/));
  if(lvl>=2)p=p.flatMap(x=>x.split(/\s+y\s+/i));
  return p.map(x=>x.replace(/^\s*(?:[-–•*·]+|\d+[.)])\s+/,"").replace(/\s+/g," ").trim()).filter(Boolean)}
/* =================== P19 · LISTAS INTELIGENTES (v64) ===================
   Listas «de compras» (Súper siempre; las demás se marcan en su menú ⋯ con el campo aditivo shop:true): leen producto, cantidad
   y unidad del texto de cada ítem y se ven agrupadas por 8 zonas de la tienda. Todo se DERIVA al mostrar con un lector puro
   (lsItem): el ítem sigue siendo su texto (t), así que las listas viejas se agrupan solas y no hay campos nuevos por ítem.
   Lo único que se guarda aparte es la memoria de la pieza, system/listas = {zone:{producto:zona} (lo aprendido de tus
   correcciones), order:[zonas] (tu recorrido), freq:{lista:{producto:{n,t}}} («lo de siempre»), updated}: solo la escribe
   memPut y entra al Respaldo porque vive en system/. Local y sin IA, salvo el botón «Acomodar con Claude» (1 llamada, tipo
   «listas», bajo demanda: propone y nada se guarda hasta aceptar). */
const LZ=[["fv","Frutas y verduras"],["ca","Carnes y pescados"],["re","Refrigerados"],["pa","Panadería y tortillas"],["de","Despensa"],["be","Bebidas y botanas"],["li","Limpieza y cuidado personal"],["ot","Otros"]];
const LZ_N=Object.fromEntries(LZ);
const LDICT=(function(){const src={
  fv:"tomate,jitomate,tomate verde,tomatillo,cebolla,cebollin,ajo,papa,zanahoria,limon,lima,naranja,naranja agria,manzana,platano,platano macho,banana,aguacate,chile,chile habanero,habanero,chile dulce,chile xcatic,xcatic,jalapeno,serrano,pimiento,cilantro,perejil,lechuga,espinaca,acelga,pepino,calabaza,calabacita,chayote,brocoli,coliflor,apio,elote,champinon,hongo,fresa,uva,mango,papaya,pina,sandia,melon,pera,durazno,kiwi,mandarina,toronja,guayaba,jicama,betabel,rabano,nopal,ejote,chicharo,camote,jengibre,epazote,hierbabuena,albahaca,pitahaya,coco,fruta,verdura,ensalada,poro,col,repollo,germinado,arandano,frambuesa,mora,ciruela,berenjena",
  ca:"pollo,pechuga,muslo,pierna,res,carne,carne molida,molida,bistec,arrachera,cerdo,puerco,chuleta,costilla,lomo,pescado,filete,salmon,camaron,tilapia,mojarra,pulpo,pavo,milanesa,chorizo,longaniza,tocino,higado,cecina,poc chuc,cochinita,alitas,carnitas,barbacoa",
  re:"leche,queso,queso crema,queso panela,queso oaxaca,quesillo,queso manchego,queso de bola,crema,yogurt,yogur,mantequilla,margarina,huevo,jamon,salchicha,salchichon,pechuga de pavo,gelatina,danonino,yakult,requeson,helado,hielo,nugget,congelado,tofu,flan",
  pa:"pan,pan de caja,pan dulce,pan integral,pan tostado,pan arabe,bolillo,frances,telera,tortilla,tortilla de harina,tostada,baguette,concha,dona,pastel,medias noches,pita",
  de:"arroz,frijol,lenteja,garbanzo,pasta,espagueti,fideo,sopa,aceite,aceite de oliva,sal,azucar,harina,avena,cereal,granola,galleta,cafe,te,miel,mermelada,cajeta,chocolate,cocoa,atun,sardina,mayonesa,mostaza,catsup,ketchup,salsa,pure de tomate,vinagre,pimienta,oregano,canela,comino,consome,knorr,caldo,recado,recado rojo,achiote,chile seco,chipotle,maiz,maseca,polvo para hornear,levadura,vainilla,nuez,almendra,pasas,leche condensada,leche evaporada,leche en polvo,media crema,especia,soya,valentina,pan molido,mole,aceituna,crema de cacahuate,nutella,proteina",
  be:"agua,agua mineral,refresco,coca,coca cola,pepsi,jugo,cerveza,vino,tequila,ron,whisky,mezcal,gatorade,electrolit,suero,agua de coco,sabritas,papas fritas,papitas,botana,chicharron,palomitas,cacahuate,dulce,chicle,paleta,doritos,cheetos,takis,totopo,nachos,monster,red bull,topo chico,soda,limonada,horchata,jamaica",
  li:"jabon,jabon zote,zote,detergente,suavizante,cloro,pinol,fabuloso,limpiador,desengrasante,esponja,fibra,trapo,jerga,escoba,trapeador,bolsa de basura,bolsa,papel higienico,papel,papel aluminio,aluminio,servilleta,toalla de papel,servitoalla,shampoo,champu,acondicionador,pasta de dientes,pasta dental,cepillo,cepillo de dientes,hilo dental,enjuague,desodorante,rastrillo,crema corporal,crema para afeitar,toalla sanitaria,toalla femenina,toalla,panal,toallita,algodon,cotonete,alcohol,gel antibacterial,insecticida,raid,aromatizante,lavatrastes,salvo,axion,ariel,foca,downy,vanish,kleenex,panuelo,curita,bloqueador,protector solar,repelente,vela,foco,pila,encendedor,cerillo"};
  /* P20 (13 nov): huecos que salieron con la lista de prueba del usuario; las marcas van pegadas a su producto («pan bimbo»,
     «cerveza montejo») para no partir un producto en dos; las que empiezan con número («7 up») son producto, no cantidad */
  src.li+=",suavitel,downy,ensueno,vel rosita,persil,ariel,detergente ariel,roma,foca,axion,salvo,cif,lysol,harpic,mas color,papel de bano";
  src.pa+=",bimbo,pan bimbo,pan blanco,wonder,marinela,tia rosa";
  src.de+=",maria,marias,galleta maria,galletas maria,emperador,chokis,canelitas";
  src.be+=",7 up,7up,sprite,fanta,manzanita,squirt,boing,del valle,jumex,cerveza montejo,cerveza corona,cerveza victoria,cerveza modelo,cerveza indio,cerveza tecate,cerveza sol";
  src.ot="pila,pilas,bateria,foco,veladora,encendedor,cerillo,croqueta,croquetas para perro,croquetas para gato,alimento para perro,alimento para gato,arena para gato,mascota";
  src.li=src.li.split(",").filter(t=>t.trim()!=="pila").join(",");
  const m={};for(const z in src)src[z].split(",").forEach(t=>{t=t.trim();if(t)m[t]=z});return m})();
const LWORDS=new Set(Object.keys(LDICT).flatMap(t=>t.split(" ")));
const lfold=s=>agFold(String(s||"")).replace(/\s+/g," ").trim();
const isShop=l=>!!l&&l.id!=="pendientes"&&(l.id==="super"||!!l.shop);
/* memoria de la pieza (system/listas): solo memPut la escribe; lstMem la recibe de la suscripción del núcleo */
let MEM={zone:{},order:[],freq:{}},MP=0,MW=null,MWof=null;
function memNorm(d){d=d&&typeof d==="object"?d:{};const z={},f={};
  if(d.zone&&typeof d.zone==="object")for(const k in d.zone)if(LZ_N[d.zone[k]])z[k]=d.zone[k];
  if(d.freq&&typeof d.freq==="object")for(const l in d.freq){const o=d.freq[l];if(o&&typeof o==="object"){f[l]={};for(const k in o){const x=o[k];if(x&&+x.n>0)f[l][k]={n:+x.n,t:String(x.t||k)}}}}
  return{zone:z,order:(Array.isArray(d.order)?d.order:[]).filter((x,i,a)=>LZ_N[x]&&a.indexOf(x)===i),freq:f}}
const zoneOrder=()=>{const o=MEM.order.slice();LZ.forEach(([k])=>{if(!o.includes(k))o.push(k)});return o};
const memWords=()=>{if(MWof!==MEM){MW=new Set(Object.keys(MEM.zone).flatMap(t=>t.split(" ")));MWof=MEM}return MW};
function lstMem(doc){if(MP>0)return;MEM=memNorm(doc);lstRefresh()}
async function memPut(fn){const before=MEM,nd=JSON.parse(JSON.stringify(MEM));if(fn(nd)===false)return{ok:false};
  MEM=nd;MP++;lstRefresh();let ok=false;try{ok=await save("system/listas",Object.assign({},nd,{updated:nowISO()}))}catch(e){logErr("datos","listas: guardar memoria",e)}MP--;
  if(!ok){MEM=before;lstRefresh();return{ok:false}}return{ok:true}}
/* lector puro: palabras, clave del producto y zona */
const lwk=w=>LWORDS.has(w)||memWords().has(w);
function lword(w){if(lwk(w))return w;if(w.length>4&&w.endsWith("es")&&lwk(w.slice(0,-2)))return w.slice(0,-2);if(w.length>2&&w.endsWith("s")&&lwk(w.slice(0,-1)))return w.slice(0,-1);return w}
const lkey=name=>lfold(name).replace(/[^a-z0-9ñ ]/g," ").split(" ").filter(Boolean).map(lword).join(" ");
function knownAt(tk,i,dictOnly){for(let n=Math.min(4,tk.length-i);n>=1;n--){const t=tk.slice(i,i+n).join(" "),z=(!dictOnly&&MEM.zone[t])||LDICT[t];if(z)return{n,z}}return null}
function lzoneDict(key){const tk=String(key||"").split(" ");for(let i=0;i<tk.length;i++){const k=knownAt(tk,i,true);if(k)return k.z}return"ot"}
function lzone(key){if(MEM.zone[key])return MEM.zone[key];const tk=String(key||"").split(" ");for(let i=0;i<tk.length;i++){const k=knownAt(tk,i);if(k)return k.z}return"ot"}
const L_NW={medio:.5,media:.5,un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,doce:12};
const L_UN={kg:"kg",kilo:"kg",kilos:"kg",k:"kg",g:"g",gr:"g",grs:"g",gramo:"g",gramos:"g",l:"L",lt:"L",lts:"L",litro:"L",litros:"L",ml:"ml",pz:"pz",pza:"pz",pzas:"pz",pieza:"pz",piezas:"pz",paquete:"paq",paquetes:"paq",paq:"paq",pqt:"paq",caja:"caja",cajas:"caja",lata:"lata",latas:"lata",botella:"botella",botellas:"botella",docena:"docena",docenas:"docena",manojo:"manojo",manojos:"manojo",bote:"bote",botes:"bote",frasco:"frasco",frascos:"frasco",rollo:"rollo",rollos:"rollo",bolsa:"bolsa",bolsas:"bolsa",sobre:"sobre",sobres:"sobre"};   /* P20: rollos, bolsas y sobres */
const L_UW={caja:"cajas",lata:"latas",botella:"botellas",docena:"docenas",manojo:"manojos",bote:"botes",frasco:"frascos",rollo:"rollos",bolsa:"bolsas",sobre:"sobres"};
const lnum=f=>{if(/^\d+(?:[.,]\d+)?$/.test(f))return parseFloat(f.replace(",","."));const m=/^(\d+)\/(\d+)$/.exec(f);return m&&+m[2]?+m[1]/+m[2]:null};
const lqfmt=q=>q===.5?"1/2":String(Math.round(q*100)/100);
const lsText=(q,u,name)=>short(lqfmt(q)+(u?" "+(q!==1&&L_UW[u]?L_UW[u]:u)+" de ":" ")+name,140);
/* «2kg tomate» → «2 kg tomate», «lechex3» → «leche x3»; quita viñetas y numeración al inicio */
function lnorm(s){return String(s||"").replace(/^\s*(?:[-–•*·]+|\d{1,2}[.)])\s+/,"").replace(/(^|\s)(\d+\/\d+|\d+(?:[.,]\d+)?)(?=(?:kg|kilos?|g|grs?|l|lts?|ml|pz|pzas?|rollos?|latas?|bolsas?|sobres?)(?:\s|$)|[a-záéíóúñ]{3})/gi,"$1$2 ").replace(/([a-záéíóúñ]{3})x(\d+)(?=\s|$)/gi,"$1 x$2").replace(/(^|\s)x\s+(\d+)(?=\s|$)/gi,"$1x$2").replace(/\s+/g," ").trim()}
/* un renglón → {t (texto canónico), name, qty, unit, key}; sin cantidad el texto queda como se escribió */
function lsItem(s){const raw=lnorm(s),tk=raw.split(" ").filter(Boolean),ft=tk.map(lfold);let q=null,u="",a=0,b=tk.length,m;
  if(b>1&&(m=/^x(\d+)$/.exec(ft[b-1]))){q=+m[1];b--}
  const nb=b-a>=2&&lnum(ft[a])!==null&&!!(LDICT[ft[a]+" "+ft[a+1]]||MEM.zone[ft[a]+" "+ft[a+1]]);   /* P20: «7 up» */
  if(q===null&&b-a>1&&!nb){let n=lnum(ft[a]);if(n===null&&ft[a] in L_NW)n=L_NW[ft[a]];
    if(n!==null&&n>0){q=n;a++;if(ft[a]==="x"&&b-a>1)a++;if(b-a>1&&L_UN[ft[a]]){u=L_UN[ft[a]];a++}if(b-a>1&&ft[a]==="de")a++}
    else if(b-a>2&&ft[a].length>2&&L_UN[ft[a]]&&ft[a+1]==="de"){q=1;u=L_UN[ft[a]];a+=2}}
  if(q===null&&b-a>1){const n1=lnum(ft[b-1]);
    if(n1!==null&&n1>0){q=n1;b--}
    else if(b-a>2&&L_UN[ft[b-1]]&&lnum(ft[b-2])>0){q=lnum(ft[b-2]);u=L_UN[ft[b-1]];b-=2}}
  const name=tk.slice(a,b).join(" ");
  if(q===null||!name)return{t:short(raw,140),name:raw,qty:null,unit:"",key:lkey(raw)};
  return{t:lsText(q,u,name),name,qty:q,unit:u,key:lkey(name)}}
/* una tira sin separadores («2 kg tomate leche pan») se parte donde empieza una cantidad o un producto conocido */
function lsStrip(piece){const tk=lnorm(piece).split(" ").filter(Boolean),ft=tk.map(lfold),nk=ft.map(w=>lword(w.replace(/[^a-z0-9ñ]/g,""))),N=tk.length;
  const isQ=i=>i>=0&&i<N&&(lnum(ft[i])!==null||(ft[i] in L_NW&&!/^un[ao]?$/.test(ft[i]))),CON=["de","del","con","para","sin","en","al"];
  const trail=!isQ(0)&&(isQ(N-1)||(N>1&&!!L_UN[ft[N-1]]&&isQ(N-2))),out=[];let cur=[],has=false;
  const close=()=>{if(cur.length)out.push(cur.join(" "));cur=[];has=false};
  for(let i=0;i<N;i++){
    if(ft[i]==="y"||ft[i]==="e"){if(has)close();continue}
    if(isQ(i)){if(trail){cur.push(tk[i]);if(L_UN[ft[i+1]])cur.push(tk[++i]);close()}else{if(has)close();cur.push(tk[i])}continue}
    if(/^x\d+$/.test(ft[i])){cur.push(tk[i]);if(has)close();continue}
    if(cur.length&&!has&&L_UN[ft[i]]&&isQ(i-1)){cur.push(tk[i]);continue}
    const k=knownAt(nk,i),prev=i?ft[i-1]:"";
    if(k&&has&&!CON.includes(prev))close();
    const n=k?k.n:1;for(let j=0;j<n;j++)cur.push(tk[i+j]);i+=n-1;
    if(k||!CON.includes(ft[i]))has=true}
  close();return out}
/* texto crudo → renglones leídos. flag: "s" = lo partió solo (revísalo), "p" = renglón largo que quizá trae varios productos */
function lsShop(text,o){o=o||{};const s=String(text||"").replace(/\r/g,"").replace(/(^|\s)(?:\d{1,2}[.)]|[-–•*·]+)\s+(?=\S)/g,"\n");
  let p=s.split(/\n+|;/).flatMap(x=>x.split(/,(?!\d)/));if(o.y)p=p.flatMap(x=>x.split(/\s+y\s+/i));
  p=p.map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean);const auto=new Set();
  /* P20: una tira sin separadores se parte en cualquier renglón, no solo cuando todo el texto es uno («2 kg cebolla aguacate pan bimbo
     cilantro» venía en el renglón 8 y se guardaba entero). Se acepta si al menos dos pedazos traen un producto conocido; un pedazo que es
     solo cantidad («600 ml») vuelve con el anterior. Con « y » y sin o.y no se parte (decisión de P19: «pan y mantequilla») */
  p=p.flatMap(x=>{const q=lsTira(x,o);if(!q)return[x];q.forEach(z=>auto.add(z));return q});
  return p.slice(0,60).map(x=>{const it=lsItem(x);it.zone=lzone(it.key);it.flag=x.split(" ").length>=6?"p":auto.has(x)?"s":"";return it})}
function lsHasProd(s){const tk=lnorm(s).split(" ").map(w=>lword(lfold(w).replace(/[^a-z0-9ñ]/g,""))).filter(Boolean);for(let i=0;i<tk.length;i++)if(knownAt(tk,i))return true;return false}
function lsTira(x,o){if(x.split(" ").length<3||(!o.y&&/\sy\s/i.test(x)))return null;const q=lsStrip(x);if(q.length<2)return null;
  const out=[];q.forEach(s=>{if(out.length&&lsQOnly(s))out[out.length-1]+=" "+s;else out.push(s)});
  return out.length>1&&out.filter(lsHasProd).length>=2?out:null}
const lsQOnly=s=>lnorm(s).split(" ").filter(Boolean).map(lfold).every(w=>lnum(w)!==null||w in L_NW||!!L_UN[w]||/^x\d+$/.test(w));
/* P20: ¿parece lista del súper? 3 o más pedazos y la mayoría son productos conocidos o traen cantidad (lo usa la Nota rápida sin prefijo) */
function lsLooksShop(text){const s=String(text||"").replace(/\r/g,"").replace(/(^|\s)(?:\d{1,2}[.)]|[-–•*·]+)\s+(?=\S)/g,"\n");
  const p=s.split(/\n+|;/).flatMap(x=>x.split(/,(?!\d)/)).map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean);if(p.length<3||p.length>80)return false;
  let n=0;p.forEach(x=>{if(x.split(" ").length>8)return;if(lsHasProd(x)||lsItem(x).qty!==null)n++});return n*2>p.length}
function lsGroups(l){const m={};(l.items||[]).forEach(i=>{const p=lsItem(i.t),z=lzone(p.key);(m[z]=m[z]||{z,name:LZ_N[z],open:[],done:[]})[i.done?"done":"open"].push(Object.assign({p},i))});return zoneOrder().filter(z=>m[z]).map(z=>m[z])}
/* repetidos abiertos: mismo producto y misma unidad (o los dos sin unidad) */
function lsDups(l){const g=new Map(),set=new Map(),gone=new Set();let n=0;
  (l.items||[]).filter(i=>!i.done).forEach(i=>{const p=lsItem(i.t),k=p.key+"|"+p.unit,h=g.get(k);if(!h){g.set(k,{id:i.id,name:p.name,unit:p.unit,qty:p.qty});return}
    h.qty=(h.qty??1)+(p.qty??1);set.set(h.id,lsText(h.qty,h.unit,h.name));gone.add(i.id);n++});
  return{n,set,gone}}
async function lsLearn(pairs){pairs=pairs.filter(x=>x[0]&&LZ_N[x[1]]);if(!pairs.length)return{ok:false};const old=pairs.map(([k])=>[k,MEM.zone[k]]);
  const r=await memPut(d=>{pairs.forEach(([k,z])=>{if(lzoneDict(k)===z)delete d.zone[k];else d.zone[k]=z});const ks=Object.keys(d.zone);if(ks.length>400)ks.slice(0,ks.length-400).forEach(k=>delete d.zone[k])});
  return r.ok?{ok:true,undo:()=>memPut(d=>{old.forEach(([k,z])=>{if(z)d.zone[k]=z;else delete d.zone[k]})})}:r}
function lsBump(lid,ps){const vis=new Set();return memPut(d=>{const f=d.freq[lid]=d.freq[lid]||{};ps.forEach(p=>{if(!p.key||vis.has(p.key))return;vis.add(p.key);   /* P20: una vez por pegado */const e=f[p.key]||{n:0,t:p.name};e.n++;e.t=short(p.name,60);f[p.key]=e});
  const ks=Object.keys(f);if(ks.length>80)ks.sort((a,b)=>f[a].n-f[b].n).slice(0,ks.length-80).forEach(k=>delete f[k])})}
const AI_MSG={sin:"Claude no está disponible en esta vista. No cambié nada.",error:"Claude no respondió. No cambié nada.",vacio:"Claude no propuso cambios."};
/* UNA llamada: clasifica y separa los textos que se le pasan; devuelve una propuesta (no guarda nada) */
async function lsAI(texts){const ia=K.ia;if(!ia)return{ok:false,why:"sin"};texts=texts.slice(0,40);
  const pr="Acomodas una lista del súper en México. Zonas (usa el código): "+LZ.map(([k,n])=>k+" = "+n).join("; ")+".\nPara cada texto numerado devuelve sus productos. Si un texto trae varios productos pegados, sepáralos en varias partes; si es un solo producto, una sola parte. No inventes productos ni cambies marcas. «cantidad» y «unidad» (kg, g, L, ml, pz, paq, lata, botella, caja) solo si el texto las trae.\nResponde SOLO este JSON: {\"items\":[{\"i\":0,\"partes\":[{\"nombre\":\"tomate\",\"cantidad\":2,\"unidad\":\"kg\",\"zona\":\"fv\"}]}]}\nTextos:\n"+texts.map((t,i)=>i+". "+short(t,200)).join("\n");
  let r;try{r=await ia.json(pr,{modelTier:"quick",cache:false,kind:"listas"})}catch(e){return{ok:false,why:"error"}}
  const out=[];(Array.isArray(r&&r.items)?r.items:[]).forEach(x=>{const i=+(x&&x.i);if(!(i>=0&&i<texts.length)||!Array.isArray(x.partes)||out.some(o=>o.i===i))return;
    const ps=x.partes.slice(0,12).map(p=>{const nombre=short(String((p&&p.nombre)||"").replace(/\s+/g," ").trim(),60);if(!nombre)return null;const q=+p.cantidad>0?+p.cantidad:null,u=L_UN[lfold(p.unidad||"")]||"";
      return{t:q?lsText(q,u,nombre):nombre,zone:LZ_N[p.zona]?p.zona:"ot"}}).filter(Boolean);if(ps.length)out.push({i,ps})});
  return out.length?{ok:true,out}:{ok:false,why:"vacio"}}
const LST=(function(){
  const fold=s=>agFold(String(s||"")).replace(/\s+/g," ").trim();
  const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const clean=c=>{const o=JSON.parse(JSON.stringify(c));delete o.virt;delete o.id;return o};
  function setLocal(id,doc){const i=S.lists.findIndex(x=>x.id===id);if(doc===null){if(i>=0)S.lists.splice(i,1);return}const o=Object.assign({id},doc);if(i>=0)S.lists[i]=o;else S.lists.push(o)}
  function emit(id,kind){BUS.emit("lst:cambio",{id,kind})}
  function rec(id){const r=S.lists.find(x=>x.id===id);if(r)return r;const b=LST_BASE.find(x=>x.id===id);return b?{id,name:b.name,color:b.color,order:LST_BASE.indexOf(b),items:[],virt:true}:null}
  const isBase=id=>LST_BASE.some(b=>b.id===id);
  const ord=(a,b)=>((+a.order||0)-(+b.order||0))||String(a.created||"").localeCompare(String(b.created||""));
  function raw(){const m=new Map();LST_BASE.forEach(b=>m.set(b.id,rec(b.id)));S.lists.forEach(l=>m.set(l.id,l));return[...m.values()]}
  const all=()=>raw().filter(l=>!l.archived).sort(ord);
  const archived=()=>raw().filter(l=>l.archived).sort(ord);
  const get=id=>rec(id);
  const find=name=>{const k=fold(name);return all().find(l=>fold(l.name)===k)||null};
  const openN=id=>{const l=rec(id);return l?(l.items||[]).filter(i=>!i.done).length:0};
  function items(id,o){o=o||{};const l=rec(id);if(!l)return[];const t=today(),f=o.filter||"todos",it=(l.items||[]);
    const op=it.filter(i=>!i.done),dn=it.filter(i=>i.done);
    if(f==="hoy")return op.filter(i=>i.due===t);if(f==="vencidos")return op.filter(i=>i.due&&i.due<t);
    return op.concat(dn)}
  function due(day){day=day||today();const out=[];all().forEach(l=>(l.items||[]).forEach(i=>{if(!i.done&&i.due&&i.due<=day)out.push({lid:l.id,lname:l.name,iid:i.id,t:i.t,due:i.due,over:i.due<day})}));
    return out.sort((a,b)=>a.due.localeCompare(b.due)||a.t.localeCompare(b.t))}
  function text(id){const l=rec(id);if(!l)return"";if(isShop(l))return l.name+"\n"+lsGroups(l).filter(g=>g.open.length).map(g=>g.name+":\n"+g.open.map(i=>"- "+i.t).join("\n")).join("\n");return l.name+"\n"+(l.items||[]).filter(i=>!i.done).map(i=>"- "+i.t+(i.due?" (vence "+pretty(i.due)+")":"")).join("\n")}
  function summary(){const t=today(),p=rec("pendientes"),pd=p?(p.items||[]).filter(i=>!i.done&&i.due&&i.due<=t).length:0;
    return"Pendientes: "+pd+" de hoy o vencidos · Súper: "+openN("super")+" por comprar"}
  /* ítems con fecha: solo Pendientes lee fechas («pagar luz viernes» → vence el viernes) */
  function entries(lid,texts){if(isShop(rec(lid)))return lsShop((texts||[]).join("\n")).slice(0,60).map(x=>({t:x.t}));return(texts||[]).map(s=>String(s||"").replace(/\s+/g," ").trim()).filter(Boolean).slice(0,30).map(s=>{
    if(lid!=="pendientes")return{t:short(s,140)};
    let p=null;try{p=agParse(s,today())}catch(e){logErr("interfaz","listas: leer fecha",e)}
    if(p&&p.dateSet&&p.d){let tt=p.t&&!(p.t==="Evento"&&!/evento/i.test(s))?p.t:s;if(p.timeSet&&p.s&&tt!==s)tt+=" ("+agT(p.s)+")";return{t:short(tt,140),due:p.d}}
    return{t:short(s,140)}})}
  /* escritura única: copia optimista, save(), y se revierte si falla */
  async function mut(id,fn,kind){
    const cur=rec(id);if(!cur)return{ok:false};
    const wasVirt=!!cur.virt,before=clean(cur),nd=clean(cur);
    if(fn(nd)===false)return{ok:false};
    nd.updated=nowISO();if(!nd.created)nd.created=nd.updated;
    setLocal(id,nd);LPEND[id]=(LPEND[id]||0)+1;emit(id,kind||"mut");
    let ok=false;try{ok=await save("lists/"+id,nd)}catch(e){logErr("datos","listas: guardar",e)}
    LPEND[id]--;
    if(!ok){setLocal(id,wasVirt?null:before);emit(id,"revert");return{ok:false}}
    return{ok:true}}
  async function add(lid,ents,opt){
    const cur=rec(lid);if(!cur)return{ok:false,msg:"La lista no existe."};
    const shop=isShop(cur),have=new Set((cur.items||[]).filter(i=>!i.done).map(i=>fold(i.t))),seen=new Set(),fresh=[],mg=new Map(),ps=[];let dup=0;
    /* P19: en una lista de compras «leche» + «2 leche» se junta en «3 leche» (mismo producto y unidad, y al menos uno trae cantidad) */
    const pool=shop?(cur.items||[]).filter(i=>!i.done).map(i=>({id:i.id,p:lsItem(i.t),old:i.t,fresh:null})):[];
    (ents||[]).slice(0,shop?60:30).forEach(x=>{x=typeof x==="string"?{t:x}:x;let t=short(x&&x.t,140);if(!t)return;let p=null;if(shop){p=lsItem(t);t=p.t}
      const k=fold(t);if((!p||p.qty===null)&&(have.has(k)||seen.has(k))){dup++;return}
      if(shop){const h=pool.find(m=>m.p.key===p.key&&m.p.unit===p.unit);
        if(h){if(h.p.qty===null&&p.qty===null){dup++;return}
          h.p={name:h.p.name,key:h.p.key,unit:h.p.unit,qty:(h.p.qty??1)+(p.qty??1)};const nt=lsText(h.p.qty,h.p.unit,h.p.name);if(h.fresh)h.fresh.t=nt;else mg.set(h.id,{old:h.old,t:nt});ps.push(p);return}}
      seen.add(k);const it={id:uid("i"),t,done:false,at:nowISO()};if(x.due)it.due=x.due;fresh.push(it);if(shop){pool.push({id:it.id,p,fresh:it});ps.push(p)}});
    if(!fresh.length&&!mg.size)return{ok:false,dup:true,lab:cur.name,dupMsg:dup>1?"Ya estaban en «"+cur.name+"».":"Ya estaba en «"+cur.name+"»."};
    if((cur.items||[]).length+fresh.length>500){toast("La lista «"+cur.name+"» está llena (500 ítems). Limpia los completados.");return{ok:false,msg:"llena"}}
    const r=await mut(lid,d=>{(d.items||[]).forEach(i=>{const g=mg.get(i.id);if(g)i.t=g.t});d.items=(d.items||[]).concat(fresh)},"add");if(!r.ok)return r;
    if(shop&&ps.length)try{await lsBump(lid,ps)}catch(e){logErr("datos","listas: lo de siempre",e)}
    const ids=new Set(fresh.map(x=>x.id));
    return{ok:true,added:fresh.length,merged:mg.size,dup,items:fresh.concat([...mg.values()].map(g=>({t:g.t}))),name:cur.name,undo:()=>mut(lid,d=>{d.items=(d.items||[]).filter(i=>!ids.has(i.id));d.items.forEach(i=>{const g=mg.get(i.id);if(g&&i.t===g.t)i.t=g.old})},"undo")}}
  async function toggle(lid,iid,on){
    const cur=rec(lid),it=cur&&(cur.items||[]).find(i=>i.id===iid);if(!it)return{ok:false};const was=!!it.done;on=!!on;if(was===on)return{ok:true};
    const r=await mut(lid,d=>{const x=d.items.find(i=>i.id===iid);if(!x)return false;x.done=on;if(on)x.doneAt=nowISO();else delete x.doneAt},"toggle");if(!r.ok)return r;
    return{ok:true,undo:()=>mut(lid,d=>{const x=d.items.find(i=>i.id===iid);if(!x)return false;x.done=was;if(was)x.doneAt=nowISO();else delete x.doneAt},"undo")}}
  async function remove(lid,iid){
    const cur=rec(lid),idx=cur?(cur.items||[]).findIndex(i=>i.id===iid):-1;if(idx<0)return{ok:false};const old=JSON.parse(JSON.stringify(cur.items[idx]));
    const r=await mut(lid,d=>{d.items=d.items.filter(i=>i.id!==iid)},"remove");if(!r.ok)return r;
    return{ok:true,t:old.t,undo:()=>mut(lid,d=>{if(d.items.some(i=>i.id===old.id))return false;d.items.splice(Math.min(idx,d.items.length),0,old)},"undo")}}
  async function clearDone(lid){
    const cur=rec(lid);if(!cur)return{ok:false};const gone=(cur.items||[]).map((i,ix)=>({i:JSON.parse(JSON.stringify(i)),ix})).filter(x=>x.i.done);if(!gone.length)return{ok:false,none:true};
    const ids=new Set(gone.map(x=>x.i.id));
    const r=await mut(lid,d=>{d.items=d.items.filter(i=>!ids.has(i.id))},"clear");if(!r.ok)return r;
    return{ok:true,n:gone.length,undo:()=>mut(lid,d=>{gone.forEach(x=>{if(!d.items.some(i=>i.id===x.i.id))d.items.splice(Math.min(x.ix,d.items.length),0,x.i)})},"undo")}}
  async function create(name,color){
    name=short(String(name||"").trim(),30);if(!name)return{ok:false,msg:"Ponle un nombre a la lista."};
    const k=fold(name),ex=raw().find(l=>fold(l.name)===k);
    if(ex){if(ex.archived){const r=await mut(ex.id,d=>{delete d.archived},"restore");return r.ok?{ok:true,id:ex.id,restored:true,undo:()=>mut(ex.id,d=>{d.archived=true},"undo")}:{ok:false}}
      return{ok:false,msg:"Ya tienes una lista con ese nombre."}}
    const id=uid("l"),o=Math.max(1,...S.lists.map(l=>+l.order||0))+1,col=LST_COLORS.includes(color)?color:LST_COLORS[(S.lists.length+2)%LST_COLORS.length];
    const doc={name,color:col,order:o,items:[],created:nowISO(),updated:nowISO()};
    setLocal(id,doc);LPEND[id]=(LPEND[id]||0)+1;emit(id,"create");
    let ok=false;try{ok=await save("lists/"+id,doc)}catch(e){logErr("datos","listas: crear",e)}LPEND[id]--;
    if(!ok){setLocal(id,null);emit(id,"revert");return{ok:false}}
    return{ok:true,id,created:true,name,undo:async()=>{setLocal(id,null);del("lists/"+id);emit(id,"undo")}}}
  async function rename(id,name){
    if(isBase(id)||!rec(id))return{ok:false,msg:"Esta lista no se renombra."};
    name=short(String(name||"").trim(),30);if(!name)return{ok:false,msg:"Ponle un nombre a la lista."};
    const k=fold(name);if(raw().some(l=>l.id!==id&&fold(l.name)===k))return{ok:false,msg:"Ya tienes una lista con ese nombre."};
    const old=rec(id).name;const r=await mut(id,d=>{d.name=name},"rename");return r.ok?{ok:true,undo:()=>mut(id,d=>{d.name=old},"undo")}:r}
  async function setColor(id,c){if(!LST_COLORS.includes(c)||!rec(id))return{ok:false};const old=rec(id).color;return mut(id,d=>{d.color=c},"color").then(r=>r.ok?{ok:true,undo:()=>mut(id,d=>{d.color=old},"undo")}:r)}
  async function archive(id,on){
    if(isBase(id)||!rec(id))return{ok:false,msg:"Esta lista no se archiva."};
    const r=await mut(id,d=>{if(on)d.archived=true;else delete d.archived},on?"archive":"restore");return r.ok?{ok:true,undo:()=>mut(id,d=>{if(on)delete d.archived;else d.archived=true},"undo")}:r}
  async function move(id,dir){
    const a=all(),i=a.findIndex(l=>l.id===id),j=i+(dir<0?-1:1);if(i<0||j<0||j>=a.length)return{ok:false};
    const ids=a.map(l=>l.id);[ids[i],ids[j]]=[ids[j],ids[i]];let ok=true;
    for(let n=0;n<ids.length;n++){const l=rec(ids[n]);if((+l.order||0)!==n){const r=await mut(ids[n],d=>{d.order=n},"move");if(!r.ok)ok=false}}
    return{ok}}
  /* P19: juntar repetidos, marcar lista de compras y partir un ítem en varios (propuesta de Claude aceptada) */
  async function merge(lid){const cur=rec(lid);if(!cur||!isShop(cur))return{ok:false};const before=JSON.parse(JSON.stringify(cur.items||[])),plan=lsDups(cur);if(!plan.n)return{ok:false,none:true};
    const r=await mut(lid,d=>{d.items=d.items.filter(i=>!plan.gone.has(i.id));d.items.forEach(i=>{if(plan.set.has(i.id))i.t=plan.set.get(i.id)})},"merge");
    return r.ok?{ok:true,n:plan.n,undo:()=>mut(lid,d=>{d.items=before},"undo")}:r}
  async function setShop(id,on){const cur=rec(id);if(!cur||isBase(id))return{ok:false,msg:"Esta lista no cambia de tipo."};on=!!on;if(isShop(cur)===on)return{ok:true};
    const r=await mut(id,d=>{if(on)d.shop=true;else delete d.shop},"shop");return r.ok?{ok:true,undo:()=>mut(id,d=>{if(on)delete d.shop;else d.shop=true},"undo")}:r}
  async function split(lid,map){const cur=rec(lid);if(!cur)return{ok:false};const before=JSON.parse(JSON.stringify(cur.items||[]));
    const r=await mut(lid,d=>{const out=[];let n=0;(d.items||[]).forEach(i=>{const ts=map.get(i.id);if(!ts||!ts.length){out.push(i);return}n++;ts.forEach((t,j)=>out.push(j?{id:uid("i"),t:short(t,140),done:false,at:nowISO()}:Object.assign({},i,{t:short(t,140)})))});if(!n)return false;d.items=out.slice(0,500)},"split");
    return r.ok?{ok:true,undo:()=>mut(lid,d=>{d.items=before},"undo")}:r}
  return{all,archived,get,find,openN,items,due,text,summary,entries,add,toggle,remove,clearDone,create,rename,setColor,archive,move,isBase,fold,merge,setShop,split,isShop:id=>isShop(rec(id)),looksShop:lsLooksShop}})();
/* ---------- pintar ---------- */
const lstCol=l=>"var(--"+(LST_COLORS.includes(l.color)?l.color:"c1")+")";
function lstItemsHTML(l,opt){if(isShop(l))return lstShopHTML(l,opt);const t=today(),f=l.id==="pendientes"&&!opt.big?LSTUI.filter:"todos",its=LST.items(l.id,{filter:opt.big?"todos":f});
  if(!its.length)return`<p class="hint lst-em">${f==="todos"?"Sin ítems. Agrega el primero abajo.":"Nada para este filtro."}</p>`;
  return`<ul class="lst-ul">${its.map(it=>`<li class="lst-i${it.done?" on":""}"><label class="lst-lb"><input type="checkbox" data-li="${esc(it.id)}"${it.done?" checked":""}><span class="lst-tx">${T(it.t)}</span></label>${it.due&&!it.done&&!opt.big?`<span class="lst-due${it.due<t?" over":""}">${it.due<t?"Vencido · ":""}${esc(pretty(it.due))}</span>`:""}${opt.big?"":`<button type="button" class="lst-x" data-la="rm" data-v="${esc(it.id)}" aria-label="Quitar «${esc(short(it.t,30))}»">×</button>`}</li>`).join("")}</ul>`}
function lstCardHTML(l,o){o=o||{};const t=today(),n=LST.openN(l.id),base=LST.isBase(l.id),dn=(l.items||[]).filter(i=>i.done).length;
  if(o.big&&isShop(l))return lstMapHTML(l);   /* P20 */
  if(o.big)return`<section class="lst-l lst-big on" data-lid="${esc(l.id)}" style="--lc:${lstCol(l)}"><div class="lst-hd"><h4><span class="lst-dot"></span>${T(l.name)}</h4><span class="chip">${n}</span><button type="button" class="btn sm" data-la="unstore">Salir de la vista grande</button></div>${lstItemsHTML(l,{big:true})}</section>`;
  const shop=isShop(l),pvOn=shop&&!!LSTUI.pv&&LSTUI.pv.lid===l.id&&!!LSTUI.pv.qn===!!o.qn,zpOn=shop&&!o.qn&&!!LSTUI.zp&&LSTUI.zp.lid===l.id;
  const pend=l.id==="pendientes",its=l.items||[],cH=its.filter(i=>!i.done&&i.due===t).length,cV=its.filter(i=>!i.done&&i.due&&i.due<t).length;
  const flt=pend?`<div class="seg sm lst-flt" role="group" aria-label="Filtrar pendientes">${[["hoy","Hoy"+(cH?" "+cH:"")],["vencidos","Vencidos"+(cV?" "+cV:"")],["todos","Todos"]].map(([k,lb])=>`<button type="button" data-la="flt" data-v="${k}" aria-pressed="${LSTUI.filter===k}">${lb}</button>`).join("")}</div>`:"";
  const menu=!o.qn&&LSTUI.menu===l.id?`<div class="lst-menu">${base?"":`<div class="lst-mr"><input class="lst-ren" data-lid="${esc(l.id)}" maxlength="30" value="${esc(l.name)}" aria-label="Nombre de la lista"><button type="button" class="btn sm" data-la="ren">Renombrar</button></div>`}<div class="lst-mr"><span class="hint">Color</span>${LST_COLORS.map(c=>`<button type="button" class="lst-sw" data-la="col" data-v="${c}" style="--lc:var(--${c})" aria-pressed="${l.color===c}" aria-label="Color ${c.slice(1)}"></button>`).join("")}</div><div class="lst-mr"><button type="button" class="btn sm" data-la="up">Subir</button><button type="button" class="btn sm" data-la="down">Bajar</button>${base?"":`<button type="button" class="btn sm" data-la="arch">Archivar</button>`}</div>${lstMenuShop(l)}</div>`:"";
  return`<section class="lst-l${base?" base":""}${o.on?" on":""}" data-lid="${esc(l.id)}" style="--lc:${lstCol(l)}"><div class="lst-hd"><h4><span class="lst-dot"></span>${T(l.name)}</h4><span class="chip">${n}</span>${shop&&!o.qn&&n?`<button type="button" class="btn sm primary lst-mapb" data-la="store" aria-label="Abrir el Mapa de tienda de ${esc(l.name)}"><span aria-hidden="true">🗺</span> Mapa de tienda</button>`:""}${o.qn?"":`<button type="button" class="btn sm ghost lst-mb" data-la="menu" aria-expanded="${LSTUI.menu===l.id}" aria-label="Opciones de la lista">⋯</button>`}</div>${flt}${menu}${lstItemsHTML(l,{})}${shop?lstUsualHTML(l):""}${pvOn?lstPvHTML():""}${zpOn?lstZpHTML():""}
    <form class="lst-add" data-lid="${esc(l.id)}"${pvOn?" hidden":""}><input class="lst-in" data-lid="${esc(l.id)}" type="text" maxlength="${shop?3000:400}" autocomplete="off" aria-label="Agregar a ${esc(l.name)}" placeholder="${pend?"Agregar pendiente (ej. pagar luz viernes)":shop?"Escribe o pega tu lista (ej. 2 kg tomate, leche x3)":"Agregar a "+esc(l.name)}"><button type="submit" class="btn sm primary">Agregar</button></form>
    <div class="lst-ft"><button type="button" class="btn sm ghost" data-la="clr"${dn?"":" disabled"}>Limpiar completados${dn?" ("+dn+")":""}</button><button type="button" class="btn sm ghost" data-la="copy"${n?"":" disabled"}>Copiar lista</button>${shop?lstFtShop(l,o):""}${o.qn||shop?"":`<button type="button" class="btn sm ghost" data-la="store"${n?"":" disabled"}>Vista grande</button>`}</div></section>`}
function lstChipsHTML(sel,o){o=o||{};const a=LST.all();
  return`<div class="lst-chips" role="group" aria-label="Elegir lista">${a.map(l=>`<button type="button" class="qn-ch lst-ch${LST.isBase(l.id)?" base":""}" data-la="sel" data-v="${esc(l.id)}" aria-pressed="${sel===l.id}" style="--lc:${lstCol(l)}">${T(l.name)} · ${LST.openN(l.id)}</button>`).join("")}${o.qn?"":`<button type="button" class="qn-ch lst-ch tm" data-la="new">+ Nueva lista</button>`}</div>`}
function lstBodyHTML(){
  if(LSTUI.store){const l=LST.get(LSTUI.store);if(l&&!l.archived)return lstCardHTML(l,{big:true});LSTUI.store=""}
  const a=LST.all();if(!a.some(l=>l.id===LSTUI.sel))LSTUI.sel="pendientes";
  const ar=LST.archived();
  return lstChipsHTML(LSTUI.sel)+
    (LSTUI.newOpen?`<form class="lst-new" id="lst-new"><input class="lst-in" id="lst-new-in" type="text" maxlength="30" autocomplete="off" placeholder="Nombre de la lista (ej. Viaje)" aria-label="Nombre de la lista nueva"><button type="submit" class="btn sm primary">Crear</button><button type="button" class="btn sm ghost" data-la="newx">Cancelar</button></form>`:"")+
    `<div class="lst-grid">${a.map(l=>lstCardHTML(l,{on:l.id===LSTUI.sel})).join("")}</div>`+
    (ar.length?`<div class="lst-ar"><button type="button" class="btn sm ghost" data-la="archs" aria-expanded="${LSTUI.arch}">Archivadas (${ar.length})</button>${LSTUI.arch?ar.map(l=>`<span class="lst-arr">${T(l.name)} <button type="button" class="btn sm" data-la="unarch" data-v="${esc(l.id)}">Restaurar</button></span>`).join(""):""}</div>`:"")}
/* P20 · Mapa de tienda (antes «Modo tienda»): un color y un icono por zona, avance por zona y total, la zona que toca resaltada y la
   zona completa plegada con su marca de logro. Mismos datos: nada nuevo que guardar. Solo para listas de compras */
const LZ_ICO={fv:"🥬",ca:"🥩",re:"🧀",pa:"🥖",de:"🥫",be:"🥤",li:"🧼",ot:"📦"};
function lstMapHTML(l){const gs=lsGroups(l),tot=gs.reduce((a,g)=>a+g.open.length+g.done.length,0),hech=gs.reduce((a,g)=>a+g.done.length,0),cur=(gs.find(g=>g.open.length)||{}).z,pc=x=>tot?Math.round(x*100):0;
  const li=it=>{const p=it.p;return`<li class="lst-i${it.done?" on":""}"><label class="lst-lb"><input type="checkbox" data-li="${esc(it.id)}"${it.done?" checked":""}><span class="lst-tx">${p.qty!==null?`<b class="lst-q">${esc(lqfmt(p.qty)+(p.unit?" "+p.unit:""))}</b> ${T(p.name)}`:T(it.t)}</span></label></li>`};
  return`<section class="lst-l lst-big lst-map on" data-lid="${esc(l.id)}" style="--lc:${lstCol(l)}"><div class="lst-hd"><h4><span aria-hidden="true">🗺</span> Mapa de tienda · ${T(l.name)}</h4><span class="chip">${hech} de ${tot}</span><button type="button" class="btn sm" data-la="unstore">Salir del mapa</button></div>
  <div class="lst-mapbar" role="progressbar" aria-label="En el carrito" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${hech}"><span style="width:${pc(hech/(tot||1))}%"></span></div>${tot&&hech===tot?`<p class="lst-mapok">✓ ¡Todo en el carrito!</p>`:""}
  ${gs.map(g=>{const n=g.open.length+g.done.length,d=g.done.length,full=!g.open.length,show=!full||!!(LSTUI.zx&&LSTUI.zx[g.z]),w=Math.round(d/n*100);
    const head=`<span class="lst-mzi" aria-hidden="true">${LZ_ICO[g.z]||"📦"}</span><span class="lst-mzn">${esc(g.name)}</span><span class="lst-mzc">${full?"✓ Zona completa":d+" de "+n}</span>`;
    return`<div class="lst-z lst-mz${g.z===cur?" cur":""}${full?" full":""}" data-z="${g.z}">${full?`<button type="button" class="lst-mzh" data-la="zx" data-v="${g.z}" aria-expanded="${show}">${head}</button>`:`<div class="lst-mzh">${head}${g.z===cur?`<span class="lst-mzt">Toca aquí</span>`:""}</div>`}<div class="lst-mzb" aria-hidden="true"><span style="width:${w}%"></span></div>${show?`<ul class="lst-ul">${g.open.concat(g.done).map(li).join("")}</ul>`:""}</div>`}).join("")}</section>`}
/* repinta sin perder lo escrito en los cuadros de agregar */
function lstPaint(root,html){
  const vals={};let foc=null,fs=0,fe=0;root.querySelectorAll("input.lst-in,input.lst-ren,input.lst-pvi").forEach(i=>{const k=(i.id||i.className.split(" ")[0])+"|"+(i.dataset.lid||"")+"|"+(i.dataset.pi||"");if(i.value)vals[k]=i.value;if(i===document.activeElement){foc=k;fs=i.selectionStart;fe=i.selectionEnd}});
  if(!agSet(root,html))return;
  root.querySelectorAll("input.lst-in,input.lst-ren,input.lst-pvi").forEach(i=>{const k=(i.id||i.className.split(" ")[0])+"|"+(i.dataset.lid||"")+"|"+(i.dataset.pi||"");if(k in vals&&i.classList.contains("lst-in"))i.value=vals[k];if(k===foc){i.focus();try{i.setSelectionRange(fs,fe)}catch(e){}}})}
function lstRender(){const card=$("lst-card");if(!card)return;const sm=$("lst-sum");if(sm)sm.textContent=LST.summary();if(!card.open)return;lstPaint($("lst-body"),lstBodyHTML())}
function qnLsRender(){const root=$("qn-ls");if(!root||$("qn-back").hidden||!K.QN||K.QN.tab!=="l")return;
  const a=LST.all();if(!a.some(l=>l.id===LSTUI.qsel))LSTUI.qsel=a[0]?a[0].id:"super";const l=LST.get(LSTUI.qsel);
  lstPaint(root,lstChipsHTML(LSTUI.qsel,{qn:true})+(l?lstCardHTML(l,{qn:true,on:true}):""))}
function lstRefresh(){try{lstRender()}catch(e){logErr("interfaz","listas: pintar",e)}try{qnLsRender()}catch(e){logErr("interfaz","listas: nota rápida",e)}soon()}
BUS.on("lst:cambio",lstRefresh);
/* acciones (la misma delegación sirve para la tarjeta de la Agenda y para la pestaña de la Nota rápida) */
function lstUndoToast(msg,r){if(!r||!r.ok)return;toastUndo(msg,async()=>{try{await r.undo();toast("Deshecho")}catch(e){logErr("interfaz","listas: deshacer",e);toast("No se pudo deshacer.")}})}
async function lstAdd(root,lid,val){
  const l=LST.get(lid);if(!l||!String(val||"").trim())return;
  if(isShop(l)){   /* P19: lo claro se agrega de una vez (con Deshacer); lo dudoso pasa por la vista previa */
    const rows=lsShop(val);if(!rows.length)return;
    if(rows.some(r=>r.flag)||(rows.length>1&&rows.some(r=>r.zone==="ot"))){lstPvOpen(root,lid,rows);return}
    const r=await LST.add(lid,rows.map(x=>({t:x.t})));
    if(r.dup)toast(r.dupMsg);else if(r.ok)lstUndoToast("Agregado a «"+r.name+"»: "+short(r.items.map(x=>x.t).join(", "),70),r);return}
  const texts=lsSplit(val,lid==="pendientes"?0:1),r=await LST.add(lid,LST.entries(lid,texts));
  if(r.dup)toast(r.dupMsg);else if(r.ok)lstUndoToast("Agregado a «"+r.name+"»: "+short(r.items.map(x=>x.t).join(", "),70),r)}
function lstClick(e){
  const root=e.currentTarget,qn=root.id==="qn-ls",sk=qn?"qsel":"sel",b=e.target.closest("button[data-la]");if(!b||!root.contains(b)||b.disabled)return;
  const a=b.dataset.la,v=b.dataset.v,sec=b.closest("[data-lid]"),lid=sec?sec.dataset.lid:"";
  try{
    if(lstAct19(a,v,b,root,lid,qn))return;
    if(a==="sel"){LSTUI[sk]=v;LSTUI.menu="";if(!qn)lstSaveUI();lstRefresh();return}
    if(a==="flt"){LSTUI.filter=v;lstSaveUI();lstRefresh();return}
    if(a==="menu"){LSTUI.menu=LSTUI.menu===lid?"":lid;lstRefresh();return}
    if(a==="store"){LSTUI.store=lid;LSTUI.zx={};lstRefresh();return}
    if(a==="zx"){LSTUI.zx=LSTUI.zx||{};LSTUI.zx[v]=!LSTUI.zx[v];lstRefresh();return}   /* P20: abrir o plegar una zona completa del mapa */
    if(a==="unstore"){LSTUI.store="";lstRefresh();return}
    if(a==="new"){LSTUI.newOpen=true;lstRefresh();const i=$("lst-new-in");if(i)i.focus();return}
    if(a==="newx"){LSTUI.newOpen=false;lstRefresh();return}
    if(a==="archs"){LSTUI.arch=!LSTUI.arch;lstRefresh();return}
    if(a==="rm"){LST.remove(lid,v).then(r=>{if(r.ok)lstUndoToast("Quitado: «"+short(r.t,40)+"»",r)});return}
    if(a==="clr"){LST.clearDone(lid).then(r=>{if(r.ok)lstUndoToast("Quité "+r.n+" completado"+(r.n===1?"":"s")+".",r)});return}
    if(a==="copy"){const t=LST.text(lid);let p;try{p=navigator.clipboard.writeText(t)}catch(x){p=Promise.reject(x)}p.then(()=>toast("Lista copiada."),()=>toast("No se pudo copiar la lista."));return}
    if(a==="ren"){const i=root.querySelector('.lst-ren[data-lid="'+lid+'"]');LST.rename(lid,i?i.value:"").then(r=>{if(!r.ok)toast(r.msg||"No se pudo renombrar.");else{LSTUI.menu="";lstRefresh();lstUndoToast("Lista renombrada.",r)}});return}
    if(a==="col"){LST.setColor(lid,v);return}
    if(a==="up"||a==="down"){LST.move(lid,a==="up"?-1:1);return}
    if(a==="arch"){LST.archive(lid,true).then(r=>{if(!r.ok){toast(r.msg||"No se pudo archivar.");return}if(LSTUI.sel===lid){LSTUI.sel="pendientes";lstSaveUI()}LSTUI.menu="";lstRefresh();lstUndoToast("Lista archivada.",r)});return}
    if(a==="unarch"){LST.archive(v,false).then(r=>{if(r.ok)lstUndoToast("Lista restaurada.",r)});return}
  }catch(x){logErr("interfaz","listas: "+a,x)}}
function lstChange(e){if(lstChange19(e))return;const i=e.target.closest&&e.target.closest("input[data-li]");if(!i)return;const sec=i.closest("[data-lid]");if(!sec)return;
  LST.toggle(sec.dataset.lid,i.dataset.li,i.checked).catch(x=>logErr("interfaz","listas: marcar",x))}
function lstSubmit(e){const f=e.target;
  if(f.id==="lst-new"){e.preventDefault();const i=$("lst-new-in");LST.create(i?i.value:"").then(r=>{if(!r.ok){toast(r.msg||"No se pudo crear la lista.");return}LSTUI.newOpen=false;LSTUI.sel=r.id;lstSaveUI();lstRefresh();lstUndoToast(r.restored?"Lista restaurada.":"Lista creada.",r)});return}
  if(f.classList&&f.classList.contains("lst-add")){e.preventDefault();const i=f.querySelector(".lst-in"),v=i.value;if(!v.trim())return;i.value="";const p=lstAdd(f.closest("#lst-body,#qn-ls"),f.dataset.lid,v);i.focus();p.catch(x=>logErr("interfaz","listas: agregar",x))}}
(function(){const card=$("lst-card");
  [$("lst-body"),$("qn-ls")].forEach(r=>{if(!r)return;r.addEventListener("click",lstClick);r.addEventListener("change",lstChange);r.addEventListener("submit",lstSubmit);r.addEventListener("paste",lstPaste)});
  if(card){card.open=!!LSTUI.open;card.addEventListener("toggle",()=>{LSTUI.open=card.open;lstSaveUI();if(card.open)lstRender()})}})();
/* ---------- P19 · pintar y acciones de las listas de compras ---------- */
function lstShopHTML(l,opt){const gs=lsGroups(l);if(!gs.length)return`<p class="hint lst-em">Sin productos. Escribe o pega tu lista abajo.</p>`;
  return gs.map(g=>`<div class="lst-z" data-z="${g.z}"><div class="lst-zh"><span>${esc(g.name)}</span><span class="chip">${g.open.length}</span></div><ul class="lst-ul">${g.open.concat(g.done).map(it=>{const p=it.p,ed=!opt.big&&LSTUI.zed===it.id;
    return`<li class="lst-i${it.done?" on":""}"><label class="lst-lb"><input type="checkbox" data-li="${esc(it.id)}"${it.done?" checked":""}><span class="lst-tx">${p.qty!==null?`<b class="lst-q">${esc(lqfmt(p.qty)+(p.unit?" "+p.unit:""))}</b> ${T(p.name)}`:T(it.t)}</span></label>${opt.big?"":`<button type="button" class="lst-x lst-zb" data-la="zed" data-v="${esc(it.id)}" aria-expanded="${ed}" aria-label="Cambiar la zona de «${esc(short(it.t,30))}»">⇄</button><button type="button" class="lst-x" data-la="rm" data-v="${esc(it.id)}" aria-label="Quitar «${esc(short(it.t,30))}»">×</button>`}</li>${ed?`<li class="lst-zs" data-iid="${esc(it.id)}">${LZ.map(([k,n])=>`<button type="button" class="qn-ch" data-la="zset" data-v="${k}" aria-pressed="${k===g.z}">${esc(n)}</button>`).join("")}</li>`:""}`}).join("")}</ul></div>`).join("")}
function lsUsual(l){const f=MEM.freq[l.id]||{},open=new Set((l.items||[]).filter(i=>!i.done).map(i=>lsItem(i.t).key));
  return Object.keys(f).filter(k=>f[k].n>=2&&!open.has(k)).sort((a,b)=>f[b].n-f[a].n||a.localeCompare(b)).slice(0,6).map(k=>({k,t:f[k].t}))}
function lstUsualHTML(l){const u=lsUsual(l);return u.length?`<div class="lst-us"><span class="hint">Lo de siempre</span>${u.map(x=>`<button type="button" class="qn-ch" data-la="usual" data-v="${esc(x.k)}">+ ${T(x.t)}</button>`).join("")}</div>`:""}
function lstPvHTML(){const pv=LSTUI.pv,n=pv.rows.length,need=pv.rows.some(r=>r.flag==="p"||(r.z||lzone(lsItem(r.s).key))==="ot");
  return`<div class="lst-pv"><p class="lst-pvh">${pv.ai?"Propuesta de Claude":"Entendí"}: ${n} producto${n===1?"":"s"}. Corrige lo que haga falta; nada se guarda hasta que pulses Agregar.</p><ul class="lst-pvl">${pv.rows.map((r,i)=>{const p=lsItem(r.s),z=r.z||lzone(p.key);
    return`<li class="lst-pvr${r.flag?" fl":""}"><input class="lst-pvi" data-pi="${i}" type="text" maxlength="400" autocomplete="off" value="${esc(r.s)}" aria-label="Producto ${i+1}"><select class="lst-pvz" data-pz="${i}" aria-label="Zona de ${esc(short(p.name,30))}">${LZ.map(([k,nm])=>`<option value="${k}"${k===z?" selected":""}>${esc(nm)}</option>`).join("")}</select>${r.flag==="p"?`<button type="button" class="qn-ch" data-la="pvsplit" data-v="${i}">Partir</button>`:""}<button type="button" class="lst-x" data-la="pvx" data-v="${i}" aria-label="Quitar «${esc(short(r.s,30))}»">×</button></li>`}).join("")}</ul>
    <div class="lst-pva"><button type="button" class="btn sm primary" data-la="pvok"${n&&!LSTUI.ai?"":" disabled"}>Agregar ${n}</button>${need?`<button type="button" class="btn sm" data-la="pvai"${LSTUI.ai?" disabled":""}>${LSTUI.ai?"Claude está acomodando…":"Acomodar con Claude"}</button>`:""}<button type="button" class="btn sm ghost" data-la="pvno">Cancelar</button></div></div>`}
function lstZpHTML(){const zp=LSTUI.zp;
  return`<div class="lst-pv lst-zp"><p class="lst-pvh">Propuesta de Claude. Nada cambia hasta que aceptes; lo aceptado queda aprendido.</p><ul class="lst-pvl">${zp.rows.map(x=>`<li class="lst-zpr">«${T(short(x.old,60))}» → ${x.ps.length===1?`<b>${esc(LZ_N[x.ps[0].zone])}</b>`:x.ps.map(p=>`${T(p.t)} <span class="hint">(${esc(LZ_N[p.zone])})</span>`).join(" · ")}</li>`).join("")}</ul>
    <div class="lst-pva"><button type="button" class="btn sm primary" data-la="zpok">Aceptar</button><button type="button" class="btn sm ghost" data-la="zpno">Descartar</button></div></div>`}
function lstFtShop(l,o){const d=lsDups(l).n,ot=(l.items||[]).filter(i=>!i.done&&lzone(lsItem(i.t).key)==="ot").length;
  return(d?`<button type="button" class="btn sm ghost" data-la="merge">Juntar repetidos (${d})</button>`:"")+(ot&&!o.qn?`<button type="button" class="btn sm ghost" data-la="zai"${LSTUI.ai?" disabled":""}>${LSTUI.ai?"Claude está acomodando…":"Acomodar con Claude ("+ot+")"}</button>`:"")}
function lstMenuShop(l){if(l.id==="pendientes")return"";const shop=isShop(l),o=zoneOrder();
  return(LST.isBase(l.id)?"":`<div class="lst-mr"><button type="button" class="btn sm" data-la="shop" aria-pressed="${shop}">${shop?"Quitar «lista de compras»":"Hacerla lista de compras"}</button><span class="hint">Lee cantidades y agrupa por zonas de la tienda.</span></div>`)+
    (shop?`<div class="lst-zo"><span class="hint">Orden de las zonas (tu recorrido en la tienda; vale para todas tus listas de compras)</span>${o.map((z,i)=>`<div class="lst-zor"><span>${esc(LZ_N[z])}</span><button type="button" class="btn sm" data-la="zup" data-v="${z}"${i?"":" disabled"} aria-label="Subir ${esc(LZ_N[z])}">↑</button><button type="button" class="btn sm" data-la="zdn" data-v="${z}"${i<o.length-1?"":" disabled"} aria-label="Bajar ${esc(LZ_N[z])}">↓</button></div>`).join("")}</div>`:"")}
async function lstPvOk(){const pv=LSTUI.pv;if(!pv)return;const pairs=[],ents=[];
  pv.rows.forEach(r=>{const p=lsItem(r.s);if(!p.name.trim())return;ents.push({t:p.t});if(r.z&&r.z!==lzone(p.key))pairs.push([p.key,r.z])});
  LSTUI.pv=null;lstRefresh();if(!ents.length)return;
  const a=pairs.length?await lsLearn(pairs):null,r=await LST.add(pv.lid,ents);
  if(r.dup)toast(r.dupMsg);else if(r.ok)toastUndo("Agregado a «"+r.name+"»: "+short(r.items.map(x=>x.t).join(", "),70),async()=>{try{await r.undo();if(a&&a.undo)await a.undo();toast("Deshecho")}catch(e){logErr("interfaz","listas: deshacer",e);toast("No se pudo deshacer.")}})}
async function lstPvAI(){const pv=LSTUI.pv;if(!pv||LSTUI.ai)return;LSTUI.ai=true;lstRefresh();const r=await lsAI(pv.rows.map(x=>x.s));LSTUI.ai=false;
  if(LSTUI.pv!==pv){lstRefresh();return}
  if(!r.ok){lstRefresh();toast(AI_MSG[r.why]);return}
  const by=new Map(r.out.map(x=>[x.i,x.ps]));pv.rows=pv.rows.flatMap((row,i)=>by.has(i)?by.get(i).map(p=>({s:p.t,z:p.zone,flag:""})):[row]).slice(0,60);pv.ai=true;lstRefresh()}
async function lstZAI(lid){const l=LST.get(lid);if(!l||LSTUI.ai)return;const its=(l.items||[]).filter(i=>!i.done&&lzone(lsItem(i.t).key)==="ot").slice(0,40);if(!its.length)return;
  LSTUI.ai=true;lstRefresh();const r=await lsAI(its.map(i=>i.t));LSTUI.ai=false;
  if(!r.ok){lstRefresh();toast(AI_MSG[r.why]);return}
  const rows=r.out.map(x=>({iid:its[x.i].id,old:its[x.i].t,ps:x.ps})).filter(x=>x.ps.length>1||x.ps[0].zone!=="ot");
  if(!rows.length){lstRefresh();toast(AI_MSG.vacio);return}
  LSTUI.zp={lid,rows};lstRefresh()}
async function lstZpOk(){const zp=LSTUI.zp;if(!zp)return;LSTUI.zp=null;const pairs=[],map=new Map();
  zp.rows.forEach(x=>{if(x.ps.length===1)pairs.push([lsItem(x.old).key,x.ps[0].zone]);else{map.set(x.iid,x.ps.map(p=>p.t));x.ps.forEach(p=>{if(p.zone!=="ot")pairs.push([lsItem(p.t).key,p.zone])})}});
  const a=pairs.length?await lsLearn(pairs):null,b=map.size?await LST.split(zp.lid,map):null;lstRefresh();
  if((a&&!a.ok&&!b)||(b&&!b.ok)){toast("No se pudo guardar la propuesta.");return}
  toastUndo("Acomodé "+zp.rows.length+" producto"+(zp.rows.length===1?"":"s")+" con la propuesta de Claude.",async()=>{try{if(b&&b.undo)await b.undo();if(a&&a.undo)await a.undo();toast("Deshecho")}catch(e){logErr("interfaz","listas: deshacer",e);toast("No se pudo deshacer.")}})}
function lstAct19(a,v,b,root,lid,qn){const pv=LSTUI.pv,bad=w=>x=>logErr("interfaz","listas: "+w,x);
  switch(a){
    case"zed":LSTUI.zed=LSTUI.zed===v?"":v;lstRefresh();return true;
    case"zset":{const li=b.closest(".lst-zs"),l=LST.get(lid),it=l&&li&&(l.items||[]).find(i=>i.id===li.dataset.iid);LSTUI.zed="";if(!it){lstRefresh();return true}
      const p=lsItem(it.t);if(lzone(p.key)===v){lstRefresh();return true}
      lsLearn([[p.key,v]]).then(r=>{if(r.ok)lstUndoToast("«"+short(p.name,30)+"» ahora va en "+LZ_N[v]+". Aprendido.",r)}).catch(bad(a));return true}
    case"usual":{const f=(MEM.freq[lid]||{})[v];if(f)LST.add(lid,[{t:f.t}]).then(r=>{if(r.dup)toast(r.dupMsg);else if(r.ok)lstUndoToast("Agregado a «"+r.name+"»: "+short(f.t,50),r)}).catch(bad(a));return true}
    case"merge":LST.merge(lid).then(r=>{if(r.ok)lstUndoToast("Junté "+r.n+" repetido"+(r.n===1?"":"s")+".",r)}).catch(bad(a));return true;
    case"shop":{const on=!LST.isShop(lid);LST.setShop(lid,on).then(r=>{if(r.ok)lstUndoToast(on?"Ahora es lista de compras: lee cantidades y agrupa por zonas.":"Ya no es lista de compras.",r)}).catch(bad(a));return true}
    case"zup":case"zdn":{const o=zoneOrder(),i=o.indexOf(v),j=i+(a==="zup"?-1:1);if(i<0||j<0||j>=o.length)return true;[o[i],o[j]]=[o[j],o[i]];memPut(d=>{d.order=o}).catch(bad(a));return true}
    case"pvno":LSTUI.pv=null;lstRefresh();return true;
    case"pvx":if(pv){pv.rows.splice(+v,1);if(!pv.rows.length)LSTUI.pv=null;lstRefresh()}return true;
    case"pvsplit":{const i=root.querySelector('.lst-pvi[data-pi="'+v+'"]');if(i){i.focus();toast("Separa los productos con comas y pulsa Enter.")}return true}
    case"pvok":lstPvOk().catch(bad(a));return true;
    case"pvai":lstPvAI().catch(bad(a));return true;
    case"zai":lstZAI(lid).catch(bad(a));return true;
    case"zpok":lstZpOk().catch(bad(a));return true;
    case"zpno":LSTUI.zp=null;lstRefresh();return true}
  return false}
function lstChange19(e){const pv=LSTUI.pv,t=e.target;if(!pv||!t||!t.classList)return false;
  if(t.classList.contains("lst-pvi")){const i=+t.dataset.pi,old=pv.rows[i];if(!old)return true;const rs=lsShop(t.value);
    pv.rows.splice(i,1,...rs.map(r=>({s:r.t,z:rs.length===1?old.z:"",flag:rs.length===1&&r.flag==="p"?"p":""})));if(!pv.rows.length)LSTUI.pv=null;lstRefresh();return true}
  if(t.classList.contains("lst-pvz")){const r=pv.rows[+t.dataset.pz];if(r)r.z=t.value;lstRefresh();return true}
  return false}
function lstPvOpen(root,lid,rows){LSTUI.pv={lid,qn:root&&root.id==="qn-ls",ai:false,rows:rows.map(r=>({s:r.t,z:"",flag:r.flag}))};lstRefresh()}
/* pegar varias líneas en el cuadro de una lista de compras abre la vista previa (un <input> perdería los saltos de línea) */
function lstPaste(e){const i=e.target&&e.target.closest&&e.target.closest("input.lst-in[data-lid]");if(!i)return;const l=LST.get(i.dataset.lid);if(!l||!isShop(l))return;
  let tx="";try{tx=(e.clipboardData||window.clipboardData).getData("text")}catch(x){return}if(!/\n/.test(tx.trim()))return;
  e.preventDefault();const rows=lsShop((i.value?i.value+"\n":"")+tx);i.value="";if(rows.length)lstPvOpen(e.currentTarget,l.id,rows)}
window.__p19={LZ,lsItem,lsShop,lsStrip,lzone,lkey,lsDups,lsGroups,lsUsual,lsAI,isShop,zoneOrder,mem:()=>MEM,ui:()=>LSTUI};
/* destino de la Nota rápida: agrega a la lista (o la crea si el usuario lo confirmó) */
async function qnToLista(ls,create){
  let lid=ls.lid,made=null;
  if(!ls.exists){if(!create)return{ok:false};made=await LST.create(ls.name);if(!made.ok)return{ok:false};lid=made.id}
  const r=await LST.add(lid,ls.items);
  if(!r.ok){if(made&&made.created)try{await made.undo()}catch(e){logErr("datos","listas: deshacer creación",e)}return r}
  const nm=(LST.get(lid)||{}).name||ls.name,names=short(r.items.map(x=>x.t+(x.due?" ("+pretty(x.due)+")":"")).join(", "),70);
  return{ok:true,msg:(ls.fell?"La lista «"+ls.fell+"» no existe; lo mandé a «"+nm+"». ":"")+(made?"Lista «"+nm+"» creada. ":"")+"Agregado a «"+nm+"»: "+names+(r.dup?" ("+r.dup+" ya estaba"+(r.dup===1?"":"n")+")":""),
    undo:async()=>{await r.undo();if(made&&made.created)await made.undo()}}}
return {LST,LSTUI,LPEND,lsSplit,lstRender,lstRefresh,qnLsRender,qnToLista,lstMem};
};
})();
