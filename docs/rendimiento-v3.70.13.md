# Auditoría de rendimiento de v3.70.13

Base oficial v3.70.12 en `1da18f0fba1e86aeb8965a539b3cc2e9a878efed`. Candidata v3.70.13 con caché `pedidos-v191`.

## Hallazgos y decisiones

| Área | Hallazgo en v3.70.12 | Cambio en v3.70.13 |
|---|---|---|
| Primera presentación | El HTML podía quedar oculto mientras esperaba las fuentes, con plazos de 1.200 y 2.500 ms. | Plus Jakarta Sans variable en WOFF2 local con licencia OFL, precarga latina y `font-display: swap`. Desaparece la barrera de tipografía. El plazo de 2.500 ms de reintento de datos y el de 1.200 ms de conciliación de escrituras tienen propósitos independientes. |
| Sesión y recursos | Se leía la copia de arranque incluso si Auth confirmaba que no había usuario. Se probaba WebP al ejecutar el módulo. | Se lee la copia al recibir un UID y se verifica su pertenencia antes de mostrarla. Se conserva la comprobación de perfil activo y permisos. WebP se detecta al codificar la primera foto. |
| Firestore | Cada snapshot de pedidos reconstruía todas las subconsultas. Las entregas de metadatos podían iniciar la misma alineación de contadores. | Primer snapshot aceptado completo y después `docChanges()`. Se conservan las consultas y el orden de precedencia, incluida una baja en una sola subconsulta que todavía coincide con otra. Los cambios de código o tipo se evalúan al confirmar el snapshot, y se comprueba la alineación al reconectar. La importación explícita comprueba sus límites en una transacción. |
| Renderizado | Resumen, avisos y pestañas repetían filtros, cálculos y ordenamientos sobre la misma colección. | Se reutilizan resultados mientras coincidan colección, ajustes y minuto. Pedidos filtra una vez por tipo y omite reconstrucciones por metadatos sin cambios visibles. |
| Navegación rápida | Durante la última pasada, cerrar y abrir un visor antes de completar el retroceso del historial llegó a sacar la página de su contexto. | Las nuevas entradas se registran después de `popstate`. Una regresión controla el orden de apertura, retroceso y cierre. |
| Copia local | Se serializaba de nuevo al pintar aun con los mismos datos. | Se evita guardar estados iguales por referencia y se programa la escritura en tiempo ocioso. La copia sigue usando el formato anterior con alternativa compacta ante cuota. La persistencia de Firestore en IndexedDB, los borradores, la cola y las fotografías locales conservan su propio almacenamiento. |
| Miniaturas | La vista recorría y solicitaba todas las referencias de una vez. El detalle descargaba originales. | IntersectionObserver con margen de 160 px en listas, calendario, avisos, detalle y edición. Una miniatura inexistente permite intentar el original sujeto a sus permisos y se recuerda 60 s. |
| Visor y memoria | La apertura esperaba todas las imágenes y la caché en memoria no tenía límite. | Apertura inmediata, miniatura provisional disponible, original seleccionado primero y precarga de anterior y siguiente. LRU de 256 entradas y 8 MiB estimados en cadenas, deduplicación y hasta cuatro lecturas concurrentes, con dos plazas reservadas para el visor. Cambiar de pedido o de sesión invalida las solicitudes obsoletas de la interfaz. |
| Codificación | Canvas devolvía Base64 de forma síncrona después del escalado. | Se usa `toBlob` y FileReader con alternativa de compatibilidad. Se preservan las dimensiones, calidades, orientación, límites de la codificación, almacenamiento y conversión HEIC en su worker. |
| PWA | Las peticiones del shell repetían trabajo de red tras acertar en la caché. Los módulos podían reemplazarse uno por uno. | El worker usa los archivos precargados de una versión. La actualización instala el conjunto, conserva el control de recarga durante el trabajo y registra el cambio en el historial push. |

