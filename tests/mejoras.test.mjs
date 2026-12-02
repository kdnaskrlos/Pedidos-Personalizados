import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { fechasDelMes, entregasPorFecha } from "../calendario.mjs";
import { continuarLista, iniciarLista } from "../notas.mjs";
import { esHeif } from "../heic.mjs";
import { archivoReferencia, codigoParaArchivo } from "../pedido-export.mjs";
import { dividirMensaje, enlaceChatCliente } from "../whatsapp.mjs";

test("divide el mensaje de WhatsApp sin perder saltos de línea ni partir emojis", () => {
  const texto = "Prenda · talla XL\n" + "x".repeat(11999) + "👕" + "fin\n".repeat(5000);
  const partes = dividirMensaje(texto);
  assert.ok(partes.length > 1);
  assert.ok(partes.every(p => p.length <= 12000 && !/[\uD800-\uDBFF]$/.test(p)));
  assert.equal(partes.join(""),texto);
});

test("calendario bisiesto y agrupación de las entregas recibidas", () => {
  const febrero = fechasDelMes(2028,1);
  assert.equal(febrero.length,42);
  assert.equal(febrero[0],null);
  assert.equal(febrero.filter(Boolean).length,29);
  assert.equal(febrero[29].fecha,"2028-02-29");
  const pedido = {fechaEntrega:"2028-02-29"};
  assert.deepEqual([...entregasPorFecha([pedido,{},pedido])],[["2028-02-29",[pedido,pedido]]]);
});

test("HEIC por MIME o extensión y decodificación local de EXIF real", async () => {
  assert.ok(esHeif({name:"imagen.HEIF",type:"application/octet-stream"}));
  assert.ok(esHeif({name:"archivo",type:"image/heic-sequence"}));
  assert.ok(!esHeif({name:"imagen.jpg",type:"image/jpeg"}));
  let resultado;
  globalThis.self = {postMessage: mensaje => { resultado = mensaje; }};
  try {
    await import("../heic-worker.mjs");
    const archivo = await readFile(new URL("./fixtures/referencia-orientacion-6.heic",import.meta.url));
    await self.onmessage({data:new Blob([archivo])});
    const {ancho,alto,orientacion,pixeles} = resultado;
    assert.deepEqual([ancho,alto,orientacion],[96,48,6]);
    assert.equal(pixeles.byteLength,96 * 48 * 4);
    await self.onmessage({data:new Blob(["invalida"])});
    assert.match(resultado.error,/HEIC|HEIF/);
  } finally {
    delete globalThis.self;
  }
});

test("las referencias conservan sus bytes y se generan nombres seguros", () => {
  const bytes = Uint8Array.of(255,216,255,217);
  const foto = archivoReferencia("data:image/jpeg;base64," + Buffer.from(bytes).toString("base64"),0);
  assert.throws(() => archivoReferencia("data:image/svg+xml;base64,PHN2Zz4=",0));
  assert.equal(foto.nombre,"referencia-01.jpg");
  assert.deepEqual(foto.datos,bytes);
  assert.equal(codigoParaArchivo("../S-0011 <script>"),"S-0011-script");
});

test("WhatsApp usa E.164, enlace web directo en escritorio y wa.me en móvil", () => {
  assert.equal(enlaceChatCliente("+12025550142",true),"https://web.whatsapp.com/send?phone=12025550142");
  assert.equal(enlaceChatCliente("12025550142",false),"https://wa.me/12025550142");
  assert.ok(enlaceChatCliente("123456789012345",true));
  for (const invalido of [null,"","04120000000","12","1234567890123456","1 202 555 0142","12025550142?x=1","javascript:1"])
    assert.equal(enlaceChatCliente(invalido,true),"");
});


test("calendario contextual separa los dos tipos y el global los conserva", () => {
  const fechaEntrega = "2028-02-29";
  const personal = {tipo:"personalizado",fechaEntrega};
  const sublimado = {tipo:"sublimacion",fechaEntrega};
  const pedidos = [personal,sublimado,personal,{}];
  assert.deepEqual(entregasPorFecha(pedidos).get(fechaEntrega),[personal,sublimado,personal]);
  assert.deepEqual(entregasPorFecha(pedidos,"personalizado").get(fechaEntrega),[personal,personal]);
  assert.deepEqual(entregasPorFecha(pedidos,"sublimacion").get(fechaEntrega),[sublimado]);
});

