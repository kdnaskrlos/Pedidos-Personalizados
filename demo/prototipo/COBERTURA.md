# Inventario de cobertura

**Abrir `pedidos.html`.** Las interacciones y recursos están dentro del archivo. Admin `demo`, equipo `taller`, cuenta desactivada `pausa`. Las tres usan el PIN ficticio `48263915`. Los accesos rápidos están disponibles para los dos primeros roles.

El prototipo conserva los componentes y recorridos de v3.70.19 con la fase 1 de aviso y borrador del PR #29. Conserva además las validaciones locales de formulario, catálogo, número de pedido y pago. Las integraciones y sus respuestas se simulan en el navegador. La cobertura se contrastó con las plantillas y eventos del `index.html` de la aplicación y sus módulos locales.

| Superficie o escenario | Puntos de entrada y recorridos |
|---|---|
| Carga y acceso | Carga inicial, inicio de sesión, validación de usuario/PIN, credenciales incorrectas, cuenta inactiva, sesión de administrador y equipo, acceso por permisos y cierre de sesión. **Simulación → Probar alta inicial** permite crear el primer administrador. |
| Resumen | Indicadores de producción, vencidos, por avisar y sin retirar. Entregas prioritarias, agenda, novedades de equipo, anuncios, creación de anuncio, lista de avisos y pedidos de prueba adicionales que se pueden quitar. |
| Pedidos | Todos, pendientes, vencidos, listos, por avisar, sin retirar y entregados. Personalizado y Sublimación completa en columnas o pestañas. Búsqueda por cliente, código o diseño, limpiar búsqueda, filtros, sin coincidencias y listas vacías. Acceso restringido según cuenta. |
| Alta y edición | Nuevo pedido general o por tipo, elección explicada de las dos modalidades, Cliente, Prendas, Entrega y Extras, edición desde detalle, recorrido Atrás/Siguiente, guardado, confirmación de descarte, campos y pasos inválidos. |
| Cliente y estampado | Nombre, WhatsApp con código de país y validación, tema, saludo simulado, estampados múltiples, prenda de la tienda o del cliente. |
| Prendas y tallas | Agregar, duplicar, editar y quitar partida con opción de deshacer, vista compacta al acumular partidas, selects de prenda, opciones propias y Otro, color, horma, talla por grupo, marca/etiqueta, cantidad, nombre y número. |
| Entrega y pago | Selector de fecha y tipo de agenda, fechas rápidas, prioridad, precio unitario, monedas COP/USD/Bs, abono, motivo sin abono, totales por grupo y saldo y validación de sobrepago. |
| Fotos y extras | Referencias ficticias precargadas, galería y entrada de cámara mediante selector local, HEIC integrado, validación de archivos, visor con navegación, acercamiento, descarga según contexto, rotación y recorte, eliminación, nota con viñetas y acceso denegado por empleado. |
| Borradores | Recuperar datos y fotos después de recargar. Continuar, Cancelar sin borrar, Descartar con confirmación y cierre del formulario con confirmación. |
| Detalle y exportación | Identificador, tipo, fecha, teléfono, estado, urgencia, prendas, cantidades, precios, pago, abono, saldo, referencias, notas y trazabilidad. Descargar resumen PNG en escritorio y móvil. Escritorio también puede solicitar referencias con la descarga. |
| Estados del pedido | Marcar listo, «¡Pedido listo!», Más tarde, confirmar aviso, pendientes de sincronización, sin retirar, Recordar, Posponer, Entregado, Reabrir, Eliminar, aviso temporal y Deshacer. |
| WhatsApp | Saludo, chat de cliente, «Avisar por WhatsApp», plantilla de retiro y datos de acceso compartidos. Mensaje largo con copia por partes y apertura del chat. El simulador muestra el mensaje y permite simular envío. El aviso se registra por «Marcar como avisado». |
| Agenda | Agenda general desde navegación, encabezado móvil o Resumen. Calendario mensual, selección del día, pedidos del día, navegación y detalle. Selector de entrega dedicado dentro del formulario y calendario de posposición. |
| Avisos y revisión | Por avisar al cliente, avisados sin retirar, entregas vencidas y próximas. Registro manual, recordatorio, posposición y entrega. Cambios del equipo, abrir detalle o descartar revisión. Anuncios informativos, lectura, edición, activación, duración y eliminación. |
| Ajustes y Mi cuenta | Tema, notificaciones del dispositivo, preferencias por tipo, prueba, diagnóstico e historial, cambiar PIN, cerrar sesión, reglas de anticipación y retiro, plantillas de mensajes y catálogos editables. |
| Equipo | Lista, perfil expandido, permisos por tipo, acceso, eliminar y bloquear pedidos, nuevo usuario, compartir y copiar de datos ficticios, desactivación, restablecer PIN y confirmación de eliminación. |
| Respaldo | Diálogo de respaldo, cadencia, respaldo local JSON, configuración y respaldo Drive simulado, restaurar archivo con confirmación y vincular referencias históricas. |
| Red y casos extraordinarios | Panel Simulación para desconectar, reconectar, mostrar carga, error y reintento, pantallas de servicio sin conexión o sin configurar, búsqueda vacía, alta inicial, instalación y reinicio del conjunto de datos. Cola de pedidos pendientes, inspección de partidas/fotos y reintento al reconectar. |

Las operaciones de Drive, WhatsApp, push e instalación son simulaciones locales. Los importes se calculan y los archivos descargables se generan en el navegador. Los datos se guardan por navegador y ubicación del archivo o vista previa. El selector de cámara y los permisos nativos dependen del navegador. La vista «Probar alta inicial» reinicia los datos ficticios tras una confirmación.