Se revisaron las suscripciones de anuncios, equipo, ajustes, respaldos y estado global. Cada una tiene un uso distinto. Las reglas, los índices, las funciones, las consultas por permisos y el protocolo push se conservan. Se conserva el acceso simultáneo al historial, calendario, estadísticas y búsquedas. Paginar Firestore exigiría revisar esos consumidores y el presupuesto de lecturas. Una caché materializada adicional en IndexedDB duplicaría la persistencia del SDK y requeriría su propio control de permisos y migración.

En listas de al menos 1.000 pedidos, `content-visibility` difiere el dibujo de tarjetas fuera de pantalla en navegadores compatibles. Las tarjetas siguen en el DOM para búsqueda y foco. La altura intrínseca estimada es de 71 px. El decodificador HEIC de 2 MiB sigue en la precarga para permitir su primer uso sin conexión. El dibujo de Canvas sigue en el hilo principal y la codificación usa la API asíncrona cuando está disponible. Migrar a binario reduciría el crecimiento de Base64, aproximadamente 33 % antes de JSON, y exigiría una estrategia de permisos, funcionamiento offline y migración de fotografías.

El límite de caché cubre las cadenas retenidas por el módulo. El navegador gestiona los píxeles decodificados y las miniaturas presentes en la pantalla. Las solicitudes que aún están en cola se descartan al cerrar o alejarse de una referencia. Una lectura ya iniciada puede terminar en el SDK y su resultado se ignora cuando la vista o la sesión dejan de autorizarlo.

## Mediciones

Tres repeticiones por versión, perfil y volumen, con una apertura en frío y una reapertura por repetición. Se midió el commit candidato `21fcf47`; la corrección posterior de historial actúa al cerrar ventanas, fuera de este recorrido. Chromium 156.0.8078.79, Node 24.22.3, Linux x86_64 con cuota de dos CPU y 8 GiB. La reapertura se simula recargando con el mismo contexto, worker activo y copia local del mismo UID. PC usa 1.440 × 900. Móvil usa el perfil Pixel 7 de Playwright en la misma máquina.

El HTML, los fotogramas, la memoria JS, el servidor HTTP local, Cache Storage y el worker son reales. Auth, Firestore y las referencias tienen respuestas simuladas. El plazo de cada callback de Auth y de snapshot es 20 ms en PC y 180 ms en móvil. Las fotos demoran 40 ms y 300 ms, respectivamente. Las referencias miden 240 o 1.600 px de ancho, con cadenas de unos 3,5 y 80 kB. La antigua hoja de Google Fonts simula 350 y 1.250 ms. Las solicitudes externas se bloquean. El móvil simulado comparte la CPU del PC y representa una conexión y pantalla de prueba.

```bash
git worktree add --detach /tmp/pedidos-v37012 1da18f0fba1e86aeb8965a539b3cc2e9a878efed
node scripts/medir-rendimiento.mjs /tmp/pedidos-v37012 > /tmp/medicion-v37012.json
node scripts/medir-rendimiento.mjs . > /tmp/medicion-v37013.json
```

La columna de interfaz marca el primer fotograma con la aplicación visible. Inicio marca el momento en que la interfaz está visible y el primer snapshot autorizado de pedidos ya llegó. La sincronización se mide desde la navegación hasta ese snapshot. Auth marca la restauración de la sesión ficticia. El tiempo del visor mide la presentación del diálogo, y el del original mide cuándo se puede ver la imagen de 1.600 px desde el mismo clic. La siguiente referencia admite miniatura u original. El p90 se interpola entre las tres muestras y es orientativo.

Los contadores HTTP son solicitudes y KiB de respuesta local hasta cada hito. En frío, parte de la instalación puede terminar después del hito. El conjunto completo precargado pasa de 2.835.467 a 2.915.195 bytes sin comprimir, con las fuentes WOFF2, el nuevo módulo y las dos rutas del HTML. La reapertura se mide tras controlar la página con el worker. Su memoria es el heap JS, sin píxeles decodificados. Las lecturas y escrituras cuentan llamadas puntuales al SDK simulado. Las suscripciones y la carga inicial de documentos están fuera de ese contador. Se observaron siete escuchas en cada escenario, dos lecturas del contador al iniciar y cero escrituras remotas en este recorrido de solo lectura. El rendimiento real y los costes de Firestore requieren mediciones de campo.

