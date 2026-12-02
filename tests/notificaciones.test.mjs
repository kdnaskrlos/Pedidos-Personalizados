import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {runInNewContext} from "node:vm";
import {test} from "node:test";
import {clasesDeCambio,identidadDelEvento,notificarCambio,procesarEntregas} from "../functions/notificaciones.mjs";

const pedido = {
  tipo:"personalizado",publico:true,lectores:["ana"],asignados:[],denegados:[],codigo:"P-0125",
  cliente:{telefono:"000123456789",nombre:"Cliente simulado"},nota:"Primera nota",estado:"pendiente",
  creadoPor:"ana",creadorUid:"actor-uid"
};
const evento = {
  id:"evento-1",pedidoId:"pedido-125",authType:"unknown",authId:"actor-uid",antes:pedido,
  despues:{...pedido,nota:"Nota nueva",editadoPor:"persona ajena",autorAviso:{uid:"actor-uid",en:{seconds:100,nanoseconds:0}}}
};
const perfil = (usuario,extra = {}) => ({activo:true,nombre:usuario,usuario,rol:"empleado",verPersonalizado:true,...extra});

function entorno() {
  const equipo = [
    {uid:"actor-uid",perfil:perfil("ana",{nombre:"Ana"})},
    {uid:"admin-uid",perfil:perfil("admin",{rol:"admin"})},
    {uid:"equipo-uid",perfil:perfil("luis")},
    {uid:"desactivada",perfil:perfil("paula",{activo:false})},
    {uid:"otro-tipo",perfil:perfil("roque",{verPersonalizado:false})}
  ];
  const mensajes = [], procesados = new Set();
  const prefs = new Map([["equipo-uid",{ediciones:true}]]);
  const dispositivos = new Map([
    ["admin-uid",[{id:"pc"},{id:"celular"}]],["actor-uid",[{id:"mio"}]],
    ["equipo-uid",[{id:"equipo"}]],["desactivada",[{id:"viejo"}]],["otro-tipo",[{id:"otro"}]]
  ]);
  let actual = pedido;
  const deps = {
    perfil:async uid => equipo.find(p => p.uid === uid)?.perfil,
    pedido:async () => actual,
    equipoActivo:async () => equipo,
    reservar:async id => { if (procesados.has(id)) return false; procesados.add(id); return true; },
    preferencias:async uid => prefs.get(uid),
    dispositivos:async uid => dispositivos.get(uid) || [],
    enviar:async (uid,lote,datos) => mensajes.push(...lote.map(d => datos(d)))
  };
  return {deps,mensajes,dispositivos,prefs,pedido:nuevo => { actual = nuevo; }};
}

