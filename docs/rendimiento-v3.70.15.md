# Auditoría del arranque móvil de v3.70.15

Base oficial v3.70.14, commit `687c3a139700beeed191f51c8d6c2a7cb35d2573`, caché `pedidos-v192`. La candidata usa `pedidos-v193`.

## Cuellos de botella y decisiones

1. **Módulos y restauración de Auth.** La ejecución de la aplicación comienza cuando se carga el grafo JavaScript, con imports de Firebase Auth y Firestore. Después, Auth entrega el estado de sesión. El HTML ya muestra un indicador de carga. El tiempo de «módulos listos» incluye la navegación, la descarga y la evaluación, mientras que Auth se mide desde ese punto hasta su callback. Se conserva el consentimiento, la persistencia del SDK y la validación del perfil. El banco simula ambos SDK y no puede medir su coste interno real ni el tiempo de Auth del teléfono.
2. **Copia local de arranque.** La versión oficial deserializa todo `cs-arranque` después del callback de Auth. En el piloto de 5.000 pedidos, solo el parseo ocupó entre 32 y 44 ms con CPU ×3. La candidata aprovecha el tiempo ocioso durante Auth si el navegador lo permite. Solo consume la copia si el valor de almacenamiento sigue vigente y pertenece al UID que Auth acaba de restaurar. Si el trabajo adelantado no ocurre, el almacenamiento falla o cambia entre pestañas, se conserva la lectura normal. Se mantiene el mismo formato y la única clave persistente.
3. **Trabajo de Firestore en la primera pantalla.** Hay siete escuchas en el escenario de administración. La verificación del perfil sigue comenzando inmediatamente. Con una copia autorizada se da un fotograma al Resumen para pintar y después empiezan las escuchas de datos y la lectura de la cola, con un plazo de respaldo de 120 ms para pestañas suspendidas. Un cambio de cuenta, de generación o de perfil deja sin efecto el trabajo pendiente. El primer conjunto de resultados revoca referencias que ya no están disponibles en la vista. Se mantienen los filtros de Firestore y el comportamiento incremental de snapshots posteriores.
4. **Cálculo y renderizado.** El Resumen recorre los pedidos y vuelve a convertir la misma fecha cuando se repite en varios. Cada cálculo reutiliza el día de referencia y el resultado por fecha, con los mismos límites de entrega y retiro. El banco separa llamadas a render, actualizaciones reales del DOM y tareas de al menos 50 ms.
5. **PWA y HEIC.** El decodificador suma 2.043.959 bytes en disco y aproximadamente 718 kB servido con gzip en el banco. Durante la primera instalación comparte red con el shell. La instalación sigue completando su copia antes de activar la caché. La reapertura medida desde una caché instalada no vuelve a solicitarlo. La mejora no cambia la disponibilidad HEIC desde la primera apertura offline. El render y los recursos de edición mantienen la compresión oficial de v3.70.14.

El diagnóstico de Ajustes reúne marcas en memoria desde el inicio de la navegación. Copia la versión, el estado de conexión al consultar y los tiempos de módulos, sesión, copia, controles y snapshots cuando existen. Su informe excluye identificadores, tokens, nombres, pedidos y URL. La copia la inicia el usuario. El módulo de notificaciones sigue con su propio diagnóstico.

## Comparación reproducible

```bash
git worktree add --detach /tmp/pedidos-v37014 687c3a139700beeed191f51c8d6c2a7cb35d2573
node scripts/medir-rendimiento.mjs /tmp/pedidos-v37014 > /tmp/medicion-v37014.json
node scripts/medir-rendimiento.mjs . > /tmp/medicion-v37015.json
```

Entorno Linux x86_64, Node 24.22.3 y Chromium 156.0.8078.79. Cada perfil combina CPU de Chrome DevTools Protocol y red HTTP local con latencia y ancho de banda compartidos, incluido el service worker. Se hicieron cinco repeticiones por versión, perfil y volumen. Cada repetición contiene una navegación fría, una recarga con caché activa y una recarga con red desconectada. La copia local se prepara antes de la reapertura para representar una sesión ya guardada. Los SDK de Auth y Firestore devuelven datos sintéticos desde un servidor local. Las latencias simuladas de sus callbacks son independientes de la transferencia HTTP del shell.

| Perfil | CPU | Latencia HTTP | Bajada | Auth / datos simulados |
|---|---:|---:|---:|---:|
| Escritorio | ×1 | 12 ms | 30 Mbit/s | 25 / 30 ms |
| Gama media simulada | ×3 | 65 ms | 8 Mbit/s | 125 / 170 ms |
| Gama baja simulada | ×6 | 95 ms | 4 Mbit/s | 220 / 290 ms |
| Móvil con red lenta | ×4 | 220 ms | 1,8 Mbit/s | 260 / 420 ms |

«Interfaz» es el primer fotograma que encuentra el Resumen. «Interacción» exige abrir el calendario mediante el control real y comprobar que el diálogo existe. Las solicitudes y los bytes son de los recursos HTTP locales, con gzip cuando corresponde. La fila en frío incluye la instalación hasta que el worker controla la página. Los datos de Firestore son sintéticos y sus bytes de producción quedan fuera. El heap JS es una muestra al cerrar la observación, depende de la recolección de basura y excluye memoria nativa. Los tiempos se miden desde el inicio de cada navegación.

## Pruebas y limitaciones

El proyecto usa los emuladores `demo-pedidos-codex`. La batería de navegador cubre los SDK reales con emuladores, dos cuentas, restauración de sesión, cola y borradores offline, pagos, roles, HEIC offline y transición de caché preservando IndexedDB y el diagnóstico push. El banco de tiempos usa Chrome en laboratorio y una configuración sintética de CPU, latencia y red. La experiencia en el teléfono del propietario y la entrega FCM física siguen pendientes.

## Protocolo en el teléfono

1. Abrir la versión oficial en el mismo teléfono, cuenta y red. Cronometrar desde el icono hasta que aparece el Resumen y hasta que el calendario responde. Repetir cinco veces con la PWA cerrada entre intentos. Repetir con conexión lenta y con modo avión tras una apertura en línea.
2. Repetir en la candidata servida por HTTPS en un origen de pruebas, con datos ficticios. En Ajustes, abrir **Diagnóstico de arranque** y pulsar **Copiar diagnóstico** tras cada intento. Anotar dispositivo, sistema, tipo de red y modalidad de apertura por separado.
3. Abrir una foto HEIC guardada y crear un borrador offline. Reabrir la app y reconectar. Comprobar el borrador, los pedidos pendientes, el calendario y que los avisos conservan su estado.
4. Comparar medianas del Resumen y la primera interacción. Si sigue habiendo lentitud, usar las marcas para localizar el tramo y compartir los tiempos copiados.