### Arranque, en milisegundos

| Perfil y pedidos | Interfaz en frío | Inicio en frío | Interfaz al reabrir | Inicio al reabrir | Inicio al reabrir p90 | Auth al reabrir | Sincronización en frío / al reabrir |
|---|---:|---:|---:|---:|---:|---:|---:|
| PC, 100 | 518 → 431 (-17 %) | 523 → 438 (-16 %) | 493 → 118 (-76 %) | 494 → 122 (-75 %) | 636 → 129 | 158 → 87 | 371 → 426 / 180 → 108 |
| PC, 500 | 505 → 338 (-33 %) | 508 → 373 (-27 %) | 428 → 101 (-76 %) | 431 → 119 (-72 %) | 434 → 137 | 116 → 77 | 388 → 336 / 137 → 98 |
| PC, 1.000 | 528 → 346 (-34 %) | 537 → 402 (-25 %) | 426 → 116 (-73 %) | 428 → 125 (-71 %) | 434 → 127 | 101 → 84 | 318 → 344 / 137 → 107 |
| PC, 5.000 | 494 → 299 (-39 %) | 499 → 363 (-27 %) | 439 → 138 (-69 %) | 440 → 160 (-64 %) | 461 → 174 | 140 → 107 | 407 → 301 / 171 → 138 |
| Móvil simulado, 100 | 1376 → 611 (-56 %) | 1378 → 786 (-43 %) | 1324 → 253 (-81 %) | 1326 → 424 (-68 %) | 1339 → 436 | 267 → 228 | 781 → 763 / 448 → 409 |
| Móvil simulado, 500 | 1374 → 627 (-54 %) | 1376 → 785 (-43 %) | 1322 → 267 (-80 %) | 1324 → 439 (-67 %) | 1338 → 442 | 258 → 242 | 745 → 776 / 439 → 423 |
| Móvil simulado, 1.000 | 1372 → 608 (-56 %) | 1373 → 779 (-43 %) | 1324 → 270 (-80 %) | 1326 → 437 (-67 %) | 1329 → 441 | 257 → 247 | 766 → 764 / 439 → 429 |
| Móvil simulado, 5.000 | 1377 → 594 (-57 %) | 1379 → 780 (-43 %) | 1341 → 284 (-79 %) | 1344 → 470 (-65 %) | 1354 → 472 | 273 → 261 | 725 → 750 / 455 → 446 |

### Navegación con caché, en milisegundos

| Perfil y pedidos | Lista | Detalle | Visor visible | Original visible | Siguiente referencia | Recorridos completos |
|---|---:|---:|---:|---:|---:|---:|
| PC, 100 | 43 → 54 (+26 %) | 73 → 61 (-17 %) | 33 → 24 (-27 %) | 37 → 90 | 7 → 20 | 3/3 → 3/3 |
| PC, 500 | 287 → 251 (-13 %) | 296 → 225 (-24 %) | 17 → 19 (+11 %) | 25 → 73 | 5 → 5 | 3/3 → 3/3 |
| PC, 1.000 | 981 → 98 (-90 %) | 967 → 96 (-90 %) | 36 → 24 (-36 %) | 40 → 94 | 5 → 6 | 3/3 → 3/3 |
| PC, 5.000 | 23340 → 742 | 1460 → 474 | 91 → 73 | 105 → 94 | 8 → 29 | 1/3 → 3/3 |
| Móvil simulado, 100 | 38 → 35 (-8 %) | 43 → 38 (-12 %) | 289 → 11 (-96 %) | 292 → 317 | 9 → 4 | 3/3 → 3/3 |
| Móvil simulado, 500 | 133 → 104 (-22 %) | 58 → 49 (-16 %) | 301 → 19 (-94 %) | 304 → 325 | 4 → 5 | 3/3 → 3/3 |
| Móvil simulado, 1.000 | 221 → 70 (-68 %) | 62 → 50 (-19 %) | 339 → 28 (-92 %) | 341 → 323 | 4 → 5 | 3/3 → 3/3 |
| Móvil simulado, 5.000 | 1415 → 372 (-74 %) | 563 → 134 (-76 %) | 297 → 87 (-71 %) | 301 → 331 | 8 → 24 | 3/3 → 3/3 |