test("clasifica altas, estado y cambios relevantes. Omite demo, restauración y metadatos",() => {
  assert.deepEqual(clasesDeCambio(null,pedido),["nuevos"]);
  assert.deepEqual(clasesDeCambio(null,{...pedido,restaurado:true}),[]);
  assert.deepEqual(clasesDeCambio(pedido,{...pedido,demo:true}),[]);
  assert.deepEqual(clasesDeCambio(pedido,{...pedido,restaurado:true,nota:"respaldo"}),[]);
  assert.deepEqual(clasesDeCambio(pedido,{...pedido,revisar:false,editadoEn:"2027-01-01"}),[]);
  assert.deepEqual(clasesDeCambio(pedido,{...pedido,nota:"Edición",estado:"listo"}),["estado","ediciones"]);
  assert.deepEqual(clasesDeCambio(pedido,null),[]);
});
test("reconoce el UID atestiguado y descarta identidad ausente, discordante o del servicio",() => {
  assert.equal(identidadDelEvento(evento),"actor-uid");
  assert.equal(identidadDelEvento({...evento,authId:undefined}),"actor-uid");
  assert.equal(identidadDelEvento({...evento,authId:"admin-uid"}),null);
  assert.equal(identidadDelEvento({...evento,antes:{...pedido,autorAviso:{...evento.despues.autorAviso}}}),null);
  assert.equal(identidadDelEvento({...evento,despues:pedido}),null);
  for (const authType of ["system","service_account","unauthenticated"])
    assert.equal(identidadDelEvento({...evento,authType}),null);
});
test("notifica los dos dispositivos autorizados del admin con el actor real, deduplica y excluye al autor",async () => {
  const e = entorno();
  e.pedido({...pedido,publico:false,lectores:["ana"],denegados:["luis"]});
  await Promise.all([notificarCambio(evento,e.deps),notificarCambio(evento,e.deps)]);
  assert.deepEqual(e.mensajes.map(x => [x.uid,x.dispositivo]).sort(),[["admin-uid","celular"],["admin-uid","pc"]]);
  for (const x of e.mensajes) {
    assert.match(x.cuerpo,/^Ana modificó un pedido/);
    assert.equal(x.pedidoId,"pedido-125");
    assert.doesNotMatch(JSON.stringify(x),/Cliente simulado|000123456789|Nota nueva|persona ajena/);
  }
});
test("una edición de cien partidas solicita un solo aviso por dispositivo y no incluye el pedido en el mensaje",async () => {
  const e = entorno();
  const items = Array.from({length:100},(_,i) => ({cant:1,precioMenor:100,nombre:`Cliente de partida ${i}`}));
  const antes = {...pedido,items,totalMenor:10000};
  const despues = {...evento.despues,revisionPago:"revision-100",totalMenor:10100,
    items:[...items.slice(0,-1),{...items.at(-1),cant:2}]};
  e.pedido(despues);
  e.prefs.set("equipo-uid",{ediciones:false});
  await notificarCambio({...evento,antes,despues},e.deps);
  await notificarCambio({...evento,antes,despues},e.deps);
  assert.deepEqual(e.mensajes.map(m => m.dispositivo).sort(),["celular","pc"]);
  for (const m of e.mensajes) {
    assert.equal(m.pedidoId,evento.pedidoId);
    assert.doesNotMatch(JSON.stringify(m),/Cliente de partida|revision-100|10100/);
  }
});
test("avisa a un lector de un pedido privado asignado a otra persona",async () => {
  const e = entorno();
  e.pedido({...pedido,publico:false,lectores:["ana","luis"],asignados:["ana"]});
  await notificarCambio(evento,e.deps);
  assert.deepEqual(e.mensajes.filter(x => x.uid === "equipo-uid").map(x => x.dispositivo),["equipo"]);
});
test("respeta la preferencia y la baja de un dispositivo",async () => {
  const e = entorno();
  e.dispositivos.set("admin-uid",[{id:"celular"}]);
  e.prefs.set("equipo-uid",{ediciones:false});
  await notificarCambio(evento,e.deps);
  assert.deepEqual(e.mensajes.map(x => x.dispositivo),["celular"]);
  e.prefs.set("admin-uid",{ediciones:false,estado:false,nuevos:false});
  await notificarCambio({...evento,id:"evento-2"},e.deps);
  assert.equal(e.mensajes.length,1);
});
test("una asignación no habilita el aviso si se revoca la lectura antes de enviar",async () => {
  const e = entorno();
  const compartido = {...pedido,publico:false,lectores:["ana","luis"],asignados:["luis"]};
  e.pedido(compartido);
  const leerDispositivos = e.deps.dispositivos;
  e.deps.dispositivos = uid => {
    if (uid === "equipo-uid") e.pedido({...compartido,lectores:["ana"]});
    return leerDispositivos(uid);
  };
  await notificarCambio(evento,e.deps);
  assert.deepEqual(e.mensajes.map(x => x.uid),["admin-uid","admin-uid"]);
});
test("envía altas y cambios de estado solo a quienes activaron cada categoría",async () => {
  const e = entorno();
  e.prefs.set("equipo-uid",{ediciones:false,nuevos:true,estado:false});
  e.prefs.set("admin-uid",{ediciones:false,nuevos:false,estado:true});
  await notificarCambio({...evento,antes:null,despues:pedido},e.deps);
  await notificarCambio({...evento,id:"evento-2",despues:{...evento.despues,estado:"listo"}},e.deps);
  assert.deepEqual(e.mensajes.map(m => [m.dispositivo,m.titulo]).sort(),[
    ["celular","Pedido P-0125 cambió de estado"],["equipo","Pedido P-0125 registrado"],["pc","Pedido P-0125 cambió de estado"]
  ]);
});
test("procesa bajas FCM definitivas y conserva los tokens con fallo temporal",async () => {
  const retirados = [];
  const fallos = await procesarEntregas([{id:"bien"},{id:"viejo"},{id:"red"}],[
    {success:true},{success:false,error:{code:"messaging/registration-token-not-registered"}},
    {success:false,error:{code:"messaging/server-unavailable"}}
  ],async d => { retirados.push(d.id); });
  assert.deepEqual(retirados,["viejo"]);
  assert.equal(fallos.length,2);
});

test("el mismo service worker muestra un aviso FCM y abre una URL segura, aunque el cliente esté cerrado", async () => {
  let intencion;
  const handlers = {}, mostrados = [], aperturas = [], mensajes = [], borradas = [];
  const url = new URL("https://example.test/Pedidos/sw.js");
  const vinculos = new Map();
  const binding = new URL("./.pedidos-push/dispositivo",url).href;
  const cache = {match:async url => vinculos.get(String(url))};
  const self = {
    location:url,
    addEventListener:(tipo,fn) => { handlers[tipo] = fn; },
    registration:{
      getNotifications:async ({tag}) => mostrados.filter(m => m.opciones.tag === tag),
      showNotification:async (titulo,opciones) => { mostrados.push({titulo,opciones}); }
    },
    clients:{claim:async () => {},matchAll:async () => [],openWindow:async href => { aperturas.push(href); }}
  };
  const lanzar = async (tipo,datos) => {
    let espera;
    handlers[tipo]({...datos,waitUntil:p => { espera = p; }});
    await espera;
  };
  runInNewContext(await readFile(new URL("../sw.js",import.meta.url),"utf8"),{self,location:url,URL,setTimeout,clearTimeout,importScripts() {},
    almacenAvisos:{leer:async () => intencion},caches:{open:async () => cache,keys:async () => ["pedidos-v192","pedidos-v193","pedidos-v194","pedidos-v195","pedidos-v196","pedidos-v197","pedidos-push-v1","libs-v1"],
    delete:async clave => { borradas.push(clave); }}});
  const datos = {app:"pedidos",uid:"uid123",dispositivo:"id-1",evento:"e1",pedidoId:"p-1",titulo:"Actualizado",cuerpo:"Ana modificó un pedido."};
  await lanzar("push",{data:{json:() => ({data:datos})}});
  assert.equal(mostrados.length,0);
  vinculos.set(binding,{json:async () => ({uid:"uid123",id:"id-1"})});
  await lanzar("activate",{});
  assert.deepEqual(borradas,["pedidos-v192","pedidos-v193","pedidos-v194","pedidos-v195","pedidos-v196"]);
  await lanzar("push",{data:{json:() => ({data:datos})}});
  assert.equal(mostrados.length,0);
  intencion = {uid:datos.uid,id:datos.dispositivo,habilitado:true,entrega:true};
  await Promise.all([lanzar("push",{data:{json:() => ({data:datos})}}),lanzar("push",{data:{json:() => ({data:datos})}})]);
  assert.equal(mostrados.length,1);
  await lanzar("notificationclick",{notification:{data:mostrados[0].opciones.data,close() {}}});
  assert.deepEqual(aperturas,["https://example.test/Pedidos/?aviso=p-1&destino=uid123"]);
  self.clients.matchAll = async () => [{url:"https://example.test/Pedidos/",focus:async () => {},postMessage:m => mensajes.push(m)}];
  await lanzar("notificationclick",{notification:{data:mostrados[0].opciones.data,close() {}}});
  assert.equal(mensajes[0].id,"p-1");
  assert.equal(aperturas.length,1);
  await lanzar("pushsubscriptionchange",{});
  assert.equal(mensajes.at(-1).tipo,"pedidos-renovar-avisos");
  vinculos.clear();
  intencion = undefined;
  await lanzar("push",{data:{json:() => ({data:{...datos,evento:"e2"}})}});
  assert.equal(mostrados.length,1);
  intencion = {uid:datos.uid,id:datos.dispositivo,habilitado:true,entrega:true};
  await lanzar("push",{data:{json:() => ({data:{...datos,evento:"e3"}})}});
  assert.equal(mostrados.length,2);
  intencion.habilitado = false;
  vinculos.set(binding,{json:async () => ({uid:datos.uid,id:datos.dispositivo})});
  await lanzar("push",{data:{json:() => ({data:{...datos,evento:"e4"}})}});
  assert.equal(mostrados.length,2);
  intencion.habilitado = true;
  const baja = new URL("./.pedidos-push/baja",url).href;
  vinculos.set(baja,{json:async () => ({uid:datos.uid})});
  await lanzar("push",{data:{json:() => ({data:{...datos,evento:"e5"}})}});
  assert.equal(mostrados.length,2);
});

