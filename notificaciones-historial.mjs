const limite = 100;
const motivos = new Set([
  "estado","permiso","sesion-restaurada","sesion-ausente","sesion-cerrada","perfil-confirmado","perfil-en-pausa",
  "perfil-revocado","primera-activacion","intencion-ausente","activacion-manual","baja-manual","permiso-en-pausa","almacen-error","almacen-recuperado",
  "migracion","worker-actualizado","worker-control","worker-error","suscripcion-cambio","registro-ausente","token-recuperado",
  "reintento","reintento-programado","verificado","fallo","suspension","reanudacion","sin-conexion","reconexion"
]);
const etapas = new Set(["migracion","almacen","worker","sdk","token","suscripcion","firestore","bloqueo","conexion","sesion","permiso"]);
const estados = new Set(["activo","apagado","pendiente","bloqueado","permiso-pendiente","incompatible","configuracion","cargando"]);
const permisos = new Set(["granted","denied","default","desconocido"]);
const codigos = new Set([
  "permission-denied","unauthenticated","unavailable","deadline-exceeded","aborted","resource-exhausted",
  "messaging/unsupported-browser","messaging/indexed-db-unsupported","messaging/permission-blocked",
  "messaging/token-subscribe-failed","messaging/token-subscribe-no-token","messaging/token-update-failed",
  "messaging/token-update-no-token","messaging/token-unsubscribe-failed","messaging/invalid-sw-registration",
  "installations/request-failed","worker-no-activo","worker-distinto","token-invalido","suscripcion-no-retirada",
  "vinculo-invalido","SecurityError","QuotaExceededError","NotAllowedError","InvalidStateError","AbortError",
  "fallo","espera-prolongada","otra-pestana","sin-conexion"
]);

export const codigoSeguro = error => [error?.code,error?.name].find(codigo => codigos.has(codigo)) || "fallo";

function sanitizar(evento) {
  if (!motivos.has(evento?.motivo) || !Number.isFinite(evento.ms) || Math.abs(evento.ms) > 8640000000000000) return null;
  const {ms,motivo,etapa,codigo,estado,permiso,espera} = evento;
  return {
    ms,version:typeof evento.version === "string" && /^v\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(evento.version) ? evento.version : "desconocida",
    motivo,...(etapas.has(etapa) && {etapa}),...(codigos.has(codigo) && {codigo}),
    ...(estados.has(estado) && {estado}),...(permisos.has(permiso) && {permiso}),
    ...(Number.isInteger(espera) && espera >= 0 && espera <= 900 && {espera})
  };
}

// Las escrituras se agrupan y la transacción de IndexedDB conserva los eventos
// de las demás pestañas. Si falla, la cola de esta ventana espera a que vuelva.
export function crearHistorialAvisos(almacen,version) {
  let pendientes = [], guardando;
  function guardar() {
    if (!guardando && pendientes.length) {
      const lote = pendientes;
      pendientes = [];
      guardando = Promise.resolve().then(() => almacen.agregarHistorial(lote)).then(() => true,() => {
        pendientes = [...lote,...pendientes].slice(-limite);
        return false;
      }).then(ok => {
        guardando = null;
        if (ok) return guardar();
      });
    }
    return guardando;
  }
  function anotar(motivo,detalle) {
    const evento = sanitizar({...detalle,motivo,version,ms:Date.now()});
    if (evento) pendientes = [...pendientes,evento].slice(-limite);
    return guardar();
  }
  async function leer() {
    await guardar();
    const disco = await almacen.leerHistorial().catch(() => []);
    return [...(Array.isArray(disco) ? disco : []),...pendientes].map(sanitizar).filter(Boolean)
      .sort((a,b) => a.ms - b.ms).slice(-limite);
  }
  return {anotar,leer,guardar};
}