### Tráfico, memoria y escrituras

| Perfil y pedidos | HTTP en frío | HTTP al reabrir | Fotos MiB | Lecturas / escrituras | Memoria JS MiB | Renderizados | Escrituras locales |
|---|---:|---:|---:|---:|---:|---:|---:|
| PC, 100 | 46 → 33 / 3178 → 1157 | 20 → 3 / 402 → 8 | 0,80 → 0,17 (-78 %) | 108 → 13 / 0 → 0 | 6,7 → 6,0 | 3 → 3 | 0 → 0 |
| PC, 500 | 40 → 29 / 3134 → 1124 | 20 → 3 / 402 → 8 | 1,81 → 0,17 (-90 %) | 408 → 13 / 0 → 0 | 7,7 → 6,8 | 4 → 3 | 0 → 0 |
| PC, 1.000 | 46 → 29 / 3178 → 1124 | 20 → 3 / 402 → 8 | 1,81 → 0,17 (-91 %) | 408 → 11 / 0 → 0 | 10,0 → 8,3 | 4 → 3 | 1 → 0 |
| PC, 5.000 | 46 → 36 / 3178 → 1178 | 20 → 3 / 402 → 8 | 1,81 → 0,18 | 408 → 14 / 0 → 0 | 18,7 → 18,8 | 4 → 4 | 1 → 0 |
| Móvil simulado, 100 | 46 → 52 / 3178 → 3295 | 20 → 3 / 402 → 8 | 0,80 → 0,16 (-80 %) | 108 → 9 / 0 → 0 | 6,0 → 6,1 | 4 → 3 | 0 → 0 |
| Móvil simulado, 500 | 46 → 52 / 3178 → 3295 | 20 → 3 / 402 → 8 | 1,81 → 0,16 (-91 %) | 408 → 9 / 0 → 0 | 8,1 → 6,9 | 4 → 3 | 0 → 0 |
| Móvil simulado, 1.000 | 46 → 52 / 3178 → 3295 | 20 → 3 / 402 → 8 | 1,81 → 0,16 (-91 %) | 408 → 9 / 0 → 0 | 10,5 → 8,4 | 3 → 4 | 0 → 0 |
| Móvil simulado, 5.000 | 46 → 52 / 3178 → 3295 | 22 → 3 / 410 → 8 | 1,81 → 0,16 (-91 %) | 408 → 9 / 0 → 0 | 23,5 → 18,8 | 5 → 4 | 1 → 0 |

Los pares muestran base → candidata. Los porcentajes se basan en medianas de tres repeticiones por versión. En PC con 5.000 pedidos, la base completó un recorrido. Otra repetición alcanzó la lista y agotó la espera del detalle, y la tercera agotó la espera de la lista. Las celdas que dependen de recorridos completos usan una muestra de la base en ese caso. La candidata completó los tres recorridos.

En las ocho combinaciones mejoraron el arranque en frío y la reapertura. El visor apareció entre 71 % y 96 % antes con el perfil móvil. Las lecturas puntuales simuladas de ese recorrido bajaron de 108–408 a 9, incluidas las dos del contador. En listas de 1.000 pedidos el cambio de pantalla en PC pasó de 981 a 98 ms. Con 5.000 en móvil pasó de 1.415 a 372 ms y el heap de 23,5 a 18,8 MiB.

En escritorio con 100 a 1.000 pedidos, el original se hizo visible entre 48 y 54 ms más tarde tras pulsar el visor. En la base, la descarga empezaba al abrir el detalle e incluía todas las referencias. En la candidata, la selección se prioriza al abrir el visor. Los 100 pedidos de escritorio también registraron 11 ms más al abrir la lista. En el perfil móvil, la reserva para fotos próximas dejó el avance casi inmediato en tres volúmenes y pasó de 8 a 24 ms con 5.000 pedidos. Son diferencias del recorrido controlado y forman parte de la comprobación física.