test("el shell del worker usa su propia versión de HTML y módulos sin revalidarlos por separado", async () => {
  const handlers = {}, red = [], consultas = [];
  const location = new URL("https://example.test/Pedidos/sw.js");
  runInNewContext(await readFile(new URL("../sw.js",import.meta.url),"utf8"),{
    self:{location,addEventListener:(tipo,fn) => { handlers[tipo] = fn; }},location,URL,importScripts() {},
    caches:{open:async clave => {
      assert.equal(clave,"pedidos-v197");
      return {match:async (ruta,{ignoreSearch}) => {
        consultas.push(typeof ruta === "string" ? ruta : new URL(ruta.url).pathname);
        assert.equal(ignoreSearch,true);
        return "precargado";
      }};
    }},
    fetch:async ruta => red.push(ruta.url)
  });
  const pedir = (ruta,mode) => {
    let respuesta;
    handlers.fetch({request:{url:new URL(ruta,location).href,method:"GET",mode},respondWith:p => { respuesta = p; }});
    return respuesta;
  };
  assert.equal(await pedir("./?aviso=un-pedido","navigate"),"precargado");
  assert.equal(await pedir("./","cors"),"precargado");
  assert.equal(await pedir("./index.html","navigate"),"precargado");
  assert.equal(await pedir("./fotos-cache.mjs","cors"),"precargado");
  assert.equal(await pedir("./demo/index.html","navigate"),undefined);
  assert.deepEqual(consultas,["./index.html","./index.html","./index.html","/Pedidos/fotos-cache.mjs"]);
  assert.deepEqual(red,[]);
});

const historialReal = (await readFile(new URL("../notificaciones-historial.mjs",import.meta.url),"utf8"))
  .replace(/^export /gm,"");

const controlador = (await readFile(new URL("../notificaciones.mjs",import.meta.url),"utf8"))
  .replace(/^import "\.\/notificaciones-almacen.js";\n/m,"")
  .replace(/^import \{codigoSeguro,crearHistorialAvisos\}.*\n/m,"")
  .replace(/^import .*$/m,'const claveVapid = "simulada", regionAvisos = "simulada";')
  .replace("import.meta.url",'"https://example.test/Pedidos/notificaciones.mjs"')
  .replace("export function crearNotificaciones","function crearNotificaciones");