test("listas de notas continúan el marcador y respetan texto y saltos", () => {
  assert.deepEqual(continuarLista("• A",3),{inicio:3,fin:3,texto:"\n• "});
  assert.deepEqual(continuarLista("☐ A\n☐ ",6),{inicio:4,fin:6,texto:""});
  assert.deepEqual(continuarLista("☑ A",3),{inicio:3,fin:3,texto:"\n☑ "});
  assert.equal(continuarLista("Nota normal",11),null);
  assert.equal(continuarLista("• ABC",3),null);
  assert.deepEqual(iniciarLista("☐ AB",4,"•"),{inicio:0,fin:2,texto:"• ",cursor:4});
});

test("ordena partidas por grupos de catálogo y conserva los empates y tallas históricas", async () => {
  const {ordenarPartidasPorTalla} = await import("../tallas-resumen.mjs");
  const tallas = ["4XL","M","única","8","XS",6," m ","6XL",null];
  const partidas = tallas.map((talla,id) => ({talla,id}));
  const catalogo = {tallasNino:["6","8"],tallasAdulto:["XS","M"],tallasPlus:["4XL","6XL"]};
  const orden = ordenarPartidasPorTalla(partidas,catalogo);
  assert.deepEqual(orden.map(({partida}) => partida.id),[5,3,4,1,6,0,7,2,8]);
  assert.deepEqual(orden.filter(({separador}) => separador).map(({partida}) => partida.id),[4,0,2]);
  assert.deepEqual(partidas.map(({talla}) => talla),tallas);
  assert.deepEqual(ordenarPartidasPorTalla([],catalogo),[]);
});

test("el PNG paginado omite el divisor si coincide con un corte de página", async () => {
  const {archivosResumenPng} = await import("../pedido-export.mjs");
  let pagina = 0;
  const divisores = [];
  const ctx = {
    measureText: texto => ({width:String(texto).length * 8}),
    fillText() {}, beginPath() {}, roundRect() {}, fill() {}, scale() {}, clip() {},
    rect(x,y,w,h) { this.alto = h; },
    translate(x,y) { pagina++; this.inicio = 24 - y; },
    fillRect(x,y,w,h) {
      const relativo = y - this.inicio;
      if (h === 1 && pagina && relativo >= 0 && relativo < this.alto) divisores.push([pagina,relativo]);
    }
  };
  const canvas = {getContext: () => ctx,toBlob: fn => fn(new Blob())};
  const fila = (talla,separador = false) => ["Franela","",talla,"",1,"","","","","",separador];
  const documentoOriginal = globalThis.document;
  globalThis.document = {createElement: () => canvas};
  try {
    const prendas = [...Array.from({length:125},() => fila("6")),fila("M",true),fila("3XL",true)];
    const paginas = await archivosResumenPng({codigo:"P-42",datos:[],prendas,pago:[],seguimiento:[]});
    assert.deepEqual(paginas.map(({nombre}) => nombre),[
      "resumen-pedido-P-42-parte-1.png","resumen-pedido-P-42-parte-2.png"
    ]);
    assert.deepEqual(divisores,[[2,103]]);
  } finally {
    if (documentoOriginal === undefined) delete globalThis.document;
    else globalThis.document = documentoOriginal;
  }
});


