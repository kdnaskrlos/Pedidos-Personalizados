import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
import {gzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {chromium,devices} from "playwright-core";

// Banco aislado. Auth y Firestore nunca apuntan a un proyecto remoto.
const raiz = resolve(process.argv[2] || ".");
const sdk = "https://www.gstatic.com/firebasejs/10.12.2/";
const uid = "cuenta-ficticia";
const perfil = {activo:true,rol:"admin",usuario:"medicion",nombre:"Cuenta ficticia"};
const conjunto = {
  pc:{cpu:1,latencia:12,kbps:30000,auth:25,datos:30},
  medio:{cpu:3,latencia:65,kbps:8000,auth:125,datos:170},
  bajo:{cpu:6,latencia:95,kbps:4000,auth:220,datos:290},
  lenta:{cpu:4,latencia:220,kbps:1800,auth:260,datos:420}
};
const perfiles = process.env.PERFIL ? process.env.PERFIL.split(",") : Object.keys(conjunto);
const volumenes = (process.env.VOLUMENES || "100,500,1000,5000").split(",").map(Number);
const repeticiones = Number(process.env.REPETICIONES || 5);
const generarPedidos = n => Object.fromEntries(Array.from({length:n},(_,i)=>[`p${i}`,{
  tipo:i % 3 ? "personalizado" : "sublimacion",_id:`p${i}`,estado:i % 4 ? "pendiente" : "entregado",codigo:`P-${String(i+1).padStart(4,"0")}`,
  tema:`Diseño ${i+1}`,cliente:{nombre:`Cliente ficticio ${i+1}`},creadoEn:"2026-12-01T10:00:00Z",
  fechaEntrega:`2027-01-${String(i % 28 + 1).padStart(2,"0")}`,
  moneda:"COP",abono:0,nota:"Texto ficticio para medir una copia de tamaño representativo.",imagenes:[],
  items:Array.from({length:3},()=>({prenda:"Franela",color:"Azul",horma:"Unisex",talla:"M",cant:2}))
}]));

const marca = (nombre,expr) => `window.medicion.${nombre} ??= performance.now(); ${expr}`;
const raizBase = process.argv[3] && resolve(process.argv[3]);
const rutaCandidata = process.argv[4] && resolve(process.argv[4]);
const comparando = Boolean(raizBase);
const original = await readFile(resolve(raiz,"index.html"),"utf8");
const oficial = comparando && await readFile(resolve(raizBase,"index.html"),"utf8");
const casos = process.env.CASOS
  ? process.env.CASOS.split(",").map(caso=>{ const [nombre,n] = caso.split(":"); return [nombre,Number(n)]; })
  : perfiles.flatMap(nombre=>volumenes.map(n=>[nombre,n]));
const modos = (process.env.MODOS || "frio,cache,offline").split(",");
const authMs = process.env.AUTH_MS === undefined ? undefined : Number(process.env.AUTH_MS);
if (casos.some(([nombre,n])=>!Object.hasOwn(conjunto,nombre) || !Number.isInteger(n) || n < 1) ||
    !Number.isSafeInteger(repeticiones) || repeticiones < 1 ||
    (authMs !== undefined && (!Number.isFinite(authMs) || authMs < 0)) ||
    modos.some(modo=>!["frio","cache","offline"].includes(modo)))
  throw new Error("CASOS, REPETICIONES, AUTH_MS o MODOS inválidos");

function reemplazar(html,patron,sustituto){
  const nuevo = html.replace(patron,sustituto);
  if (nuevo === html) throw new Error("No se encontró el punto de medición o ablación: " + patron);
  return nuevo;
}
function parte(html,inicio,fin){
  return html.slice(html.indexOf(inicio),html.indexOf(fin));
}

function instrumentar(html){
  return html
    .replaceAll(sdk,"/sdk/")
    .replace('location.protocol === "https:"','location.hostname === "127.0.0.1"')
    .replace("function boot(){","function boot(){ " + marca("modulos",""))
    .replace("    const uid = u?.uid","    " + marca("auth","const uid = u?.uid"))
    .replace("try { S.db = initializeFirestore",marca("inicioFirestore","try { S.db = initializeFirestore"))
    .replace('  onSnapshot(doc(S.db, "sistema/estado")','  ' + marca("finFirestore",'onSnapshot(doc(S.db, "sistema/estado")'))
    .replace("function doRender(){","function doRender(){ window.medicion.renderizados++;")
    .replace("  const pr = perm(), a = alertas(), c = cfg();",`  ${marca("inicioRender","")}
      const pr = perm(), tAlertas = performance.now(), a = alertas(), c = cfg();
      window.medicion.alertasMs += performance.now() - tAlertas;`)
    .replace('  $("#app").innerHTML = html;', '  window.medicion.dom++; $("#app").innerHTML = html;')
    .replace("  bindMain();","  bindMain(); " + marca("finRender",""))
    .replace("      merge(cambiados,estadoCambio);", `      merge(cambiados,estadoCambio);
      window.medicion.primerSnapshot ??= performance.now();
      if (!s.metadata.fromCache) window.medicion.sync ??= performance.now();`);
}

const nombres = comparando ? (process.env.VARIANTES || "base,pr,sin-ocio,sin-auth,sin-alertas").split(",") : ["pr"];
const variantes = await Promise.all(nombres.map(async nombre=>{
  let html = original, root = raiz;
  switch (nombre) {
    case "base":
    case "control": html = oficial; root = raizBase; break;
    case "pr": break;
    case "ajustada":
      root = rutaCandidata;
      html = await readFile(resolve(root,"index.html"),"utf8");
      break;
    case "sin-ocio":
      html = reemplazar(html,"const tomarCopia = prepararCopiaArranque();",`const tomarCopia = uid => {
        if (!uid) return null;
        try {
          const copia = leerArranque(localStorage.getItem(ARR));
          return copia?.uid === uid ? copia : null;
        } catch { return null; }
      };`);
      break;
    case "sin-auth":
      html = reemplazar(html,/<script>\s*if \(navigator\.onLine[^<]+pedidos-inicio-auth[\s\S]*?<\/script>/,"");
      break;
    case "sin-alertas":
      html = reemplazar(html,parte(html,"let alertasFuente","let renderQ"),parte(oficial,"let alertasFuente","let renderQ"));
      break;
    default: throw new Error("Variante desconocida: " + nombre);
  }
  const worker = (await readFile(resolve(root,"sw.js"),"utf8"))
    .replace('u.hostname === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/")','u.origin === location.origin && u.pathname.startsWith("/sdk/")');
  return {nombre,root,html:instrumentar(html),worker,recursos:new Map(),trafico:null};
}));
const modulo = `
const {perfil,uid,n,auth,cacheMs,datos,modo} = window.ficticio;
const generarPedidos = ${generarPedidos.toString()};
const meta = fromCache => ({fromCache,hasPendingWrites:false});
const snap = (id,data,cache = false) => ({id,data:()=>data,exists:()=>data !== undefined,metadata:meta(cache)});
export const initializeApp = () => ({});
export const getAuth = () => {
  const inicio = window.medicion.inicioAuth ??= performance.now();
  return {currentUser:{uid},inicio};
};
export const onAuthStateChanged = (a,fn) => setTimeout(()=>fn(a.currentUser),Math.max(0,auth-(performance.now()-a.inicio)));
export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});
export const doc = (db,...partes) => partes.join("/");
export const collection = doc;
export const query = camino => camino;
export const onSnapshot = (ref,opts,fn) => {
  const aplicar = typeof opts === "function" ? opts : fn;
  window.medicion.escuchas++;
  const entregar = (cache,primero) => {
    const m = meta(cache), docs = ref === "pedidos" && primero
      ? Object.entries(generarPedidos(n)).map(([id,p])=>snap(id,p,cache)) : [];
    const vacio = {forEach:()=>{},docChanges:()=>[],metadata:m};
    if (ref === "pedidos") aplicar({forEach:f=>docs.forEach(f),docChanges:()=>docs.map(doc=>({type:"added",doc})),metadata:m});
    else if (ref === "sistema/estado") aplicar(snap("",{iniciado:true},cache));
    else if (ref === "usuarios/"+uid) aplicar(snap("",perfil,cache));
    else if (ref === "usuarios" || ref === "anuncios") aplicar(vacio);
    else aplicar(snap("",undefined,cache));
  };
  const reapertura = modo !== "frio";
  const timers = [];
  if (reapertura) timers.push(setTimeout(()=>entregar(true,true),cacheMs));
  if (modo === "frio" || modo === "cache" && opts?.includeMetadataChanges)
    timers.push(setTimeout(()=>entregar(false,!reapertura),datos));
  return () => timers.forEach(clearTimeout);
};
export async function getDocFromServer() { window.medicion.lecturas++; return snap("",undefined); }
export const getDocFromCache = getDocFromServer;
export const runTransaction = async (db,fn) => fn({
  get: async () => { window.medicion.lecturas++; return snap("",{n:10000,alineado:true}); },
  set() {window.medicion.escrituras++;}
});
` + "\n" + ["deleteApp","signInWithEmailAndPassword","createUserWithEmailAndPassword","signOut","updatePassword","reauthenticateWithCredential","EmailAuthProvider","getFirestore","where","getDoc","getDocsFromServer","setDoc","updateDoc","deleteDoc","writeBatch","serverTimestamp"].map(n=>`export const ${n} = () => {};`).join("\n");

let plan;
const pendientes = new Set();
const quantum = 10;
const reloj = setInterval(() => {
  const abiertas = [...pendientes].filter(envio => envio.listo <= Date.now());
  const cuota = Math.max(1,Math.floor(plan?.kbps * quantum / 8 / abiertas.length));
  for (const envio of abiertas) {
    const fin = Math.min(envio.posicion + cuota,envio.bytes.length);
    envio.res.write(envio.bytes.subarray(envio.posicion,fin));
    envio.trafico.bytes += fin - envio.posicion;
    envio.posicion = fin;
    if (fin === envio.bytes.length) { pendientes.delete(envio); envio.res.end(); }
  }
},quantum);

const mime = {".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".woff2":"font/woff2",".png":"image/png",".webmanifest":"application/manifest+json"};
const pesosSDK = {"firebase-app.js":22562,"firebase-auth.js":39772,"firebase-firestore.js":111552};
function sdkFicticio(nombre){
  // Aproxima las transferencias gzip de los tres módulos fijados. Los
  // comentarios no ejecutan el SDK ni conectan con servicios externos.
  const peso = pesosSDK[nombre] || 0;
  const bloques = Array.from({length:Math.ceil(peso/32)},(_,i)=>createHash("sha256").update(nombre+":"+i).digest());
  return modulo + "\n/*" + Buffer.concat(bloques).subarray(0,peso).toString("base64") + "*/";
}
async function material(ruta,variante) {
  if (ruta === "/" || ruta === "/index.html") return variante.html;
  if (ruta === "/sw.js") return variante.worker;
  if (ruta.startsWith("/sdk/")) return sdkFicticio(ruta.slice(5));
  if (ruta === "/config.js") return 'export const firebaseConfig = {apiKey:"ficticia"};';
  if (ruta === "/push-config.mjs") return 'export const claveVapid = ""; export const regionAvisos = "us-central1";';
  if (/^\/(?:[a-z0-9-]+\/)*[a-zA-Z0-9_-]+\.(?:png|mjs|js|woff2|webmanifest)$/.test(ruta))
    return readFile(resolve(variante.root,"."+ruta));
  throw new Error("Ruta fuera del banco");
}
async function servir(variante){
  const {recursos} = variante;
  const server = createServer(async (req,res) => {
    const ruta = new URL(req.url,"http://127.0.0.1").pathname;
    try {
      let recurso = recursos.get(ruta);
      if (!recurso) {
        const gzip = !/\.(?:png|woff2)$/.test(ruta), data = Buffer.from(await material(ruta,variante));
        recurso = {gzip,bytes:gzip ? gzipSync(data) : data};
        recursos.set(ruta,recurso);
      }
      res.setHeader("Content-Type",mime[extname(ruta)] || "text/html");
      res.setHeader("Cache-Control","no-store");
      if (recurso.gzip) res.setHeader("Content-Encoding","gzip");
      const trafico = variante.trafico || redNueva();
      trafico.solicitudes++;
      if (ruta.includes("libheif")) trafico.heic++;
      const envio = {res,bytes:recurso.bytes,trafico,posicion:0,listo:Date.now()+plan.latencia};
      pendientes.add(envio);
      res.on("close",()=>pendientes.delete(envio));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  return {server,url:"http://127.0.0.1:"+server.address().port};
}
let browser;
const filas = [];
const redNueva = () => ({solicitudes:0,bytes:0,heic:0});

async function prepararContexto(nombre,n,variante){
  const {url} = variante;
  const context = await browser.newContext(nombre === "pc" ? {viewport:{width:1440,height:900}} : devices["Pixel 7"]);
  await context.route(/^https?:/,r => new URL(r.request().url()).origin === url ? r.continue() : r.abort());
  await context.addInitScript(({n,perfil,uid,auth,cacheMs,datos}) => {
    window.ficticio={n,perfil,uid,auth,cacheMs,datos,modo:sessionStorage.getItem("modo-medicion") || "frio"};
    const m = window.medicion={renderizados:0,dom:0,lecturas:0,escrituras:0,escuchas:0,tareas:[],lecturaLocal:0,parseoLocal:0,alertasMs:0,operacionesCopia:[],ocio:[]};
    if (PerformanceObserver.supportedEntryTypes.includes("longtask"))
      new PerformanceObserver(l => m.tareas.push(...l.getEntries().map(e => [e.startTime,e.duration]))).observe({type:"longtask",buffered:true});
    const leer=Storage.prototype.getItem, parse=JSON.parse;
    let enOcio = false;
    if (window.requestIdleCallback) {
      const solicitar = window.requestIdleCallback.bind(window);
      window.requestIdleCallback = (fn,opts) => solicitar(plazo=>{
        const inicio = performance.now(), presupuesto = plazo.timeRemaining();
        enOcio = true;
        try { fn(plazo); }
        finally { enOcio = false; m.ocio.push({inicio,fin:performance.now(),presupuesto}); }
      },opts);
    }
    let copia;
    Storage.prototype.getItem=function(clave){
      const t=performance.now(), valor=leer.call(this,clave);
      if (clave === "cs-arranque") {
        const fin = performance.now();
        copia = valor;
        m.lecturaLocal += fin-t;
        m.operacionesCopia.push({tipo:"lectura",inicio:t,fin,enOcio});
      }
      return valor;
    };
    JSON.parse=function(valor,...args){
      if (!copia || valor!==copia) return parse(valor,...args);
      const t=performance.now();
      try { return parse(valor,...args); }
      finally {
        const fin = performance.now();
        m.parseoLocal += fin-t;
        m.operacionesCopia.push({tipo:"parseo",inicio:t,fin,enOcio});
        copia = null;
      }
    };
    const observar = () => {
      if (!document.querySelector(".shell")) return requestAnimationFrame(observar);
      m.interfaz=performance.now();
      // La búsqueda de un control y su activación usan la ruta real de eventos.
      const boton=document.querySelector('[data-act="agenda"]');
      boton.click();
      if (document.querySelector(".agpop")) {
        m.interaccion=performance.now();
        document.querySelector(".dp-ov")?.close?.();
      }
    };
    requestAnimationFrame(observar);
  },{n,perfil,uid,auth:authMs ?? plan.auth,cacheMs:plan.auth,datos:plan.datos});
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate",{rate:plan.cpu});
  await cdp.send("Performance.enable");
  return {context,page,cdp,variante};
}
async function medir({page,context,cdp,variante},nombre,n,rep,modo,copia){
  const {url} = variante;
  if (comparando) await page.bringToFront();
  if (modo !== "frio") {
    await context.setOffline(modo === "offline");
    await page.evaluate(({modo,copia})=>{
      sessionStorage.setItem("modo-medicion",modo);
      localStorage.setItem("cs-arranque",copia);
    },{modo,copia});
  }
  const trafico = variante.trafico = redNueva();
  if (modo === "frio") await page.goto(url,{waitUntil:"commit"});
  else await page.reload({waitUntil:"commit"});
  await page.waitForFunction(() => !!window.medicion?.interaccion);
  await page.waitForFunction(offline => !!(offline ? window.medicion?.primerSnapshot : window.medicion?.sync),
    modo === "offline");
  // Entrega los registros del PerformanceObserver iniciados antes del hito.
  await page.waitForTimeout(80);
  const snapshot = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    return {...window.medicion,fin:performance.now(),heap:performance.memory?.usedJSHeapSize,
      navegacion:{workerStart:nav.workerStart,responseStart:nav.responseStart,responseEnd:nav.responseEnd,domInteractive:nav.domInteractive}};
  });
  const {metrics} = await cdp.send("Performance.getMetrics");
  const metricas = Object.fromEntries(metrics.filter(m=>["TaskDuration","ScriptDuration","LayoutDuration"].includes(m.name)).map(m=>[m.name,m.value*1000]));
  const fila = {variante:variante.nombre,perfil:nombre,n,rep,modo,authMs:authMs ?? plan.auth,cacheMs:plan.auth,
    bytesCopia:modo==="frio"?0:Buffer.byteLength(copia),...trafico,...snapshot,...metricas};
  filas.push(fila);
  return fila;
}
try {
  for (const variante of variantes) Object.assign(variante,await servir(variante));
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium",args:["--no-sandbox","--enable-precise-memory-info"]});
  if (comparando) {
    for (const [nombre,n] of casos) {
      plan = conjunto[nombre];
      const copia = JSON.stringify({uid,me:perfil,sistema:{iniciado:true},usuarios:{},pedidos:generarPedidos(n)});
      const preparados = new Map();
      try {
        for (const modo of modos) {
          const activas = variantes.filter(v=>v.nombre !== "sin-ocio" || modo !== "frio")
            .filter(v=>v.nombre !== "sin-auth" || modo === "frio" || nombre === "pc");
          if (modo !== "frio") for (const variante of activas) {
            if (preparados.has(variante)) continue;
            const entorno = await prepararContexto(nombre,n,variante);
            preparados.set(variante,entorno);
            await medir(entorno,nombre,n,0,"frio",copia);
            await entorno.page.waitForFunction(()=>!!navigator.serviceWorker.controller);
            // Llena también la caché del SDK antes de cronometrar una reapertura.
            await medir(entorno,nombre,n,0,"cache",copia);
            filas.splice(-2);
          }
          for (let rep=1;rep<=repeticiones;rep++) {
            const orden = rep % 2 ? activas : [...activas].reverse();
            console.error(`${nombre} · ${n} pedidos · ${modo} ${rep}/${repeticiones}`);
            for (const variante of orden) {
              const entorno = modo === "frio" ? await prepararContexto(nombre,n,variante) : preparados.get(variante);
              try { await medir(entorno,nombre,n,rep,modo,copia); }
              finally { if (modo === "frio") await entorno.context.close(); }
            }
          }
        }
      } finally {
        for (const entorno of preparados.values()) await entorno.context.close();
      }
    }
  } else for (const [nombre,n] of casos) {
    const [variante] = variantes;
    plan = conjunto[nombre];
    const copia = JSON.stringify({uid,me:perfil,sistema:{iniciado:true},usuarios:{},pedidos:generarPedidos(n)});
    for (let rep=1;rep<=repeticiones;rep++) {
      console.error(`${nombre} · ${n} pedidos · frío ${rep}/${repeticiones}`);
      const entorno = await prepararContexto(nombre,n,variante);
      try {
        const frio = await medir(entorno,nombre,n,rep,"frio",copia);
        if (rep !== repeticiones) continue;
        // La última instalación prepara una caché real para las reaperturas.
        await entorno.page.waitForFunction(() => !!navigator.serviceWorker.controller);
        frio.instalacion = {...variante.trafico,lista:await entorno.page.evaluate(()=>performance.now())};
        for (let i=1;i<=repeticiones;i++) {
          await medir(entorno,nombre,n,i,"cache",copia);
          await medir(entorno,nombre,n,i,"offline",copia);
        }
      } catch (e) {
        console.error(String(e.message).split("\n")[0]);
        filas.push({perfil:nombre,n,rep,error:String(e.message).split("\n")[0]});
      } finally { await entorno.context.close(); }
    }
  }
  console.log(JSON.stringify(filas,null,2));
  if (filas.some(f=>f.error)) process.exitCode = 1;
} finally {
  await browser?.close();
  clearInterval(reloj);
  await Promise.all(variantes.map(({server})=>server && new Promise(r=>server.close(r))));
}