function dispositivoSimulado(id, servidor) {
  let estado, arrendamiento, entradas = [], canalesActivos = false;
  const canales = [];
  const idLocal = Buffer.from(id).toString("hex").padEnd(36,"0");
  const claveRemota = (uid,dispositivo) => uid + "/" + (dispositivo === idLocal ? id : dispositivo);
  const local = new Map([["cs-dispositivo-avisos",idLocal]]);
  const vigilancias = new Map();
  let reloj = 0, usuario = "ana", token = id + "-token", intentos = 0, bajas = 0, escrituras = 0;
  const guardado = new Map();
  const cache = {
    match:async url => guardado.get(String(url))?.clone(),
    put:async (url,res) => { guardado.set(String(url),res); },
    delete:async url => guardado.delete(String(url))
  };
  const Notification = {permission:"granted",requestPermission:async () => Notification.permission};
  let falloToken, falloBaja, suspender;
  const navigator = {onLine:true,serviceWorker:{getRegistration:async () => ({
    active:{scriptURL:"https://example.test/Pedidos/sw.js"},getNotifications:async () => [],
    pushManager:{getSubscription:async () => falloBaja ? {unsubscribe:async () => {
      falloBaja = falloToken = null; token += "-nuevo"; return true;
    }} : null}
  })}};
  const prefijo = "token-de-prueba-sin-credenciales-";
  const almacenAvisos = {
    leer:async () => structuredClone(estado),
    cambiar:async fn => structuredClone(estado = fn(estado)),
    arrendar:async fn => structuredClone(arrendamiento = fn(arrendamiento)),
    agregarHistorial:async eventos => { entradas = [...entradas,...structuredClone(eventos)].slice(-100); },
    leerHistorial:async () => structuredClone(entradas)
  };
  const crear = runInNewContext(historialReal + "\n" + controlador + "\ncrearNotificaciones",{
    BroadcastChannel:class {
      constructor() { if (!canalesActivos) throw new Error("Canal desactivado en la prueba"); canales.push(this); }
      postMessage() { for (const otro of canales) if (otro !== this) void otro.onmessage?.(); }
    },
    URL,Response,crypto,almacenAvisos,
    setTimeout:(fn,ms) => {
      if (ms !== 20000) return setTimeout(fn,ms);
      const marca = Symbol();
      vigilancias.set(marca,{fn,vence:reloj + ms});
      return marca;
    },
    clearTimeout:marca => typeof marca === "symbol" ? vigilancias.delete(marca) : clearTimeout(marca),
    isSecureContext:true,window:{Notification,PushManager:{},caches:{}},
    Notification,navigator,caches:{open:async () => cache},localStorage:{getItem:k => local.get(k),setItem:(k,v) => local.set(k,v)},
    Date:{now:() => reloj}
  });
  const sesion = () => usuario ? {uid:usuario} : null;
  return {
    usarCanal:() => { canalesActivos = true; },
    emitirCanal:() => Promise.all(canales.map(canal => canal.onmessage?.())),
    id:idLocal,Notification,navigator,almacenAvisos,perderCache:() => guardado.clear(),
    legado:() => cache.put("https://example.test/Pedidos/.pedidos-push/dispositivo",new Response(JSON.stringify({uid:"ana",id:idLocal}))),
    avanzar: ms => {
      reloj += ms;
      for (const [marca,{fn,vence}] of vigilancias) {
        if (vence <= reloj) { vigilancias.delete(marca); fn(); }
      }
    },
    fallar:(obtener,borrar) => { falloToken = obtener; falloBaja = borrar; },
    esperarToken: promesa => { suspender = promesa; },
    cambiarToken: nuevo => { token = nuevo; }, cambiarUsuario: uid => { usuario = uid; },
    contadores: () => ({intentos,bajas,escrituras}),
    abrir:() => crear({
      sesion,version:"v3.70.12",app:() => ({}),actualizar:() => {},
      cargarMessaging: async () => ({
        isSupported:async () => true, getMessaging:() => ({}), getToken:async () => {
          await suspender;
          if (falloToken) throw falloToken;
          return prefijo + token;
        },
        deleteToken:async () => {
          bajas++;
          if (falloBaja) throw falloBaja;
          token += "-nuevo";
          return true;
        }
      }),
      datos:{
        leerPreferencias:async () => null,
        guardarDispositivo:async (uid,id,actual,vigencia,comprobarRegistro) => {
          intentos++;
          if (!navigator.onLine || servidor.falla) throw (servidor.falla?.code ? servidor.falla : new Error("Sin conexión"));
          await servidor.espera;
          await vigencia();
          const clave = claveRemota(uid,id);
          if (!servidor.has(clave) && comprobarRegistro) return false;
          const valor = actual.slice(prefijo.length);
          if (servidor.get(clave) !== valor) { servidor.set(clave,valor); escrituras++; }
          return true;
        },
        existeDispositivo:async (uid,id) => servidor.has(claveRemota(uid,id)),
        borrarDispositivo:async (uid,id) => {
          if (!navigator.onLine) throw (servidor.falla?.code ? servidor.falla : new Error("Sin conexión"));
          servidor.delete(claveRemota(uid,id));
        }
      }
    })
  };
}

test("restaura la intención tras recargar, desconectarse y perder el registro remoto", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor), pc = dispositivoSimulado("pc",servidor);
  let app = movil.abrir();
  await app.cambiarSesion("ana",false);
  await app.dispositivo(true);
  const escritorio = pc.abrir();
  await escritorio.cambiarSesion("ana",false);
  await escritorio.dispositivo(true);
  assert.equal(app.estado().estado,"activo");
  servidor.delete("ana/movil");
  movil.navigator.onLine = false;
  app = movil.abrir();
  await app.cambiarSesion("ana",false);
  await app.abrirPanel();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.estado().estado,"pendiente");
  movil.navigator.onLine = true;
  servidor.falla = true;
  await app.renovar();
  assert.equal(app.estado().estado,"pendiente");
  servidor.falla = false;
  await app.renovar(true);
  assert.equal(servidor.has("ana/movil"),false);
  movil.avanzar(60000);
  await Promise.all([app.renovar(),app.renovar(true),app.renovar()]);
  assert.equal(servidor.get("ana/movil"),"movil-token-nuevo");
  assert.equal(servidor.get("ana/pc"),"pc-token");
  assert.deepEqual(movil.contadores(),{intentos:4,bajas:1,escrituras:2});
  movil.avanzar(15 * 60000);
  await app.renovar();
  assert.equal(movil.contadores().escrituras,2);
  movil.cambiarToken("rotado");
  movil.avanzar(60000);
  await app.renovar(true);
  assert.equal(servidor.get("ana/movil"),"rotado");
  assert.equal(servidor.size,2);
});