test("Avisar y Recordar respetan la plantilla y solo incluyen el resumen explícito", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const inicio = html.indexOf("function atributosWhatsApp(");
  const fin = html.indexOf("\nfunction abrirAvisoWhatsApp(",inicio);
  assert.ok(inicio >= 0 && fin > inicio);
  const ajustes = {negocio:"Tienda Ejemplo",plantilla:"Hola {cliente}, de {negocio}.\n¡Tu pedido está listo! ✅",plantillaRetiro:"Hola {cliente}, recuerda retirar tu pedido.\n¡Te esperamos!"};
  const p = {cliente:{nombre:"Ana Ejemplo",telefono:"12025550142"},codigo:"P-1",moneda:"COP",fechaEntrega:"2026-11-28",items:[{prenda:"Franela",talla:"16",color:"Azul"}]};
  const generar = runInNewContext(html.slice(inicio,fin) + "\natributosWhatsApp",{
    cfg:() => ajustes,totales:() => ({saldo:12000,total:48000}),
    unidadesDe:() => 1,precioUnitario:() => 4800000,importeLinea:() => 48000,
    money:n => "COP " + n,fmtDate:s => s,esc:s => s
  });
  const texto = atributos => new URL(/^href="([^"]+)"$/.exec(atributos)[1]).searchParams.get("text");
  assert.equal(texto(generar(p)),"Hola Ana, de Tienda Ejemplo.\n¡Tu pedido está listo! ✅");
  assert.equal(texto(generar(p,ajustes.plantillaRetiro)),"Hola Ana, recuerda retirar tu pedido.\n¡Te esperamos!");
  assert.equal(texto(generar(p,"Pedido {codigo}\nSaldo: {saldo}\nTotal: {total}\nEntrega: {fecha}")),"Pedido P-1\nSaldo: COP 12000\nTotal: COP 48000\nEntrega: 2026-11-28");
  const resumen = "1. 1× Franela · Talla 16 · Azul · COP 48000 c/u · COP 48000";
  assert.equal(texto(generar(p,"Detalle:\n{resumen}\nGracias.")),"Detalle:\n"+resumen+"\nGracias.");
  const grande = {...p,items:Array.from({length:100},() => p.items[0])};
  assert.equal(texto(generar(grande)),texto(generar(p)));
  assert.match(generar(grande,"{resumen}"),/data-wa-texto=/);
});

test("la caché de fotos deduplica, acota memoria y descarta resultados de la sesión anterior", async () => {
  const {crearCacheFotos} = await import("../fotos-cache.mjs");
  const llamadas = [], liberar = new Map();
  const fotos = crearCacheFotos(id => {
    llamadas.push(id);
    return new Promise(resolve => liberar.set(id,resolve));
  },{maxBytes:8,maxEntradas:2,concurrencia:1});
  const esperar = () => new Promise(resolve => setImmediate(resolve));
  const primera = fotos.obtener("a");
  assert.equal(primera,fotos.obtener("a"));
  const control = new AbortController();
  const cancelada = assert.rejects(fotos.obtener("fuera",{signal:control.signal}),{name:"AbortError"});
  const normal = fotos.obtener("mini");
  const prioritaria = fotos.obtener("seleccion",{prioridad:0});
  control.abort();
  await esperar();
  assert.deepEqual(llamadas,["a"]);
  liberar.get("a")("aa");
  await primera; await esperar();
  assert.deepEqual(llamadas,["a","seleccion"]);
  liberar.get("seleccion")("ss");
  await prioritaria; await esperar();
  liberar.get("mini")("mm");
  await normal; await cancelada; await esperar();
  assert.equal(await fotos.obtener("seleccion"),"ss");
  const antigua = assert.rejects(fotos.obtener("a"),{name:"AbortError"});
  await esperar();
  assert.equal(llamadas.at(-1),"a");
  fotos.limpiar();
  liberar.get("a")("dato revocado");
  await antigua;
  const nueva = fotos.obtener("a");
  await esperar();
  liberar.get("a")("nuevo");
  assert.equal(await nueva,"nuevo");
});

