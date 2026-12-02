const cancelado = () => new DOMException("La referencia ya no se necesita","AbortError");

export function crearCacheFotos(leer,{maxBytes = 8 * 1024 ** 2,maxEntradas = 256,concurrencia = 4} = {}) {
  const cache = new Map(), pendientes = new Map(), cola = [];
  const maxMiniaturas = Math.max(1,concurrencia - 2);
  let bytes = 0, activas = 0, generacion = 0;

  function guardar(clave,valor) {
    // Conservador para strings UTF-16. No incluye memoria de decodificación.
    const peso = 2 * valor.length;
    if (peso > maxBytes) return;
    cache.set(clave,{valor,peso,vence:valor ? Infinity : Date.now() + 60000});
    bytes += peso;
    while (bytes > maxBytes || cache.size > maxEntradas) {
      const [id,entrada] = cache.entries().next().value;
      cache.delete(id);
      bytes -= entrada.peso;
    }
  }

  function continuar() {
    while (activas < concurrencia && cola.length) {
      cola.sort((a,b) => a.prioridad - b.prioridad);
      const tarea = cola[0];
      // Reserva capacidad para abrir el original y anticipar la siguiente
      // referencia aunque las miniaturas visibles ya se estén cargando.
      if (tarea.prioridad >= 2 && activas >= maxMiniaturas) return;
      cola.shift();
      if (tarea.generacion !== generacion || !tarea.senales.some(s => !s?.aborted)) {
        if (pendientes.get(tarea.clave) === tarea) pendientes.delete(tarea.clave);
        tarea.reject(cancelado());
        continue;
      }
      activas++;
      Promise.resolve().then(() => {
        if (generacion !== tarea.generacion || !tarea.senales.some(s => !s?.aborted)) throw cancelado();
        return leer(tarea.clave);
      }).then(valor => {
        if (generacion !== tarea.generacion) throw cancelado();
        if (tarea.senales.some(s => !s?.aborted)) guardar(tarea.clave,valor);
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
    const hit = cache.get(clave);
    if (hit) {
      cache.delete(clave);
      if (hit.vence > Date.now()) {
        cache.set(clave,hit);
        return Promise.resolve(hit.valor);
      }
      bytes -= hit.peso;
    }
    const existente = pendientes.get(clave);
    if (existente) {
      existente.prioridad = Math.min(existente.prioridad,prioridad);
      // Solo importa si queda algún consumidor. Una lectura sin señal no caduca.
      existente.senales = existente.senales.filter(s => !s?.aborted);
      if (!existente.senales.includes(signal)) existente.senales.push(signal);
      return existente.promesa;
    }
    const tarea = {clave,generacion,prioridad,senales:[signal]};
    tarea.promesa = new Promise((resolve,reject) => Object.assign(tarea,{resolve,reject}));
    pendientes.set(clave,tarea);
    cola.push(tarea);
    continuar();
    return tarea.promesa;
  }

  function limpiar() {
    generacion++;
    cache.clear();
    pendientes.clear();
    bytes = 0;
    for (const tarea of cola.splice(0)) tarea.reject(cancelado());
  }
  return {obtener,limpiar};
}