test("la baja y el cierre sin conexión son definitivos; el permiso revocado pausa los avisos", async () => {
  for (const accion of ["manual","permiso","sesion"]) {
    const servidor = new Map(), movil = dispositivoSimulado("movil",servidor);
    let app = movil.abrir();
    await app.cambiarSesion("ana",false);
    await app.dispositivo(true);
    movil.navigator.onLine = false;
    if (accion === "manual") await app.dispositivo(false);
    if (accion === "permiso") {
      movil.Notification.permission = "denied";
      await app.renovar();
      assert.equal(app.estado().estado,"bloqueado");
      assert.equal(app.estado().habilitado,true);
      assert.equal((await movil.almacenAvisos.leer()).entrega,false);
    }
    if (accion === "sesion") {
      await app.cerrarSesion();
      movil.cambiarUsuario("otra");
    }
    movil.navigator.onLine = true;
    app = movil.abrir();
    await app.cambiarSesion(accion === "sesion" ? "otra" : "ana",false);
    assert.equal(app.estado().estado,accion === "permiso" ? "bloqueado" : "apagado");
    if (accion === "permiso") {
      movil.Notification.permission = "granted";
      await app.renovar();
      assert.equal(app.estado().estado,"activo");
    }
    assert.equal(movil.contadores().escrituras,1);
  }
});

test("una reconciliación pendiente no restaura el dispositivo después de cerrar sesión", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor), app = movil.abrir();
  await app.cambiarSesion("ana",false);
  await app.dispositivo(true);
  movil.cambiarToken("rotado");
  movil.avanzar(15 * 60000);
  let continuar;
  servidor.espera = new Promise(resolve => { continuar = resolve; });
  const renovacion = app.renovar();
  while (movil.contadores().intentos < 2) await new Promise(resolve => setImmediate(resolve));
  await app.cerrarSesion();
  continuar();
  await renovacion;
  assert.equal((await movil.almacenAvisos.leer()).entrega,false);
  assert.notEqual(servidor.get("ana/movil"),"rotado");
  const restaurada = movil.abrir();
  await restaurada.cambiarSesion("ana",false);
  assert.equal(restaurada.estado().estado,"apagado");
});

test("un arranque sin conexión distingue la intención de un registro verificado", async () => {
  const movil = dispositivoSimulado("movil",new Map());
  const primera = movil.abrir();
  await primera.cambiarSesion("ana",false);
  await primera.dispositivo(true);
  movil.navigator.onLine = false;
  const reabierta = movil.abrir();
  await reabierta.cambiarSesion("ana",false);
  const resultado = reabierta.estado();
  assert.equal(resultado.estado,"pendiente");
  assert.equal(resultado.habilitado,true);
});

test("la desactivación manual prevalece sobre una renovación pausada", {timeout:4000}, async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor), app = movil.abrir();
  await app.cambiarSesion("ana",false);
  await app.dispositivo(true);
  movil.avanzar(15 * 60000);
  let continuar;
  servidor.espera = new Promise(resolve => { continuar = resolve; });
  const renovacion = app.renovar();
  while (movil.contadores().intentos < 2) await new Promise(resolve => setImmediate(resolve));
  const apagado = app.dispositivo(false);
  try {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(app.estado().estado,"apagado");
  } finally {
    continuar();
    await Promise.allSettled([apagado,renovacion]);
  }
  await app.renovar();
  assert.equal(servidor.has("ana/movil"),false);
});

test("migra un vínculo anterior y conserva el ID tras perder Cache Storage", async () => {
  const servidor = new Map([["ana/movil","movil-token"]]), movil = dispositivoSimulado("movil",servidor);
  await movil.legado();
  let app = movil.abrir();
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().estado,"activo");
  movil.perderCache();
  servidor.delete("ana/movil");
  app = movil.abrir();
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().estado,"activo");
  assert.equal((await movil.almacenAvisos.leer()).id,movil.id);
  assert.deepEqual([...servidor], [["ana/movil","movil-token-nuevo"]]);
  await app.dispositivo(false);
  await movil.legado();
  app = movil.abrir();
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().estado,"apagado");
});

test("dos pestañas no rotan el mismo token a la vez y una baja invalida ambas", {timeout:4000}, async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor);
  const primera = movil.abrir(), segunda = movil.abrir();
  await primera.cambiarSesion("ana",false);
  await primera.dispositivo(true);
  await segunda.cambiarSesion("ana",false);
  servidor.delete("ana/movil");
  let continuar;
  servidor.espera = new Promise(resolve => { continuar = resolve; });
  movil.avanzar(15 * 60000);
  const conteo = movil.contadores().intentos;
  const primeraRenovacion = primera.renovar();
  while (movil.contadores().intentos === conteo) await new Promise(resolve => setImmediate(resolve));
  await segunda.renovar(true);
  assert.equal(movil.contadores().intentos,conteo + 1);
  await segunda.dispositivo(false);
  continuar();
  await primeraRenovacion;
  assert.equal(movil.contadores().bajas,0);
  assert.equal((await movil.almacenAvisos.leer()).entrega,false);
  assert.equal(servidor.has("ana/movil"),false);
});

test("un fallo de verificación del perfil pausa la entrega y una baja definitiva no la repone", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor), app = movil.abrir();
  await app.cambiarSesion("ana",true);
  await app.dispositivo(true);
  await app.invalidarSesion("ana",true);
  let registro = await movil.almacenAvisos.leer();
  assert.equal(registro.habilitado,true);
  assert.equal(registro.entrega,false);
  await app.cambiarSesion("ana",true);
  assert.equal(app.estado().estado,"activo");
  await app.invalidarSesion("ana");
  registro = await movil.almacenAvisos.leer();
  assert.equal(registro.habilitado,false);
  assert.equal(registro.entrega,false);
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().estado,"apagado");
});

