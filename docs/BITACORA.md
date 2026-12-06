# Bitácora de Pedidos Personalizados

## 2026-12-06 · Candidata v3.70.25

- Base v3.70.24 en `d51770e`. Se elimina el espaciado residual del número de pedido y el posicionamiento absoluto del estado. El título y el estado móvil quedan alineados a la izquierda, con el bloque y los botones centrados en el mismo eje vertical. En escritorio se conserva la pastilla.
- Escritorio: botón de copiar PNG directamente al portapapeles, sin ventana ni aviso emergente. Un check verde durante 1,8 segundos confirma la copia; un aspa roja temporal señala un fallo. Móvil conserva Compartir.
- Se añade una comprobación geométrica del encabezado y de copia directa (éxito, error y restauración del icono) en la prueba de navegador existente. La captura PNG y Firebase permanecen intactos. El shell se refresca en `pedidos-v198`.

## 2026-12-06 · Candidata v3.70.24

- Base v3.70.23 en `b1256ed`. Compartir prepara en segundo plano una captura de `.pdb` con sus estilos y referencias. Se excluyen cabecera, historial, pie y controles interactivos.
- En móvil compatible se abre la hoja nativa. En escritorio hay acciones de compartir, copiar o guardar según el navegador. Si una preparación agota la activación, se puede volver a pulsar al terminar.
- La captura y la descarga se verifican en Chromium con datos ficticios. Web Share se simula y queda pendiente su validación física. [Ejemplos](../demo/v37024/)

## 2026-12-06 · Candidata v3.70.23

- Base publicada **v3.70.22** en `9f09f99`. El encabezado del detalle ofrece **Compartir pedido** en escritorio y móvil.
- El resumen PNG se genera al abrir la vista previa. Incluye las partidas ordenadas y los mismos importes del detalle. El teléfono y los campos administrativos quedan fuera. Las referencias son opcionales y están desactivadas al abrir el diálogo.
- Compartir y copiar dependen de la compatibilidad del navegador. Guardar PNG está disponible tras generar la vista previa. La descarga completa sigue disponible desde el detalle.
- El shell se actualiza en `pedidos-v198`. Las pruebas usan datos ficticios y Chromium con las APIs de compartir y portapapeles simuladas. Queda pendiente verificar la hoja de compartir en dispositivos físicos. [Capturas](../demo/v37023/)

## 2026-12-06 · Candidata v3.70.22

- Base publicada **v3.70.21** en `2525190`. Pedidos y las cuatro listas de Avisos comparten la preferencia local y el orden por fecha de registro. Los pedidos sin fecha válida quedan al final en los órdenes por antigüedad.
- **Más antiguos primero** es el valor inicial cuando falta una preferencia válida. Las selecciones previas se respetan, incluido **Orden habitual**, que conserva el orden propio de cada lista.
- El shell de la PWA se actualiza en `pedidos-v198`. La comprobación en dispositivos físicos queda pendiente.

## 2026-12-06 · Candidata v3.70.21

- Base publicada **v3.70.20** en `106ca72`. En Pedidos móvil, el botón de orden comparte fila con la búsqueda y abre un diálogo con las tres opciones. La marca de verificación indica la opción activa. Elegir una opción aplica el orden y cierra el diálogo. Cerrar conserva la preferencia.
- El selector de escritorio conserva su presentación. El shell de la PWA se actualiza en `pedidos-v198`. La comprobación en dispositivos físicos queda pendiente.

## 2026-12-06 · Candidata v3.70.20

- Base de trabajo `e1a32f0` de v3.70.19. La referencia oficial solicitada para la revisión conjunta es v3.70.12 (`993c844`). GitHub Pages ya sirve v3.70.19 y el PR #28 figura fusionado. [PR #28](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/28) · [Comparación conjunta desde v3.70.12](https://github.com/kdnaskrlos/Pedidos-Personalizados/compare/993c844...codex/v3.70.20-orden-avisos)
- Pedidos conserva el orden habitual por defecto y permite ordenar por `creadoEn` en ambos sentidos, con fechas inválidas o ausentes al final. La preferencia se guarda en el navegador y se aplica a filtros, tipos y búsquedas.
- Avisos solo monta secciones con pedidos. Si todas están vacías, muestra «No hay avisos pendientes». Los avisos administrativos de respaldo y revisión del equipo aparecen cuando corresponden, también en el estado vacío.
- La revisión del PR #30 integra `main` en `7c8e2cf` y conserva la papelera al inicio de las acciones del detalle.
- Se actualiza el shell de la PWA en `pedidos-v198`. La comprobación en dispositivos físicos queda pendiente.

