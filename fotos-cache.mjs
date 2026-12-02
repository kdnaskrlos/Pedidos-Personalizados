const cancelado = () => new DOMException("La referencia ya no se necesita","AbortError");

export function crearCacheFotos(leer,{maxBytes = 8 * 1024 ** 2,maxEntradas = 256,concurrencia = 4,miniaturas} = {}) {
  const crearGrupo = (maxBytes,maxEntradas) => ({cache:new Map(),bytes:0,maxBytes,maxEntradas});
  const originales = crearGrupo(maxBytes - (miniaturas?.maxBytes ?? 0),maxEntradas - (miniaturas?.maxEntradas ?? 0));
  const minis = miniaturas ? crearGrupo(miniaturas.maxBytes,miniaturas.maxEntradas) : originales;
  const grupo = clave => typeof clave === "string" && clave.endsWith("_m") ? minis : originales;
  const pendientes = new Map(), cola = [];
  const maxMiniaturas = Math.max(1,concurrencia - 2);
  let activas = 0, generacion = 0;
  const vigente = tarea => tarea.generacion === generacion && pendientes.get(tarea.clave) === tarea;
  const hayCupo = prioridad => activas < (prioridad < 2 ? concurrencia : maxMiniaturas);

  function guardar(clave,valor) {
    // Conservador para strings UTF-16. No incluye memoria de decodificación.
    const g = grupo(clave), {cache} = g;
    const peso = 2 * valor.length;
    if (peso > g.maxBytes) return;
    cache.set(clave,{valor,peso,vence:valor ? Infinity : Date.now() + 60000});
    g.bytes += peso;
    while (g.bytes > g.maxBytes || cache.size > g.maxEntradas) {
      const [id,entrada] = cache.entries().next().value;
      cache.delete(id);
      g.bytes -= entrada.peso;
    }
  }

  // undefined indica que falta consultar. La cadena vacía confirma ausencia temporal.
  function enMemoria(clave) {
    const g = grupo(clave), {cache} = g, hit = cache.get(clave);
    if (!hit) return;
    cache.delete(clave);
    if (hit.vence <= Date.now()) {
      g.bytes -= hit.peso;
      return;
    }
    cache.set(clave,hit);
    return hit.valor;
  }

  function continuar() {
    while (activas < concurrencia && cola.length) {
      cola.sort((a,b) => a.prioridad - b.prioridad);
      const tarea = cola[0];
      // Reserva capacidad para abrir el original y anticipar la siguiente
      // referencia aunque el listado ya esté cargando miniaturas.
      if (!hayCupo(tarea.prioridad)) return;
      cola.shift();
      if (!vigente(tarea) || !tarea.senales.some(s => !s?.aborted)) {
        if (vigente(tarea)) pendientes.delete(tarea.clave);
        tarea.reject(cancelado());
        continue;
      }
      activas++;
      Promise.resolve().then(() => {
        if (!vigente(tarea) || !tarea.senales.some(s => !s?.aborted)) throw cancelado();
        return leer(tarea.clave);
      }).then(valor => {
        if (!vigente(tarea)) throw cancelado();
        // Una lectura ya enviada sigue siendo útil si la vista se reconstruyó.
        guardar(tarea.clave,valor);
        tarea.resolve(valor);
      }).catch(tarea.reject).finally(() => {
        if (pendientes.get(tarea.clave) === tarea) pendientes.delete(tarea.clave);
        activas--;
        continuar();
      });
    }
  }

  function obtener(clave,{prioridad = 2,signal} = {}) {
    if (signal?.aborted) return Promise.reject(cancelado());
    const hit = enMemoria(clave);
    if (hit !== undefined) return Promise.resolve(hit);
    const existente = pendientes.get(clave);
    if (existente) {
      existente.prioridad = Math.min(existente.prioridad,prioridad);
      // Solo importa si queda algún consumidor. Una lectura sin señal no caduca.
      existente.senales = existente.senales.filter(s => !s?.aborted);
      if (!existente.senales.includes(signal)) existente.senales.push(signal);
      if (hayCupo(existente.prioridad)) continuar();
      return existente.promesa;
    }
    const tarea = {clave,generacion,prioridad,senales:[signal]};
    tarea.promesa = new Promise((resolve,reject) => Object.assign(tarea,{resolve,reject}));
    pendientes.set(clave,tarea);
    cola.push(tarea);
    if (hayCupo(prioridad)) continuar();
    return tarea.promesa;
  }

  function invalidar(clave) {
    const g = grupo(clave), valor = g.cache.get(clave);
    if (valor) {
      g.bytes -= valor.peso;
      g.cache.delete(clave);
    }
    const tarea = pendientes.get(clave);
    if (tarea) {
      pendientes.delete(clave);
      const posicion = cola.indexOf(tarea);
      if (posicion !== -1) cola.splice(posicion,1);
      tarea.reject(cancelado());
    }
  }

  function limpiar() {
    generacion++;
    for (const g of [originales,minis]) {
      g.cache.clear();
      g.bytes = 0;
    }
    pendientes.clear();
    for (const tarea of cola.splice(0)) tarea.reject(cancelado());
  }
  return {obtener,enMemoria,invalidar,limpiar};
}
