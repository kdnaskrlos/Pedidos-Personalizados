# Pruebas y mediciones de v3.70.19

Base `6ff7ccd706ab390baceca66481f632727352804e`. Se usó Chromium 156.0.8078.79, Playwright, Node 24, Java 21 y emuladores locales Auth y Firestore con proyecto `demo-pedidos-codex`. El servidor de prueba del repositorio sirvió el HTML de esta revisión y sustituyó únicamente la configuración y las conexiones de Firebase por recursos locales. Se bloqueó el envío a WhatsApp.

| Comprobación | Resultado |
|---|---|
| `npm test` | 54 de 54. |
| `tests/firestore.test.mjs`, emulador local | 18 de 18. |
| `tests/navegador.test.mjs`, suite completa | 6 aprobadas, 1 fallida y 1 cancelada por tiempo. Pasaron la demo independiente, la vista de notificaciones, pedidos de 10 a 100 partidas, búsqueda/detalle/visor/PNG, persistencia PWA con IndexedDB y recuperación simulada de un rechazo de FCM. |
| Aviso manual, repetición aislada | Aprobó en 94 s. Verificó marcado, desconexión prolongada, reapertura del perfil, recuperación y deshacer. Había agotado los 120 s en la suite concurrente. El proceso de pruebas salió con código 0 en la repetición. Firebase Tools emitió un error genérico después de cerrar sus emuladores. |
| Actualización desde v3.70.12 | En la suite completa se conservó el borrador y se vio la cola, pero esta seguía visible pasado el límite de 12 s al reconectar varios contextos. Punto de espera en `tests/navegador.test.mjs:737`. La repetición aislada del test original aprobó en 87 s, incluida sincronización, recuperación del borrador y detalle. El proceso de pruebas salió con código 0 antes del mensaje genérico de cierre de Firebase Tools. |
| Matriz Chromium | 143 capturas de la matriz principal y las pruebas de formularios, archivadas mediante láminas representativas y datos por vista. Sin errores JavaScript en las páginas de esas dos ejecuciones. La lista mantuvo `scrollWidth = 320` a 320 px en ambos temas. Se comprobaron también cambio y persistencia de tema en escritorio. |
| Impeccable | `engine-probe` confirmó 0.1.5. `context --target index.html` reconoció el archivo. El detector CLI devolvió un aviso. El detector de navegador se ejecutó en cinco vistas. |

## Rendimiento local

La muestra de cuatro contextos nuevos registró **340 264 bytes decodificados** para el HTML servido por el banco y **689 139 bytes** para los módulos iniciales de Firebase. El FCP medido fue de **6,2 a 8,7 s** mientras se ejecutaban otras pruebas en el mismo entorno. Estos tiempos incluyen carga del laboratorio y variación por concurrencia. No sirven para estimar la mediana de producción ni el efecto del tema. [Datos por contexto](evidencias/rendimiento-local.json)

La prueba de pedidos grandes completó alta y edición de 10, 30, 50 y 100 partidas en ambos perfiles. En el caso de 100 partidas, la acción medida de duplicación consumió **1.085 ms** en el perfil PC y **292 ms** en el móvil emulado. Las ejecuciones fueron secuenciales dentro de esa prueba y coexistieron con otros procesos. El cliente móvil emulado usa el mismo host físico.

El banco de rendimiento sintético `scripts/medir-rendimiento.mjs` no produjo una muestra utilizable. La espera del arranque excedió 25 s repetidamente y se detuvo el banco. Se conservó como fuente de medición la sesión de Chromium con emuladores y la prueba de pedidos grandes.

## Reproducciones clave

1. **WhatsApp bloqueado.** Crear y marcar listo un pedido ficticio, bloquear tráfico no local en Chromium, pulsar «Avisar por WhatsApp» y volver al detalle. Se observó una navegación WhatsApp bloqueada, el estado «Sin retirar» y la entrada «Cliente avisado».
2. **Borrador.** Completar parcialmente Cliente, esperar escritura local y recargar. Abrir Nuevo pedido y pulsar «Cancelar» en «¿Continuar pedido?». La entrada local desapareció y el siguiente intento perdió la opción de recuperación.
3. **Foco.** Abrir Nuevo pedido con Enter. El foco queda detrás del selector y Tab avanza a Avisos del fondo. Escape deja abierto el selector. El calendario de fecha aporta un ejemplo de diálogo identificado.
4. **Prendas.** Introducir cantidad 2 por teclado y salir del campo. Al lado del 2 sigue el botón con atributo de eliminación.
5. **Tema y contraste.** En móvil oscuro, abrir un detalle con fecha y servicios. axe mide 1,30:1 en «Fecha de entrega» y 1,53:1 en etiquetas de servicios. El contador tiene 2,76:1. Ver [datos de axe y geometría](evidencias/axe-y-geometria.json).