test("los snapshots incrementales conservan el primer estado válido y alinean tras la confirmación", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const codigo = html.slice(html.indexOf("function startData(keep)"),html.indexOf("/* =================",html.indexOf("function startData(keep)")));
  const listeners = new Map(), alineaciones = [];
  const S = {dataUnsubs:[],gen:0,pedidos:{},online:true,me:{activo:true}};
  let renderizados = 0;
  const ruta = (_,nombre) => nombre;
  const contexto = {
    S,TIPOS:{personalizado:{},sublimacion:{}},BORRAR:{},NAV:{stack:[]},marcarArranque(){},
    perm:() => ({admin:true}),doc:ruta,collection:ruta,
    onSnapshot:(ref,...args) => { listeners.set(ref,typeof args[0] === "function" ? args[0] : args[1]); return () => {}; },
    render:() => renderizados++,alinearContadores:async pedidos => {
      alineaciones.push(pedidos.map(p=>p.codigo).join(","));
      S.pisosAlineados = "confirmado";
    }
  };
  runInNewContext(codigo + "\nstartData();",contexto);
  const documento = (id,codigo) => ({id,data:() => ({codigo})});
  const a = documento("a","P-0001"), b = documento("b","P-0002");
  const notificar = (todos,changes = [],{fromCache = false,hasPendingWrites = false} = {}) =>
    listeners.get("pedidos")({metadata:{fromCache,hasPendingWrites},forEach:f=>todos.forEach(f),docChanges:()=>changes});
  notificar([a],[],{fromCache:true});
  assert.equal(S.pedidos.a,undefined);
  notificar([a,b],[{type:"added",doc:b}]);
  assert.deepEqual(Object.keys(S.pedidos),["a","b"]);
  const previo = S.pedidos, limpio = renderizados;
  notificar([a,b]);
  assert.equal(S.pedidos,previo);
  assert.equal(renderizados,limpio);
  const nota = {id:"b",data:() => ({codigo:"P-0002",nota:"Editada"})};
  notificar([a,nota],[{type:"modified",doc:nota}]);
  assert.equal(S.pedidos.b.nota,"Editada");
  assert.deepEqual(alineaciones,["P-0001,P-0002"]);
  const editado = documento("b","P-0120");
  notificar([a,editado],[{type:"modified",doc:editado}],{hasPendingWrites:true});
  assert.equal(S.pedidos.a,previo.a);
  assert.equal(S.pedidos.b.codigo,"P-0120");
  assert.deepEqual(alineaciones,["P-0001,P-0002"]);
  notificar([a,editado]);
  assert.deepEqual(alineaciones,["P-0001,P-0002","P-0001,P-0120"]);
  notificar([editado],[{type:"removed",doc:a}]);
  assert.deepEqual(Object.keys(S.pedidos),["b"]);
  let invalidadas = [], cerradas = 0;
  contexto.invalidarReferencias = ids => { invalidadas = [...ids]; };
  contexto.NAV.stack.push({dataset:{pedidoReferencias:"revocado"},close:() => cerradas++});
  S.pedidos = {revocado:{imagenes:["foto"]}};
  runInNewContext(codigo + "\nstartData(true);",contexto);
  notificar([a],[],{fromCache:true});
  assert.deepEqual(Object.keys(S.pedidos),["a"]);
  assert.deepEqual(invalidadas,["foto"]);
  assert.equal(cerradas,1);
});

test("lee la copia una sola vez tras Auth y valida su propietario antes de usarla", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const fuente = html.slice(html.indexOf('const ARR = "cs-arranque";'),html.indexOf("function borrarArranque()"));
  const registro = uid => JSON.stringify({uid,me:{activo:true},sistema:{iniciado:true},pedidos:{p:{nota:"x".repeat(17000)}}});
  const tramos = [];
  let texto = registro("ana"), lecturas = 0, parseos = 0, fallo = false;
  const leer = runInNewContext(fuente + "\nleerArranque",{
    localStorage:{ getItem:() => { lecturas++; if (fallo) throw new Error("Almacenamiento inaccesible"); return texto; }},
    JSON:{parse:valor => { parseos++; return JSON.parse(valor); }},
    medirArranque:(fase,operacion)=>{ tramos.push(fase); return operacion(); }
  });
  assert.equal(leer(null),null);
  assert.equal(lecturas,0);
  assert.equal(leer("ana").uid,"ana");
  assert.equal(lecturas,1);
  assert.equal(parseos,1);
  assert.deepEqual(tramos,["Lectura de copia local","Deserialización de copia local"]);
  texto = registro("leo");
  assert.equal(leer("ana"),null);
  assert.equal(leer("leo").uid,"leo");
  texto = null;
  assert.equal(leer("leo"),null);
  assert.equal(parseos,3);
  texto = "copia rota";
  assert.equal(leer("leo"),null);
  fallo = true;
  assert.equal(leer("leo"),null);
});