## 2026-12-02 · Candidata v3.70.19

- Base publicada v3.70.12 restaurada en `993c844`. La ventana **¡Pedido listo!** queda más compacta y permite abrir WhatsApp, aplazar el aviso o registrarlo manualmente.
- El detalle de un pedido listo y pendiente de aviso tiene tres filas de acciones en móvil y escritorio. **Descargar** se muestra en escritorio y la papelera conserva sus permisos y su confirmación.
- El aviso manual reutiliza `marcarAvisado()` y el mecanismo de **Deshacer**. Espera la confirmación de Firestore y registra `avisado`, `avisadoEn` y `avisadoPor`. El pedido conserva el estado **Listo** y se clasifica en **Sin retirar**.
- La actualización del HTML reutiliza `pedidos-v198`. La candidata queda pendiente de revisión del propietario. [Guía del flujo](../GUIA.md#avisar-que-un-pedido-está-listo)
- Validación con `npm test`, `npm run test:emuladores` y `npm run test:navegador` en el proyecto ficticio `demo-pedidos-codex`. Chromium verifica las tres opciones, filas, descarga en escritorio, persistencia, deshacer, guardado pendiente, rechazo y reintento. El recorrido de actualización comprueba la reapertura offline, el borrador y la conversión HEIC. WhatsApp usa un destino interceptado y el móvil se prueba con un Pixel 7 emulado. Queda pendiente la comprobación en dispositivos físicos.
- La revisión del PR #28 permite volver atrás o cerrar la ventana mientras Firestore guarda el aviso. Tras cuatro segundos aparece **Aviso pendiente**. La escritura original sigue en la cola de Firestore y la misma pestaña conserva el estado pendiente incluso al recargar. La prueba suspende la conexión, comprueba la navegación y el bloqueo de un segundo aviso para ese pedido, y verifica el rechazo, el reintento y la confirmación al reconectar. [PR #28](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/28)

- La validación final amplía la prueba a un cierre completo de Chromium y un arranque sin red con el mismo perfil. El seguimiento del aviso pasa a almacenamiento persistente del navegador. **Reabrir** y **Entregado** esperan la resolución del aviso pendiente y se comprueba la sincronización de la escritura original.

## 2026-12-02 · Restauración de v3.70.12 preparada

- Por decisión del propietario, se recupera el código funcional de `1da18f0fba1e86aeb8965a539b3cc2e9a878efed` sobre el historial de v3.70.18. El worker usa `pedidos-v198` para reemplazar `pedidos-v197` en los dispositivos.
- Se conserva el historial y la documentación de v3.70.13 a v3.70.18. El cambio de código mantiene los módulos de persistencia y el backend existentes. Pendiente de autorización de fusión y publicación. [Validación de la restauración](restauracion-v3.70.12.md)

## 2026-12-02 · v3.70.18 publicada

- Recupera la carga directa del listado de v3.70.12 mediante la caché acotada actual. Retira el observador de intersección, la carga diferida nativa y la reserva de nodos de imagen. Las miniaturas nuevas vuelven a 240 px al 70 %. Caché PWA `pedidos-v197`. [Comparación visual y costes de la primera carga](miniaturas-v3.70.18.md)

## 2026-12-02 · v3.70.17 publicada

- Reproducidos los huecos en listados y calendario durante la animación al volver a miniaturas expulsadas. Se conserva un grupo limitado de nodos ya cargados y se amplía la capacidad de datos de miniaturas a partir de mediciones con 100 y 500 pedidos.
- La edición o retirada de una referencia invalida esa referencia, y el cambio de sesión o permisos descarta la caché completa. El diálogo de cambios del equipo conserva su DOM cuando el contenido es idéntico. Caché PWA `pedidos-v196`. [Auditoría](miniaturas-v3.70.17.md)

## 2026-12-02 · v3.70.16 publicada

- Reutiliza miniaturas disponibles antes de terminar el render y conserva la carga diferida de referencias nuevas. Los originales y las miniaturas tienen presupuestos independientes dentro de los mismos 8 MiB totales. Caché PWA `pedidos-v195`. [Causa y pruebas](miniaturas-v3.70.16.md)

## 2026-12-02 · v3.70.15 publicada

- El PR #23 se integró en `58b70e5`. GitHub Pages sirve v3.70.15 con caché `pedidos-v194`. [Sitio](https://kdnaskrlos.github.io/Pedidos-Personalizados/)

## Desarrollo de v3.70.15

### Revisión del PR #23

- Se retira el parseo anticipado de la copia de pedidos. La lectura y la deserialización se ejecutan una sola vez tras confirmar el UID. Se mantiene la escritura ociosa de copias de v3.70.14.
- Ajustes muestra las fases anteriores a Auth, restauración de sesión, lectura, deserialización, render y snapshots. Se conserva la versión v3.70.15 y se renueva el shell a `pedidos-v194` para actualizar instalaciones de pruebas del mismo PR.
- Diez rondas alternadas por escenario conservaron las mejoras en frío de los tres perfiles móviles. Con caché, las diferencias pareadas quedaron entre −11 y +7 ms. La demora offline del perfil de gama baja no se repitió frente al control de código idéntico. Queda pendiente medir en el teléfono. [Auditoría](rendimiento-v3.70.15.md#revisión-de-las-regresiones-de-reapertura)

### Primera revisión

- Auditoría de arranque con CPU y red limitadas, cinco repeticiones por escenario y datos ficticios. En móvil en frío, Auth empieza a restaurar la sesión mientras carga Firestore. Se aprovecha el tiempo ocioso para preparar la copia local y se reutilizan cálculos por fecha. Ajustes ofrece un diagnóstico copiable sin información de clientes. Caché `pedidos-v193`. [Auditoría](rendimiento-v3.70.15.md)
- Se formalizaron las responsabilidades de ChatGPT, Codex y el propietario. [AGENTS.md](../AGENTS.md)
- La comparación final completó 240 aperturas por versión y una repetición dirigida de tres casos. La mejora se concentra en el arranque móvil en frío. Las diferencias de reapertura y escritorio requieren comprobación física. [PR #23](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/23)

## 2026-12-02 · v3.70.14 publicada

- Base v3.70.13 publicada, PR #21 fusionado. Revisión estática de arranque: se mantiene la carga diferida y la verificación de cuenta; no se atribuye la lentitud física a una causa sin medirla.
- Compresión de nuevas referencias y ediciones: lado mayor 1200 px, WebP .72 o JPEG .75, objetivo de 200.000 caracteres Base64 (~150 kB binarios), miniaturas 240 px al .60. Conserva HEIC, historial, permisos y límite de seguridad; no migra fotos existentes.
- Evita precargar dos veces el mismo HTML, conserva el decodificador HEIC offline y actualiza la caché a `pedidos-v192`. GitHub Pages sirve v3.70.14 desde `687c3a139700beeed191f51c8d6c2a7cb35d2573`. [Auditoría](rendimiento-v3.70.14.md)

## 2026-12-01 · Candidata v3.70.13

- Base oficial v3.70.12 (`1da18f0`). El arranque usa Plus Jakarta Sans local sin esperar su descarga, procesa cambios de pedidos de forma incremental y difiere escrituras de copias idénticas.
- Las miniaturas se cargan cerca del área visible. El visor prioriza la referencia seleccionada y las vecinas, limita las lecturas concurrentes y expulsa las entradas menos recientes. Edición y descarga usan el original disponible.
- Caché `pedidos-v191`. Se mantienen la cola offline y el diagnóstico de notificaciones. Candidata pendiente de aprobación y validación física. [Mediciones, decisiones y protocolo](rendimiento-v3.70.13.md)
- PR #21 en borrador. Comparación de tres repeticiones por escenario, de 100 a 5.000 pedidos. La candidata completó los tres recorridos de escritorio con 5.000 pedidos, frente a uno en la base. [PR #21](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/21)

## 2026-12-01 · Candidata v3.70.12
- Revisión adicional del PR #20: un registro ausente se diagnostica sin restaurar la autorización. La suscripción al perfil se reintenta automáticamente ante errores transitorios.

- Base oficial `149eb435`. Reproducidos tres fallos del interruptor al observar permisos temporales, restaurar una sesión sin cuenta y recibir una lectura fallida por BroadcastChannel.
- La recuperación mantiene el ID y la baja manual. Ajustes y Mi cuenta incluyen historial local copiable sin información sensible. Caché `pedidos-v190`. La prueba física y la publicación quedan pendientes. [Auditoría](notificaciones-push.md)

## 2026-11-29 · Candidata v3.70.11

- PNG: coloca «c/u» a la izquierda del precio unitario en el mismo renglón, ajustando el tamaño del importe al espacio disponible. Conserva el subtotal y la ocultación para una unidad. Separadores de talla de 1 px en gris (#9ca3af en modo claro y PNG, #6b7280 en modo oscuro). Regresión de posición, color y caché `pedidos-v189`. Base publicada v3.70.10 (`b5a66a3`).
- El propietario confirma escritorio push operativo y desactivación espontánea del interruptor móvil, sin desencadenante identificado. Investigación pausada; no se cambia Firebase ni el sistema push. Publicación pendiente de CI y aprobación.

## 2026-11-28 · Candidata v3.70.10

- Corrección aislada de Avisar/Recordar por WhatsApp: se elimina el anexo automático del resumen si la plantilla no contiene `{resumen}`. Se conservan las variables explícitas, los textos personalizados y el flujo de mensajes largos. Se añade regresión en la función real y se actualiza la caché a `pedidos-v188`.
- Base `main` v3.70.9 (`4d50f692`), que ya incluye c/u y separadores. No se modifica Firebase ni el código push. El `AbortError` de FCM en escritorio continúa pendiente para una iteración posterior. Publicación pendiente de CI y aprobación.

## 2026-11-28 · Candidata v3.70.8

- Se reprodujo la actualización de v3.70.6 a v3.70.7 en escritorio con Cache Storage, IndexedDB y el worker reales. Un fallo FCM simulado dejó el registro pendiente. Se añadió recuperación con el mismo ID, comprobación del worker y diagnóstico estricto por etapa.
- La causa concreta del PC físico sigue pendiente. Candidata en borrador, sin cambios en Firebase de producción. [Investigación](notificaciones-push.md)

## 2026-11-28 · Auditoría del PR #15

- Se reprodujeron una activación falsa al iniciar sin conexión y una baja manual ignorada durante la renovación. Se añadió estado pendiente, persistencia en IndexedDB, coordinación de operaciones y cierre seguro ante un perfil no verificable.
- Se añadieron regresiones simuladas y una prueba de actualización PWA con IndexedDB en Chromium. Quedan pendientes pruebas con Android, iOS y FCM reales. [PR #15](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/15)

## 2026-11-28 · Candidata v3.70.7

- Se reprodujo la pérdida de vinculación local al faltar el registro en Firestore y se añadió reconciliación automática con el mismo ID. Las pruebas de ciclo de vida y FCM son simuladas. [Investigación](notificaciones-push.md)
- Base oficial `d676719`. Entrega en borrador para revisión, pendiente de pruebas en dispositivos físicos y autorización de publicación.

## 2026-11-28 · Entrega v3.70.6

- Se aprobó el diseño y la publicación tras CI en verde. La última revisión oculta «Unidad» en las partidas de una pieza del detalle y del PNG, y conserva el subtotal.
- Se renovaron las capturas y los dos PNG ficticios. La entrega usa la caché `pedidos-v183` y GitHub Pages desde `main`. [PR #14](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/14)

## 2026-11-28 · Candidata v3.70.6

- Se retomó `main` en `f14b9fb` (v3.70.5) y se prepararon los ocho cambios visuales y la actualización de caché en `codex/issue-13-v3.70.6`. [Issue #13](https://github.com/kdnaskrlos/Pedidos-Personalizados/issues/13)
- Se agregaron regresiones de tallas, paginación, precios históricos, búsqueda y visor. La galería contiene capturas de Chromium y dos PNG con datos ficticios. [Galería](../demo/v3706/index.html)
- Pasaron 27 pruebas unitarias, 18 en el emulador de Firestore y 5 de navegador en Chromium. La entrega queda en borrador hasta la revisión visual y la aprobación del propietario. [PR #14](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/14)

## Base v3.70.5

- El PR #12 incorporó validación de pagos de pedidos grandes por lotes. El PR #11 incorporó notificaciones push por cuenta y dispositivo. [PR #12](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/12) · [PR #11](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/11)