test("los errores consecutivos amplían la espera sin escribir en Firestore", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor), app = movil.abrir();
  servidor.falla = true;
  await app.cambiarSesion("ana",false);
  await app.dispositivo(true);
  assert.equal(app.estado().estado,"pendiente");
  assert.equal(app.estado().habilitado,true);
  movil.avanzar(60000);
  await app.renovar();
  movil.avanzar(60000);
  await app.renovar(true);
  assert.equal(movil.contadores().intentos,2);
  assert.equal(movil.contadores().escrituras,0);
  servidor.falla = false;
  movil.avanzar(60000);
  await app.renovar(true);
  assert.equal(app.estado().estado,"activo");
  assert.equal(movil.contadores().escrituras,1);
});

test("una señal de suscripción durante la espera se procesa al terminar la pausa", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor), app = movil.abrir();
  await app.cambiarSesion("ana",false);
  await app.dispositivo(true);
  movil.cambiarToken("rotado");
  await app.renovar(true);
  assert.equal(app.estado().estado,"pendiente");
  assert.equal(movil.contadores().intentos,1);
  movil.avanzar(60000);
  await app.renovar();
  assert.equal(app.estado().estado,"activo");
  assert.equal(servidor.get("ana/movil"),"rotado");
});

test("una migración recupera la suscripción aunque FCM rechace borrar el token antiguo", async () => {
  const servidor = new Map(), pc = dispositivoSimulado("pc",servidor), app = pc.abrir();
  await pc.legado();
  pc.fallar(null,Object.assign(new Error("Texto sensible de prueba"),{code:"messaging/token-unsubscribe-failed"}));
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().estado,"activo");
  assert.equal(servidor.get("ana/pc"),"pc-token-nuevo");
  assert.equal(pc.contadores().escrituras,1);
});

test("un token vencido puede recuperarse aunque falle su actualización y borrado en el SDK", async () => {
  const servidor = new Map([["ana/pc","pc-token"]]), pc = dispositivoSimulado("pc",servidor), app = pc.abrir();
  await pc.legado();
  pc.fallar(Object.assign(new Error("No registrar este texto"),{
    code:"messaging/token-update-failed",customData:{errorInfo:"Requested entity was not found."}
  }),Object.assign(new Error("No registrar este texto"),{code:"messaging/token-unsubscribe-failed"}));
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().estado,"activo");
  assert.equal(servidor.get("ana/pc"),"pc-token-nuevo");
  assert.equal(pc.contadores().escrituras,1);
});

test("un fallo de actualización transitorio conserva la suscripción y diagnostica solo el código", async () => {
  const servidor = new Map([["ana/pc","pc-token"]]), pc = dispositivoSimulado("pc",servidor), app = pc.abrir();
  await pc.legado();
  pc.fallar(Object.assign(new Error("token-uid-proyecto-sensibles"),{
    code:"messaging/token-update-failed",customData:{errorInfo:"token-uid-proyecto-sensibles"}
  }));
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().estado,"pendiente");
  assert.equal(app.estado().habilitado,true);
  assert.equal(JSON.stringify(app.estado().diagnostico),JSON.stringify({fase:"token",codigo:"messaging/token-update-failed",espera:60}));
  assert.equal(pc.contadores().bajas,0);
  pc.avanzar(60000);
  pc.fallar(null);
  await app.renovar();
  assert.equal(app.estado().estado,"activo");
  assert.equal(pc.contadores().escrituras,0);
});

test("diagnostica el service worker de otro ámbito y se reintenta al activarse el correcto", async () => {
  const servidor = new Map([["ana/pc","pc-token"]]), pc = dispositivoSimulado("pc",servidor), app = pc.abrir();
  const registro = pc.navigator.serviceWorker.getRegistration;
  await pc.legado();
  pc.navigator.serviceWorker.getRegistration = async () => ({active:{scriptURL:"https://example.test/sw.js"}});
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().diagnostico.codigo,"worker-distinto");
  assert.equal(pc.contadores().intentos,0);
  pc.navigator.serviceWorker.getRegistration = async () => ({});
  pc.avanzar(60000);
  await app.renovar();
  assert.equal(app.estado().diagnostico.codigo,"worker-no-activo");
  pc.navigator.serviceWorker.getRegistration = registro;
  await app.workerListo();
  assert.equal(app.estado().estado,"activo");
  assert.equal(pc.contadores().escrituras,0);
});

test("distingue otra pestaña ocupada de una transacción de Firestore rechazada", async () => {
  const servidor = new Map([["ana/pc","pc-token"]]), pc = dispositivoSimulado("pc",servidor), app = pc.abrir();
  await pc.legado();
  pc.navigator.locks = {request:async (nombre,opciones,fn) => fn(null)};
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().diagnostico.codigo,"otra-pestana");
  assert.equal(pc.contadores().intentos,0);
  pc.avanzar(5000);
  pc.navigator.locks.request = async (nombre,opciones,fn) => fn({});
  servidor.falla = Object.assign(new Error("Ruta privada de prueba"),{code:"permission-denied"});
  await app.renovar();
  assert.equal(app.estado().diagnostico.fase,"firestore");
  assert.equal(app.estado().diagnostico.codigo,"permission-denied");
  assert.equal(app.estado().estado,"pendiente");
  assert.equal(pc.contadores().escrituras,0);
});