test("el diagnóstico distingue los tramos del arranque y deja pendientes los snapshots ausentes", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const fuente = html.slice(html.indexOf("function textoDiagnosticoArranque()"),html.indexOf("function abrirDiagnosticoArranque()"));
  const tiemposArranque = {
    "Inicio de restauración Auth":100,"Primera respuesta de Auth":145,
    "Inicio del primer render":160,"Controles preparados":171,
    "Escucha de pedidos iniciada":150,"Primer snapshot local aplicado":174
  };
  const texto = runInNewContext(fuente + "\ntextoDiagnosticoArranque()",{
    VERSION:"prueba",S:{online:false},tiemposArranque,
    duracionesArranque:{"Lectura de copia local":2,"Deserialización de copia local":7}
  });
  for (const [etapa,ms] of [["Antes de Auth",100],["Restauración de sesión",45],["Primer render",11],
    ["Lectura de copia local",2],["Deserialización de copia local",7],["Espera del snapshot local",24]])
    assert.ok(texto.includes(etapa+" · "+ms+" ms"));
  assert.equal(texto.includes("Espera del snapshot del servidor"),false);
});

test("Auth se adelanta solo en móvil sin worker y con una configuración válida", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const cabeza = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(([,codigo])=>codigo).find(codigo=>codigo.includes('pedidos-inicio-auth'));
  assert.ok(cabeza);
  const ejecutar = async ([enLinea,worker,puntero,workerStart=0],apiKey) => {
    const llamadas = [], app = {};
    const modulos = [
      {firebaseConfig:{apiKey}},
      {initializeApp:()=>{ llamadas.push("app"); return app; }},
      {getAuth:instancia=>{ assert.equal(instancia,app); llamadas.push("auth"); }}
    ];
    let importaciones = 0, consultasWorker = 0;
    await runInNewContext(cabeza.replaceAll("import(","cargar("),{
      navigator:{onLine:enLinea,get serviceWorker(){ consultasWorker++; return {controller:worker}; }},
      matchMedia:consulta=>({matches:consulta === "(pointer: coarse)" && puntero}),
      cargar:()=>Promise.resolve(modulos[importaciones++]),
      performance:{mark:nombre=>llamadas.push(nombre),getEntriesByType:()=>[{workerStart}]}
    });
    return {importaciones,llamadas,consultasWorker};
  };
  assert.deepEqual(await ejecutar([true,false,true],"simulada"),{
    importaciones:3,llamadas:["app","pedidos-inicio-auth","auth"],consultasWorker:1
  });
  assert.deepEqual(await ejecutar([true,false,true],"PEGA-TU-CLAVE"),{importaciones:3,llamadas:[],consultasWorker:1});
  assert.deepEqual(await ejecutar([true,true,true],"simulada"),{importaciones:0,llamadas:[],consultasWorker:1});
  for (const caso of [[false,false,true],[true,false,false],[true,true,true,15]])
    assert.deepEqual(await ejecutar(caso,"simulada"),{importaciones:0,llamadas:[],consultasWorker:0});
});

test("las alertas calculan una sola vez cada fecha con los mismos límites", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const fuente = html.slice(html.indexOf("let alertasFuente"),html.indexOf("let renderQ"));
  const hoy = Date.parse("2026-12-02T00:00:00Z");
  const S = {pedidos:[
    {fechaEntrega:"2026-12-01"},{fechaEntrega:"2026-12-05"},{fechaEntrega:"2026-12-05"},
    {fechaEntrega:"2026-12-06"},{estado:"listo",avisado:true,avisadoEn:"2026-11-25",posponerHasta:"2026-12-05"},
    {estado:"listo",avisado:true,avisadoEn:"2026-11-25"}
  ]};
  const parseadas = [], config = {dias:3,diasRetiro:3};
  const alertas = runInNewContext(fuente + "\nalertas",{
    S,cfg:()=>config,pedidosList:()=>S.pedidos,Date:{now:()=>hoy,parse:Date.parse},
    today0:()=>new Date(hoy),parseYmd:fecha=>{ parseadas.push(fecha); return Date.parse(fecha); }
  });
  const vista = alertas();
  assert.deepEqual([vista.pend.length,vista.vencidos.length,vista.proximos.length,vista.sinRetirar,vista.retiro.length],[4,1,2,2,1]);
  assert.deepEqual(parseadas,["2026-12-01","2026-12-05","2026-12-06"]);
  assert.equal(alertas(),vista);
});

