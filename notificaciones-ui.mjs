const estados = {
  activo:["Activo"],
  apagado:["Desactivado"],
  pendiente:["Pendiente de verificación","La app volverá a comprobar el registro automáticamente."],
  "permiso-pendiente":["Permiso pendiente","Se conserva tu elección. Los avisos se verificarán cuando el navegador conceda permiso."],
  bloqueado:["Bloqueado","Permite las notificaciones en la configuración del navegador y vuelve a abrir Pedidos."],
  incompatible:["No compatible","Usa un navegador compatible. En iPhone, añade Pedidos a la pantalla de inicio y ábrela desde allí."],
  configuracion:["Pendiente de configuración","Las notificaciones se podrán activar cuando el administrador configure la clave pública del proyecto."],
  cargando:["Comprobando…"]
};

const fases = {
  migracion:"Migración de la vinculación",almacen:"Almacenamiento local",worker:"Service worker",
  sdk:"SDK de Firebase Messaging",token:"Token de FCM",suscripcion:"Suscripción del navegador",
  firestore:"Registro en Firestore",bloqueo:"Coordinación entre pestañas",conexion:"Conexión",
  sesion:"Sesión",permiso:"Permiso del navegador"
};

const textoPermiso = {granted:"Concedido",denied:"Bloqueado",default:"Pendiente",desconocido:"No disponible"};
const textoRegistro = {verificado:"Verificado",pendiente:"Pendiente de verificación","en-pausa":"En pausa","sin-intencion":"Desactivado"};

const categorias = [
  ["ediciones","Ediciones de pedidos por otros miembros"],
  ["nuevos","Nuevos pedidos"],
  ["estado","Pedido listo / cambio de estado"],
  ["","Entregas próximas"],
  ["","Entregas vencidas"]
];

const escapeHTML = valor => String(valor).replace(/[&<>"']/g,c => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
})[c]);

export function panelNotificaciones({estado, preferencias, ocupado, permitePreferencias = true, habilitado = estado === "activo", mensaje = "", error = false, diagnostico, permiso, registro, conHistorial = false}, icono = "") {
  const [etiqueta,detalle] = estados[estado];
  const activo = estado === "activo";
  const listo = activo || estado === "apagado" || estado === "pendiente" ||
    habilitado && ["bloqueado","permiso-pendiente"].includes(estado);
  const verDiagnostico = diagnostico && (estado === "pendiente" || diagnostico.fase === "migracion");
  const espera = diagnostico?.espera > 0 ? ` · reintento a partir de ${Math.ceil(diagnostico.espera)} s` : "";
  const ayudaDiagnostico = diagnostico?.codigo === "espera-prolongada" ? " · si persiste, recarga Pedidos" : "";
  return `<section class="card nt-panel" aria-label="Notificaciones">
    <div class="sec">${icono}Notificaciones</div>
    <div class="nt-dispositivo">
      <label class="swr nt-fila">
        <b>Notificaciones en este dispositivo</b>
        <input class="swi" type="checkbox" role="switch" data-nt-dispositivo ${habilitado ? "checked" : ""} ${!listo || ocupado ? "disabled" : ""}>
      </label>
      <div class="nt-acciones">
        <span class="nt-estado" data-estado="${estado}">${etiqueta}</span>
        <button class="btn sm" type="button" data-nt-prueba ${!activo || ocupado ? "disabled" : ""}>Enviar prueba a este dispositivo</button>
      </div>
      ${permiso ? `<p class="nt-ayuda">Permiso: ${textoPermiso[permiso]} · Registro: ${textoRegistro[registro]}</p>` : ""}
      ${detalle ? `<p class="nt-ayuda">${detalle}</p>` : ""}
      ${verDiagnostico ? `<p class="nt-ayuda" data-nt-diagnostico>Diagnóstico · ${escapeHTML(fases[diagnostico.fase] || "Registro")} · <code>${escapeHTML(diagnostico.codigo)}</code>${espera}${ayudaDiagnostico}</p>` : ""}
    </div>
    <div class="sec">Tipos de aviso</div>
    <div class="nt-tipos">${categorias.map(([id,nombre]) => `<label class="swr nt-fila">
      <span><b>${nombre}</b>${id ? "" : "<small>Pendiente de programar</small>"}</span>
      <input class="swi" type="checkbox" role="switch" data-nt-tipo="${id}" ${preferencias[id] === true ? "checked" : ""} ${!id || !permitePreferencias || ocupado ? "disabled" : ""}>
    </label>`).join("")}</div>
    <p class="msg ${error ? "bad" : "mut"}" data-nt-mensaje role="status">${escapeHTML(mensaje)}</p>
    ${conHistorial ? `<details data-nt-historial>
      <summary>Diagnóstico de notificaciones</summary>
      <p class="nt-ayuda">Últimos 100 eventos guardados en este navegador.</p>
      <textarea class="inp" rows="6" readonly aria-label="Historial local de notificaciones" data-nt-eventos></textarea>
      <button class="btn sm" type="button" data-nt-copiar>Copiar historial</button>
      <p class="nt-ayuda" role="status" data-nt-copia></p>
    </details>` : ""}
  </section>`;
}