La muestra interactiva no fuerza el guardado de la copia local ni pulsa acciones de escritura de Firestore. Una regresión con reloj controlado verificó un solo guardado tras 100 solicitudes iguales, ninguno ante otras 100 iguales y cancelación de un guardado pendiente al cambiar de cuenta. Para estimar el efecto en una jornada real quedan por medir lecturas de facturación, CPU y memoria de imágenes decodificadas en dispositivos físicos.

## Pruebas automatizadas

- 61 pruebas unitarias, incluidas reconciliación push y permisos, snapshots parciales y confirmación de metadatos, copia de arranque, sesión larga, generaciones de caché, prioridad y liberación de referencias, y navegación durante un retroceso del historial.
- 18 pruebas de reglas y transacciones en los emuladores de Auth y Firestore, y verificación de la entrada de Cloud Functions con el proyecto `demo-pedidos-codex`.
- Ocho pruebas de Chromium con escritorio y perfil móvil, incluidas sesión y suspensión simulada, pérdida y recuperación de Internet, pedidos offline y borradores, roles, aislamiento y revocación, numeración, pagos, pedidos de 100 partidas, PNG, recorte, HEIC y actualización PWA con IndexedDB. La prueba del visor comprueba miniatura provisional, resolución de 1.600/240 px, cambios rápidos, cierre y reconexión. FCM y determinados eventos de ciclo de vida se simularon. [PR y GitHub Actions](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/21/checks)
- Dos ejecuciones remotas quedaron en la instalación de Chromium antes de las pruebas de navegador. El workflow aprovecha Google Chrome preinstalado en el runner de GitHub y conserva la instalación de Playwright como alternativa en runners sin ese ejecutable.

## Validación física antes de publicar

1. Servir la base y la candidata con HTTPS en un origen de pruebas, conectadas a un proyecto de pruebas y con datos ficticios. Instalar la base en Chrome o Edge de escritorio, Chrome en Android y Safari en iOS como app de inicio. Entrar con una cuenta de prueba por dispositivo y habilitar avisos.
2. Abrir la base recién instalada y reabrirla con caché. Repetir con conexión limitada y anotar cuánto tarda la primera interacción. Comprobar tipografía, listas, calendario, filtros y regreso a la posición anterior. Repetir con la candidata y registrar modelo físico, SO y navegador.
3. Crear un pedido y un borrador con fotos sin red. Cerrar y reabrir la PWA, suspenderla, recuperar la conexión y comprobar que el pedido se sincroniza una sola vez. Revisar pagos, saldo, numeración y conservación del borrador.
4. En el mismo origen, servir la candidata mientras hay una edición abierta. Comprobar que la recarga espera una oportunidad segura y que la versión pasa a v3.70.13 y la caché a `pedidos-v191`. Verificar una reapertura sin red y que las operaciones y sesiones locales siguen disponibles.
5. Abrir pedidos sin fotos, con una foto histórica sin miniatura y con seis fotos, incluidas HEIC. Desplazarse, cambiar referencias con rapidez, cerrar durante una descarga y volver a abrir. Verificar encuadre, gestos, zoom, recorte, giro, descarga individual, PNG y conservación de la imagen completa. Repetir después de cambiar de cuenta o revocar acceso al pedido de prueba.
6. Confirmar en Ajustes o Mi cuenta que la intención de notificaciones y el diagnóstico sobreviven a la actualización. Probar un aviso real en ambos dispositivos del entorno de pruebas, suspender, bloquear, reiniciar y recuperar la conexión. Verificar que apagar en un equipo no apaga el otro y que cerrar sesión impide entregas de la cuenta anterior. Comparar el historial local sin copiar identificadores, tokens ni información de clientes. [Protocolo push](notificaciones-push.md)