test("una migración que falla temporalmente en IndexedDB conserva la copia anterior y reintenta", async () => {
  const servidor = new Map([["ana/pc","pc-token"]]), pc = dispositivoSimulado("pc",servidor), app = pc.abrir();
  await pc.legado();
  const leer = pc.almacenAvisos.leer;
  pc.almacenAvisos.leer = async () => { throw new Error("Datos de diagnóstico privados"); };
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().diagnostico.fase,"migracion");
  assert.equal(app.estado().diagnostico.codigo,"fallo");
  assert.equal(pc.contadores().intentos,0);
  pc.almacenAvisos.leer = leer;
  pc.avanzar(60000);
  await app.renovar();
  assert.equal((await leer()).id,pc.id);
  assert.equal(app.estado().estado,"activo");
});

test("una espera larga del SDK es visible y mantiene el bloqueo hasta que termina", {timeout:4000}, async () => {
  const servidor = new Map([["ana/pc","pc-token"]]), pc = dispositivoSimulado("pc",servidor);
  await pc.legado();
  const primera = pc.abrir(), segunda = pc.abrir();
  let continuar;
  pc.esperarToken(new Promise(resolve => { continuar = resolve; }));
  const migracion = primera.cambiarSesion("ana",false);
  try {
    while (primera.estado().diagnostico?.fase !== "token") await new Promise(resolve => setImmediate(resolve));
    pc.avanzar(20000);
    assert.equal(primera.estado().diagnostico.codigo,"espera-prolongada");
    assert.equal(primera.estado().estado,"pendiente");
    await segunda.cambiarSesion("ana",false);
    assert.equal(segunda.estado().diagnostico.codigo,"otra-pestana");
    assert.equal(pc.contadores().intentos,0);
  } finally {
    continuar();
    await migracion;
  }
  assert.equal(primera.estado().estado,"activo");
  assert.equal(pc.contadores().intentos,1);
});

test("una lectura temporal default al reanudar conserva el interruptor y el registro", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor), app = movil.abrir();
  await app.cambiarSesion("ana",false);
  await app.dispositivo(true);
  movil.Notification.permission = "default";
  await app.renovar();
  assert.equal(app.estado().habilitado,true);
  assert.notEqual(app.estado().estado,"activo");
  assert.equal(servidor.has("ana/movil"),true);
  movil.Notification.permission = "granted";
  await app.renovar();
  assert.equal(app.estado().estado,"activo");
});

test("una sesión no restaurada silencia sin borrar la intención del dispositivo", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor), primera = movil.abrir();
  await primera.cambiarSesion("ana",false);
  await primera.dispositivo(true);
  movil.cambiarUsuario(null);
  const reabierta = movil.abrir();
  await reabierta.cambiarSesion(null,false);
  const local = await movil.almacenAvisos.leer();
  assert.equal(local.habilitado,true);
  assert.equal(local.entrega,false);
  movil.cambiarUsuario("ana");
  await reabierta.cambiarSesion("ana",false);
  assert.equal(reabierta.estado().estado,"activo");
  assert.equal(movil.contadores().escrituras,1);
});

test("BroadcastChannel conserva la intención ante una lectura fallida y verifica al recuperar IndexedDB", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor);
  movil.usarCanal();
  const primera = movil.abrir();
  await primera.cambiarSesion("ana",false);
  await primera.dispositivo(true);
  const segunda = movil.abrir();
  await segunda.cambiarSesion("ana",false);
  const leer = movil.almacenAvisos.leer;
  movil.almacenAvisos.leer = async () => { throw Object.assign(new Error("detalle privado"),{name:"AbortError"}); };
  await movil.emitirCanal();
  for (const app of [primera,segunda]) {
    assert.equal(app.estado().habilitado,true);
    assert.equal(app.estado().estado,"pendiente");
  }
  movil.almacenAvisos.leer = leer;
  await movil.emitirCanal();
  movil.avanzar(60000);
  await primera.renovar();
  assert.equal(primera.estado().estado,"activo");
  assert.equal(movil.contadores().escrituras,1);
  const historial = await primera.historial();
  assert.ok(historial.some(e => e.motivo === "almacen-error" && e.codigo === "AbortError"));
  assert.ok(historial.some(e => e.motivo === "almacen-recuperado"));
  assert.doesNotMatch(JSON.stringify(historial),/detalle privado/);
});

test("una baja voluntaria con una escritura fallida queda vetada al reabrir sin reactivar", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor);
  let app = movil.abrir();
  await app.cambiarSesion("ana",false);
  await app.dispositivo(true);
  const cambiar = movil.almacenAvisos.cambiar;
  movil.almacenAvisos.cambiar = async () => { throw new Error("Almacenamiento temporalmente no disponible"); };
  await app.dispositivo(false);
  assert.notEqual(app.estado().estado,"activo");
  movil.almacenAvisos.cambiar = cambiar;
  app = movil.abrir();
  await app.cambiarSesion("ana",false);
  assert.equal(app.estado().estado,"apagado");
  assert.equal((await movil.almacenAvisos.leer()).entrega,false);
  assert.equal(servidor.has("ana/movil"),false);
});

test("quien apaga manualmente con permiso bloqueado no se reactiva al concederlo", async () => {
  const movil = dispositivoSimulado("movil",new Map()), app = movil.abrir();
  await app.cambiarSesion("ana",false);
  await app.dispositivo(true);
  movil.Notification.permission = "denied";
  await app.renovar();
  assert.equal(app.estado().registro,"en-pausa");
  await app.dispositivo(false);
  movil.Notification.permission = "granted";
  await app.renovar(true);
  assert.equal(app.estado().estado,"apagado");
  assert.equal(app.estado().habilitado,false);
});