export function montarPanelNotificaciones(root, api, icono = "") {
  const selector = "[data-nt-dispositivo],[data-nt-tipo],[data-nt-prueba],[data-nt-eventos],[data-nt-copiar]";
  const conHistorial = typeof api.historial === "function";
  let consultaHistorial = 0;
  const fechaLocal = new Intl.DateTimeFormat("es",{
    year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",timeZoneName:"short"
  });
  async function cargarHistorial(details) {
    const consulta = ++consultaHistorial;
    const eventos = await api.historial();
    if (consulta !== consultaHistorial || !details.isConnected) return;
    const campo = details.querySelector("[data-nt-eventos]");
    campo.value = eventos.map(({ms,version,motivo,etapa,codigo,estado,permiso,espera}) => [
      fechaLocal.format(ms),version,motivo,etapa,codigo,estado,permiso,
      Number.isInteger(espera) ? `reintento en ${espera} s` : ""
    ].filter(Boolean).join(" · ")).join("\n");
    campo.placeholder = eventos.length ? "" : "Sin eventos disponibles.";
  }
  const dibujar = () => {
    const foco = root.getRootNode().activeElement;
    const anterior = root.contains(foco) ? foco : null;
    const atributo = anterior?.getAttributeNames().find(a => a.startsWith("data-nt-"));
    const valor = atributo ? anterior.getAttribute(atributo) : "";
    // Mantiene la apertura, el foco y la selección incluso durante un reintento.
    const historial = root.querySelector("[data-nt-historial]");
    root.innerHTML = panelNotificaciones({...api.estado(),conHistorial},icono);
    const details = root.querySelector("[data-nt-historial]");
    if (historial && details) {
      details.replaceWith(historial);
      if (historial.open && !historial.contains(anterior)) void cargarHistorial(historial);
    }
    else if (details) details.ontoggle = () => { if (details.open) void cargarHistorial(details); };
    if (atributo) {
      const destino = [...root.querySelectorAll(selector)].find(el => el.getAttribute(atributo) === valor);
      if (destino && !destino.disabled) destino.focus({preventScroll:true});
    }
  };
  root.onchange = async e => {
    if (!e.target.matches("[data-nt-dispositivo],[data-nt-tipo]")) return;
    const dispositivo = e.target.hasAttribute("data-nt-dispositivo"), valor = e.target.checked;
    const operacion = dispositivo ? api.dispositivo(valor) : api.preferencia(e.target.dataset.ntTipo,valor);
    dibujar();
    await operacion;
    dibujar();
  };
  root.onclick = async e => {
    const copiar = e.target.closest("[data-nt-copiar]");
    if (copiar) {
      const details = copiar.closest("details"), campo = details.querySelector("[data-nt-eventos]");
      const estadoCopia = details.querySelector("[data-nt-copia]");
      // Usar el texto ya consultado mantiene el gesto de copia en Safari.
      if (!campo.value) { estadoCopia.textContent = "No hay eventos para copiar."; return; }
      try {
        await navigator.clipboard.writeText(campo.value);
        estadoCopia.textContent = "Historial copiado.";
      } catch {
        campo.focus(); campo.select();
        estadoCopia.textContent = "Historial seleccionado. Usa Copiar en tu dispositivo.";
      }
      return;
    }
    const boton = e.target.closest("[data-nt-prueba]");
    if (!boton || boton.disabled) return;
    const operacion = api.prueba();
    dibujar();
    await operacion;
    dibujar();
  };
  dibujar();
  return dibujar;
}
