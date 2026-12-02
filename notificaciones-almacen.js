// Compartido por la aplicación y el service worker. Nunca guarda tokens.
globalThis.almacenAvisos = (() => {
  let apertura;
  function abrir() {
    return apertura ??= new Promise((resolve,reject) => {
      const solicitud = indexedDB.open("pedidos-avisos",1);
      solicitud.onupgradeneeded = () => solicitud.result.createObjectStore("estado");
      solicitud.onerror = () => reject(solicitud.error);
      solicitud.onsuccess = () => {
        const db = solicitud.result;
        const actual = apertura;
        const desconectar = () => { if (apertura === actual) apertura = null; };
        db.onclose = desconectar;
        db.onversionchange = () => { db.close(); desconectar(); };
        resolve(db);
      };
    }).catch(error => { apertura = null; throw error; });
  }

  async function transaccion(clave, modificar) {
    const conexion = abrir();
    let db = await conexion, tx;
    const iniciar = () => db.transaction("estado",modificar ? "readwrite" : "readonly");
    try { tx = iniciar(); }
    catch (error) {
      // Algunos navegadores cierran el handle al suspender la PWA. Todavía
      // no existe una transacción que pueda duplicarse al reabrir el handle.
      if (error?.name !== "InvalidStateError") throw error;
      if (apertura === conexion) apertura = null;
      db = await abrir();
      tx = iniciar();
      globalThis.dispatchEvent?.(new Event("pedidos-avisos-almacen-reabierto"));
    }
    return new Promise((resolve,reject) => {
      const tabla = tx.objectStore("estado");
      let valor;
      const solicitud = tabla.get(clave);
      solicitud.onsuccess = () => {
        valor = solicitud.result;
        if (!modificar) return;
        try {
          const siguiente = modificar(valor);
          if (siguiente !== valor) tabla.put(siguiente,clave);
          valor = siguiente;
        } catch (error) {
          reject(error);
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(valor);
      tx.onabort = () => reject(tx.error || new Error("No se pudo guardar el estado de los avisos."));
    });
  }

  return {
    leer:() => transaccion("intencion"),
    cambiar:fn => transaccion("intencion",fn),
    arrendar:fn => transaccion("operacion",fn),
    leerHistorial:() => transaccion("diagnostico"),
    agregarHistorial:eventos => transaccion("diagnostico",previos =>
      [...(Array.isArray(previos) ? previos : []),...eventos].sort((a,b) => a.ms - b.ms).slice(-100))
  };
})();