test("una miniatura en espera deja capacidad para abrir el original", async () => {
  const {crearCacheFotos} = await import("../fotos-cache.mjs");
  const activas = new Map();
  const fotos = crearCacheFotos(id => new Promise(resolve => activas.set(id,resolve)));
  const esperar = () => new Promise(resolve => setImmediate(resolve));
  const minis = [0,1,2,3].map(i => fotos.obtener("mini" + i));
  await esperar();
  assert.deepEqual([...activas.keys()],["mini0","mini1"]);
  const original = fotos.obtener("original",{prioridad:0});
  const vecina = fotos.obtener("vecina",{prioridad:1});
  await esperar();
  assert.deepEqual([...activas.keys()],["mini0","mini1","original","vecina"]);
  for (const [id,resolve] of activas) resolve(id);
  assert.equal(await original,"original");
  assert.equal(await vecina,"vecina");
  await esperar();
  activas.get("mini2")("mini2");
  activas.get("mini3")("mini3");
  assert.deepEqual(await Promise.all(minis),["mini0","mini1","mini2","mini3"]);
});

test("una sesión larga expulsa referencias antiguas y conserva las usadas recientemente", async () => {
  const {crearCacheFotos} = await import("../fotos-cache.mjs");
  let lecturas = 0;
  const fotos = crearCacheFotos(async id => { lecturas++; return String(id); });
  for (let id = 0; id < 600; id++) await fotos.obtener(id);
  assert.equal(lecturas,600);
  assert.equal(await fotos.obtener(599),"599");
  assert.equal(lecturas,600);
  assert.equal(await fotos.obtener(0),"0");
  assert.equal(lecturas,601);
});

test("la copia de arranque evita escrituras repetidas y descarta guardados de otra cuenta", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const codigo = html.slice(html.indexOf("let arrGuardado, arrPendiente;"),html.indexOf("// Fecha corta para la barra superior"));
  const S = {uid:"a",me:{activo:true},sistema:{iniciado:true},pedidos:{p:{estado:"pendiente"}}};
  const programadas = new Map(), escrituras = [];
  let id = 0;
  const {guardar} = runInNewContext(codigo + "\n({guardar:guardarArranque})",{
    S,ARR:"cs-arranque",arrT:0,window:{},
    localStorage:{setItem:(clave,valor) => escrituras.push([clave,JSON.parse(valor)])},
    setTimeout:fn => { programadas.set(++id,fn); return id; },
    clearTimeout:id => programadas.delete(id)
  });
  const ejecutar = () => { const tareas = [...programadas.values()]; programadas.clear(); tareas.forEach(fn=>fn()); };
  for (let i=0;i<100;i++) guardar();
  assert.equal(programadas.size,1);
  ejecutar();
  for (let i=0;i<100;i++) guardar();
  ejecutar();
  assert.equal(escrituras.length,1);
  S.pedidos = {p:{estado:"listo"}};
  guardar();
  S.uid = "b";
  ejecutar();
  assert.equal(escrituras.length,1);
});

test("una ventana que se abre mientras el historial retrocede conserva su entrada", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const codigo = html.slice(html.indexOf("const NAV = "),html.indexOf("function setView("));
  const operaciones = [];
  let volver, popstate;
  const {navPush,navSilentBack} = runInNewContext(codigo + "\n({navPush,navSilentBack})",{
    history:{
      pushState:() => operaciones.push("apilar"),
      go:n => operaciones.push(n)
    },
    addEventListener:(evento,fn) => { if (evento === "popstate") popstate = fn; },
    setTimeout:fn => { volver = fn; },
    clearTimeout:() => { volver = null; }
  });
  navPush();
  navSilentBack();
  volver();
  navPush();
  assert.deepEqual(operaciones,["apilar",-1]);
  popstate();
  assert.deepEqual(operaciones,["apilar",-1,"apilar"]);
  navSilentBack();
  volver();
  navPush();
  navSilentBack();
  popstate();
  assert.deepEqual(operaciones,["apilar",-1,"apilar",-1]);
});

