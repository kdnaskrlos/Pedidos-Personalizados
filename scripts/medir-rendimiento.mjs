import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
import {chromium,devices} from "playwright-core";

// Banco local. Todas las rutas de SDK apuntan a la simulación del servidor.
const raiz = resolve(process.argv[2] || ".");
const perfil = {activo:true,rol:"admin",usuario:"medicion",nombre:"Cuenta ficticia"};
const uid = "cuenta-ficticia";
const base = {uid,me:perfil,sistema:{iniciado:true},usuarios:{}};
const imagen = (lado,peso) => "data:image/svg+xml;base64," + Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado * .75}"><rect width="100%" height="100%" fill="steelblue"/><!--${"x".repeat(peso)}--></svg>`
).toString("base64");
const miniatura = imagen(240,2500), original = imagen(1600,60000);

let pedidos, lento, red;
const html = (await readFile(resolve(raiz,"index.html"),"utf8"))
  .replaceAll("https://www.gstatic.com/firebasejs/10.12.2/","/sdk/")
  .replaceAll(/https:\/\/fonts.googleapis.com\/css2\?[^"]+/g,"/tipografia.css")
  .replace('location.protocol === "https:"','location.hostname === "127.0.0.1"')
  .replace("boot();\n","window.medicionDetalle = openDetail; boot();\n")
  .replace("function doRender(){","function doRender(){ window.medicion.renderizados++;")
  .replace('S.authReady = true;', 'window.medicion.auth = performance.now(); S.authReady = true;')
  .replace('if (!s.metadata.fromCache) verificada = true;', 'if (!s.metadata.fromCache) { verificada = true; window.medicion.sync ??= performance.now(); }');
const stub = `
const snapshot = (id,data) => ({id,data:()=>data,exists:()=>data !== undefined,metadata:{fromCache:false,hasPendingWrites:false}});
const meta = {fromCache:false,hasPendingWrites:false};
export const initializeApp = () => ({});
export const getAuth = () => ({currentUser:window.ficticio.usuario});
export const onAuthStateChanged = (a,fn) => setTimeout(()=>fn(a.currentUser),window.ficticio.demora);
export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});
export const doc = (db,...partes) => partes.join("/");
export const collection = doc;
export const query = camino => camino;
export const onSnapshot = (ref,opts,fn) => {
  const aplicar = typeof opts === "function" ? opts : fn;
  const docs = ref === "pedidos" ? Object.entries(window.ficticio.pedidos).map(([id,p])=>snapshot(id,p)) : [];
  const entregas = {
    "sistema/estado": snapshot("",{iniciado:true}),
    "usuarios/cuenta-ficticia": snapshot("",window.ficticio.perfil),
    anuncios:{forEach() {},docChanges:()=>[],metadata:meta},
    usuarios:{forEach() {},docChanges:()=>[],metadata:meta},
    pedidos:{forEach:cb=>docs.forEach(cb),docChanges:()=>docs.map(doc=>({type:"added",doc})),metadata:meta}
  };
  window.medicion.escuchas++;
  const timer = setTimeout(()=>aplicar(entregas[ref] || snapshot("",undefined)),window.ficticio.demora);
  return () => clearTimeout(timer);
};
export async function getDocFromServer(ref) {
  window.medicion.lecturas++;
  if (!ref.startsWith("fotos/")) return snapshot("",undefined);
  await new Promise(resolve => setTimeout(resolve,window.ficticio.demoraFoto));
  const data = ref.endsWith("_m") ? window.ficticio.miniatura : window.ficticio.original;
  window.medicion.bytesFotos += data.length;
  return snapshot("",{data});
}
export const getDocFromCache = getDocFromServer;
export const runTransaction = async (db,fn) => fn({
  get: async () => { window.medicion.lecturas++; return snapshot("",{n:10000,alineado:true}); },
  set() {window.medicion.escrituras++;}
});
` + "\n" + ["deleteApp","signInWithEmailAndPassword","createUserWithEmailAndPassword","signOut","updatePassword","reauthenticateWithCredential","EmailAuthProvider","getFirestore","where","getDoc","getDocsFromServer","setDoc","updateDoc","deleteDoc","writeBatch","serverTimestamp"].map(n=>`export const ${n} = () => {};`).join("\n");
const server = createServer(async (req,res) => {
  const ruta = new URL(req.url,"http://127.0.0.1").pathname;
  try {
    let contenido;
    if (ruta === "/" || ruta === "/index.html") contenido = html;
    else if (ruta.startsWith("/sdk/")) contenido = stub;
    else if (ruta === "/tipografia.css") { await new Promise(r=>setTimeout(r,lento ? 1250 : 350)); contenido = ""; }
    else if (/^\/(?:[a-z0-9-]+\/)*[a-zA-Z0-9._-]+$/.test(ruta) && !["/config.js","/push-config.mjs"].includes(ruta))
      contenido = await readFile(resolve(raiz,"."+ruta));
    else if (ruta === "/config.js") contenido = 'export const firebaseConfig = {apiKey:"ficticia"};';
    else if (ruta === "/push-config.mjs") contenido = 'export const claveVapid = ""; export const regionAvisos = "us-central1";';
    else return res.writeHead(404).end();
    const tipos = {".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".html":"text/html",".woff2":"font/woff2",".png":"image/png"};
    res.setHeader("Content-Type",tipos[extname(ruta)] || "text/html");
    res.setHeader("Cache-Control","no-store");
    if (red) { red.solicitudes++; red.bytes += Buffer.byteLength(contenido); }
    res.end(contenido);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const url = "http://127.0.0.1:"+server.address().port;
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium",args:["--no-sandbox","--enable-precise-memory-info"]});
const filas = [];
const repeticiones = Number(process.env.REPETICIONES || 3);
const volumenes = (process.env.VOLUMENES || "100,500,1000,5000").split(",").map(Number);
const perfiles = process.env.PERFIL === "pc" ? [false] : process.env.PERFIL === "movil" ? [true] : [false,true];
try {
  for (const movil of perfiles) for (const n of volumenes) for (let rep=0;rep<repeticiones;rep++) {
    lento = movil;
    pedidos = Object.fromEntries(Array.from({length:n},(_,i)=>[`p${i}`,{
      tipo:"personalizado",_id:`p${i}`,estado:"pendiente",codigo:`P-${String(i+1).padStart(4,"0")}`,tema:`Diseño ${i+1}`,
      cliente:{nombre:`Cliente ficticio ${i+1}`},creadoEn:"2026-12-01T10:00:00Z",fechaEntrega:"2027-01-01",
      moneda:"COP",abono:0,items:[],imagenes:i === 0 ? Array.from({length:6},(_,j)=>`ref-${j+1}`) : i < Math.min(n,400) ? [`muestra-${i}`] : []
    }]));
    const context = await browser.newContext(movil ? devices["Pixel 7"] : {viewport:{width:1440,height:900}});
    await context.route(/^https?:/,r => new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort());
    await context.addInitScript(({pedidos,perfil,uid,base,demora,demoraFoto,miniatura,original}) => {
      window.ficticio={pedidos,perfil,usuario:{uid},demora,demoraFoto,miniatura,original};
      window.medicion={renderizados:0,lecturas:0,escrituras:0,escuchas:0,bytesFotos:0,escriturasLocales:0,msEscriturasLocales:0};
      if (sessionStorage.getItem("reapertura")) localStorage.setItem("cs-arranque",JSON.stringify({...base,pedidos}));
      const guardar = Storage.prototype.setItem;
      Storage.prototype.setItem = function(clave,valor) {
        const t = performance.now(), resultado = guardar.call(this,clave,valor);
        if (clave === "cs-arranque") {
          window.medicion.escriturasLocales++;
          window.medicion.msEscriturasLocales+=performance.now()-t;
        }
        return resultado;
      };
      const marcas = () => {
        if (document.querySelector(".shell") && getComputedStyle(document.querySelector("#app")).visibility === "visible")
          window.medicion.interfaz ??= performance.now();
        requestAnimationFrame(marcas);
      };
      requestAnimationFrame(marcas);
    },{pedidos,perfil,uid,base,demora:lento ? 180 : 20,demoraFoto:lento ? 300 : 40,miniatura,original});
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror",err=>console.error(err.message));
    console.error(`Perfil ${movil ? "móvil" : "PC"}, ${n} pedidos, repetición ${rep+1}`);
    try {
      for (const reapertura of [false,true]) {
        const fila = {movil,n,reapertura};
        if (reapertura) {
          await page.evaluate(() => sessionStorage.setItem("reapertura","sí"));
          await page.waitForFunction(() => !!navigator.serviceWorker.controller);
          red = {solicitudes:0,bytes:0};
          await page.reload({waitUntil:"domcontentloaded"});
        } else {
          red = {solicitudes:0,bytes:0};
          await page.goto(url,{waitUntil:"domcontentloaded"});
        }
        await page.waitForFunction(()=>window.medicion.interfaz&&window.medicion.sync);
        fila.interaccion=await page.evaluate(() => performance.now());
        const medir = () => page.evaluate(()=>({...window.medicion,heap:performance.memory?.usedJSHeapSize}));
        Object.assign(fila,red,await medir());
        if (!reapertura) {
          filas.push(fila);
          continue;
        }
        let etapa = "lista";
        try {
          const cambio = await page.evaluate(() => {
            const t=performance.now(); document.querySelector('[data-view="pedidos"]').click(); return t;
          });
          await page.waitForFunction(() => !!document.querySelector('[data-open="p0"]'));
          fila.lista=await page.evaluate(()=>performance.now())-cambio;
          etapa = "detalle";
          const antesDetalle=await page.evaluate(() => ({t:performance.now(),lecturas:window.medicion.lecturas}));
          fila.lecturasLista=antesDetalle.lecturas;
          await page.evaluate(() => window.medicionDetalle("p0"));
          await page.locator(".pdmd").waitFor();
          fila.detalle=await page.evaluate(()=>performance.now())-antesDetalle.t;
          etapa = "visor";
          const imagen=await page.evaluate(() => {const t=performance.now(); document.querySelector(".ref-btn").click(); return t;});
          await page.locator('.lbx[aria-label="Referencias"]').waitFor();
          fila.visor=await page.evaluate(()=>performance.now())-imagen;
          etapa = "original";
          await page.waitForFunction(()=>document.querySelector('.lbs[aria-hidden="false"] img')?.naturalWidth === 1600);
          fila.fotoLista=await page.evaluate(()=>performance.now())-imagen;
          etapa = "referencia siguiente";
          const navegacion=await page.evaluate(() => {const t=performance.now(); document.querySelector(".lbx").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));return t;});
          await page.waitForFunction(()=>document.querySelector('.lbs[aria-hidden="false"] img')?.naturalWidth);
          fila.siguiente=await page.evaluate(()=>performance.now())-navegacion;
        } catch(e) { console.error({movil,n,etapa,e:e.message}); fila.error = etapa; }
        filas.push(Object.assign(fila,red,await medir()));
      }
    } finally { await context.close(); }
  }
  console.log(JSON.stringify(filas,null,2));
} finally { await browser.close(); await new Promise(r=>server.close(r)); }