test("una cuenta distinta silencia la anterior sin adoptar su intención, incluso con una pestaña antigua", async () => {
  const servidor = new Map(), movil = dispositivoSimulado("movil",servidor);
  const anterior = movil.abrir();
  await anterior.cambiarSesion("ana",false);
  await anterior.dispositivo(true);
  movil.cambiarUsuario("otra");
  const actual = movil.abrir();
  await actual.cambiarSesion("otra",false);
  assert.equal(actual.estado().estado,"apagado");
  assert.equal((await movil.almacenAvisos.leer()).entrega,false);
  await anterior.renovar(true);
  assert.equal(servidor.has("otra/movil"),false);
  await actual.dispositivo(true);
  const guardado = await movil.almacenAvisos.leer();
  assert.equal(guardado.uid,"otra");
  assert.equal(actual.estado().estado,"activo");
  await anterior.cerrarSesion();
  assert.equal((await movil.almacenAvisos.leer()).generacion,guardado.generacion);
});

test("el historial conserva los últimos 100 eventos al reabrir y filtra datos ajenos a su esquema", async () => {
  const movil = dispositivoSimulado("movil",new Map());
  const app = movil.abrir();
  await app.cambiarSesion("ana",false);
  for (let i = 1; i <= 105; i++) {
    movil.avanzar(1000);
    app.evento("reanudacion",{etapa:"sesion",codigo:"token-sensible",uid:"identificador-privado",cliente:"cliente-ficticio"});
  }
  await app.historial();
  const reabierta = movil.abrir();
  const historial = await reabierta.historial();
  assert.equal(historial.length,100);
  assert.equal(historial[0].ms,6000);
  assert.equal(historial.at(-1).ms,105000);
  assert.ok(historial.every(e => e.version === "v3.70.12" && e.motivo === "reanudacion"));
  assert.doesNotMatch(JSON.stringify(historial),/token-sensible|identificador-privado|cliente-ficticio|codigo/);
});

test("una lectura correcta sin intención distingue pérdida, primera activación y baja", async () => {
  const servidor = new Map(), pc = dispositivoSimulado("pc",servidor);
  pc.usarCanal();
  const app = pc.abrir();
  await app.cambiarSesion("ana",false);
  assert.ok(!(await app.historial()).some(e => e.motivo === "intencion-ausente"));
  await app.dispositivo(true);
  await pc.almacenAvisos.cambiar(() => undefined);
  await pc.legado();
  await pc.emitirCanal();
  assert.equal(app.estado().estado,"apagado");
  const nueva = pc.abrir();
  await nueva.cambiarSesion("ana",false);
  assert.equal(nueva.estado().estado,"apagado");
  assert.equal(await pc.almacenAvisos.leer(),undefined);
  assert.equal(pc.contadores().intentos,1);
  let eventos = await nueva.historial();
  assert.ok(eventos.some(e => e.motivo === "primera-activacion"));
  assert.ok(eventos.some(e => e.motivo === "intencion-ausente"));
  assert.ok(!eventos.some(e => e.motivo === "almacen-error"));
  await nueva.dispositivo(true);
  await nueva.dispositivo(false);
  await pc.almacenAvisos.cambiar(() => undefined);
  await pc.legado();
  const trasBaja = pc.abrir();
  pc.cambiarUsuario(null);
  await trasBaja.cambiarSesion(null,false);
  assert.equal(await pc.almacenAvisos.leer(),undefined);
  pc.cambiarUsuario("ana");
  await trasBaja.cambiarSesion("ana",false);
  assert.equal(trasBaja.estado().estado,"apagado");
  assert.equal(await pc.almacenAvisos.leer(),undefined);
  eventos = await trasBaja.historial();
  assert.ok(eventos.some(e => e.motivo === "baja-manual"));
});

test("la suscripción al perfil se restablece tras un fallo temporal y se cancela al salir", async () => {
  const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
  const fuente = html.slice(html.indexOf("function startMe(){"),html.indexOf("function startData("));
  const S = {uid:"ana",me:{activo:true},unsubs:[]}, escuchas = [], temporizadores = new Map(), eventos = [];
  let secuencia = 0;
  runInNewContext(fuente + "\nstartMe();",{
    S, navigator:{onLine:true}, doc:() => ({}), console:{warn(){}},
    onSnapshot:(ref,opts,ok,error) => { escuchas.push({ok,error}); return () => {}; },
    setTimeout:fn => { temporizadores.set(++secuencia,fn); return secuencia; },
    clearTimeout:id => temporizadores.delete(id),
    codigoSeguroAvisos:e => e.code,
    pushPedidos:{evento:n => eventos.push(n),invalidarSesion:async (uid,conservar) => { assert.equal(conservar,true); },
      cambiarSesion:async () => {},renovar(){}},
    limpiarDatos(){},borrarArranque(){},route(){},startData(){},actualizarPendientes(){},sincronizarPendientes(){},marcarArranque(){}
  });
  const correr = () => { const [id,fn] = [...temporizadores][0]; temporizadores.delete(id); fn(); };
  const perfil = fromCache => ({exists:() => true,data:() => ({activo:true}),metadata:{fromCache}});
  escuchas[0].error({code:"unavailable"});
  assert.equal(S.me,false);
  correr();
  await escuchas[0].ok(perfil(false));
  await escuchas[1].ok(perfil(true));
  assert.equal(S.me,false);
  await escuchas[1].ok(perfil(false));
  assert.equal(S.me.activo,true);
  assert.ok(eventos.includes("perfil-confirmado"));
  escuchas[1].error({code:"unavailable"});
  S.unsubs[0]();
  assert.equal(temporizadores.size,0);
});