test("los originales y las miniaturas mantienen presupuestos independientes", async () => {
  const {crearCacheFotos} = await import("../fotos-cache.mjs");
  const lecturas = [];
  const fotos = crearCacheFotos(async id => { lecturas.push(id); return id === "historica_m" ? "" : "1234"; },
    {maxBytes:32,maxEntradas:4,miniaturas:{maxBytes:16,maxEntradas:2}});
  for (const id of ["uno_m","dos_m","uno","dos","tres"]) await fotos.obtener(id);
  assert.equal(fotos.enMemoria("uno"),undefined);
  assert.equal(fotos.enMemoria("uno_m"),"1234");
  await fotos.obtener("historica_m");
  assert.equal(fotos.enMemoria("historica_m"),"");
  assert.equal(fotos.enMemoria("dos_m"),undefined);
  assert.equal(fotos.enMemoria("tres"),"1234");
  await fotos.obtener("uno_m");
  assert.deepEqual(lecturas,["uno_m","dos_m","uno","dos","tres","historica_m"]);
  fotos.limpiar();
  assert.equal(fotos.enMemoria("uno_m"),undefined);
  assert.equal(fotos.enMemoria("tres"),undefined);
});

test("reconstruir una vista durante una lectura de foto reutiliza su resultado", async () => {
  const {crearCacheFotos} = await import("../fotos-cache.mjs");
  let resolver, lecturas = 0;
  const fotos = crearCacheFotos(() => { lecturas++; return new Promise(r => { resolver = r; }); });
  const control = new AbortController();
  const anterior = fotos.obtener("referencia_m",{signal:control.signal});
  await Promise.resolve();
  control.abort();
  resolver("resultado");
  await anterior;
  assert.equal(fotos.enMemoria("referencia_m"),"resultado");
  assert.equal(await fotos.obtener("referencia_m"),"resultado");
  assert.equal(lecturas,1);
});

test("invalidar una referencia descarta su lectura pendiente y conserva las demás", async () => {
  const {crearCacheFotos} = await import("../fotos-cache.mjs");
  const completar = [];
  const fotos = crearCacheFotos(id => id === "estable_m" ? "estable" : new Promise(r => completar.push(r)));
  await fotos.obtener("estable_m");
  const anterior = assert.rejects(fotos.obtener("editada_m"),{name:"AbortError"});
  await Promise.resolve();
  fotos.invalidar("editada_m");
  const nueva = fotos.obtener("editada_m");
  await Promise.resolve();
  completar[0]("anterior");
  await new Promise(resolve => setImmediate(resolve));
  completar[1]("nueva");
  await anterior;
  assert.equal(await nueva,"nueva");
  assert.equal(fotos.enMemoria("editada_m"),"nueva");
  assert.equal(fotos.enMemoria("estable_m"),"estable");
});

test("una lectura ya en cola aprovecha la prioridad del visor sin duplicarse", async () => {
  const {crearCacheFotos} = await import("../fotos-cache.mjs");
  const leyendo = new Map();
  const fotos = crearCacheFotos(id => new Promise(resolve => leyendo.set(id,resolve)));
  const primera = fotos.obtener("a"), segunda = fotos.obtener("b"), pendiente = fotos.obtener("c");
  await Promise.resolve();
  assert.deepEqual([...leyendo.keys()],["a","b"]);
  assert.equal(fotos.obtener("c",{prioridad:0}),pendiente);
  await Promise.resolve();
  assert.deepEqual([...leyendo.keys()],["a","b","c"]);
  for (const [id,resolver] of leyendo) resolver(id);
  assert.deepEqual(await Promise.all([primera,segunda,pendiente]),["a","b","c"]);
});
