# Auditoría del arranque móvil de v3.70.15

Base oficial v3.70.14, commit `687c3a139700beeed191f51c8d6c2a7cb35d2573`, caché `pedidos-v192`. La candidata usa `pedidos-v193`.

## Cuellos de botella y decisiones

1. **Módulos y restauración de Auth.** En v3.70.14, la espera de Auth empieza después de descargar y evaluar el grafo de la app, incluido Firestore. Con red lenta simulada, el inicio de Auth en frío llegó a superar dos segundos. La candidata prepara Auth con los dos módulos del SDK que ya usa la aplicación cuando hay conexión, puntero táctil y la página aún carece de un worker que la controle. El módulo principal reutiliza esa instancia y conserva el callback, el UID devuelto y la comprobación de perfil.
2. **Copia local de arranque.** La versión oficial deserializa todo `cs-arranque` después del callback de Auth. En el piloto de 5.000 pedidos, solo el parseo ocupó entre 32 y 44 ms con CPU ×3. La candidata aprovecha el tiempo ocioso durante Auth si el navegador lo permite. Solo consume la copia si el valor de almacenamiento sigue vigente y pertenece al UID que Auth acaba de restaurar. Si el trabajo adelantado no ocurre, el almacenamiento falla o cambia entre pestañas, se conserva la lectura normal. Se mantiene el mismo formato y la única clave persistente.
3. **Trabajo de Firestore antes de renderizar.** Hay siete escuchas en el escenario de administración. La primera iteración esperó un fotograma antes de iniciar las escuchas de pedidos y la cola. En el ensayo con 5.000 pedidos, caché y CPU ×6, el primer snapshot pasó de 1.024 a 1.188 ms y la primera interacción quedó prácticamente igual. Se retiró ese aplazamiento y se conservó el orden de sincronización de v3.70.14. El conjunto inicial invalida las referencias que desaparecen de la vista. Se mantienen los filtros de Firestore y los cambios incrementales de snapshots posteriores.
4. **Cálculo y renderizado.** El Resumen recorre los pedidos y vuelve a convertir la misma fecha cuando se repite en varios. Cada cálculo reutiliza el día de referencia y el resultado por fecha, con los mismos límites de entrega y retiro. El banco separa llamadas a render, actualizaciones reales del DOM y tareas de al menos 50 ms.
5. **PWA y HEIC.** El decodificador suma 2.043.959 bytes en disco y aproximadamente 718 kB servido con gzip en el banco. Durante la primera instalación comparte red con el shell. La instalación sigue completando su copia antes de activar la caché. La reapertura medida desde una caché instalada no vuelve a solicitarlo. La mejora no cambia la disponibilidad HEIC desde la primera apertura offline. El render y los recursos de edición mantienen la compresión oficial de v3.70.14.

El diagnóstico de Ajustes reúne marcas en memoria desde el inicio de la navegación. Copia la versión, el estado de conexión al consultar y los tiempos de módulos, sesión, copia, controles y snapshots cuando existen. Su informe excluye identificadores, tokens, nombres, pedidos y URL. La copia la inicia el usuario. El módulo de notificaciones sigue con su propio diagnóstico.

La inspección de los tres módulos públicos del SDK 10.12.2 encontró 689.291 bytes en disco y 173.886 bytes al comprimirlos localmente con gzip. Los sustitutos de esos módulos en el banco aproximan ese tráfico con comentarios deterministas. Aplicar esos comentarios no reproduce la compilación, la apertura real de IndexedDB ni la latencia interna del SDK. Esta diferencia importa cuando el diagnóstico físico muestra tiempo antes de la primera respuesta de Auth.

Una medición aislada en Node recorrió 5.000 pedidos con 28 fechas distintas. La mediana de 20 cálculos, tras cinco de calentamiento, pasó de 5,24 a 0,53 ms, un 90 % menos. Los recuentos de pendientes, vencidos, próximos y por avisar coincidieron en ambos casos. Esta medición aísla el cálculo de alertas del resto de la interfaz.

El primer solapamiento de Auth se ensayó con un módulo local adicional. Lanzarlo en todos los perfiles registró aumentos de hasta 144 ms en escritorio en frío y 135 ms en un caso offline de gama baja. Restringir su inicio al móvil en frío todavía dejaba ese archivo como dependencia obligatoria de la reapertura, con 215 ms más con caché en gama baja y 500 pedidos. La implementación final usa los imports existentes en la fase opcional. Así, la reapertura usa el mismo grafo de módulos que v3.70.14.

## Comparación reproducible

```bash
git worktree add --detach /tmp/pedidos-v37014 687c3a139700beeed191f51c8d6c2a7cb35d2573
node scripts/medir-rendimiento.mjs /tmp/pedidos-v37014 > /tmp/medicion-v37014.json
node scripts/medir-rendimiento.mjs . > /tmp/medicion-v37015.json
```

Entorno Linux x86_64, Node 24.22.3 y Chromium 156.0.8078.79. Cada perfil combina CPU de Chrome DevTools Protocol y red HTTP local con latencia y ancho de banda compartidos, incluido el service worker. Hay cinco navegaciones frías en contextos nuevos y cinco recargas por modalidad tras instalar el worker en el último contexto de cada combinación. La copia local se prepara antes de cada recarga para representar la misma sesión guardada, con 2.782.394 bytes en el caso de 5.000 pedidos. Los SDK devuelven datos sintéticos. Sus callbacks modelan la espera de Auth desde la creación de la instancia y la espera de Firestore desde la suscripción.

| Perfil | CPU | Latencia HTTP | Bajada | Auth / datos simulados |
|---|---:|---:|---:|---:|
| Escritorio | ×1 | 12 ms | 30 Mbit/s | 25 / 30 ms |
| Gama media simulada | ×3 | 65 ms | 8 Mbit/s | 125 / 170 ms |
| Gama baja simulada | ×6 | 95 ms | 4 Mbit/s | 220 / 290 ms |
| Móvil con red lenta | ×4 | 220 ms | 1,8 Mbit/s | 260 / 420 ms |

«Interfaz» es el primer fotograma que encuentra el Resumen. «Interacción» exige abrir el calendario mediante el control real y comprobar que el diálogo existe. Las solicitudes y los bytes son de los recursos HTTP locales, con gzip cuando corresponde. El hito de tráfico se recoge al terminar la interacción y el primer snapshot, con 80 ms para entregar registros de rendimiento. La última muestra fría también registra los bytes de instalación hasta el control de la página. El heap JS depende de la recolección de basura y excluye memoria nativa. Los tiempos se miden desde el inicio de cada navegación.

## Pruebas y limitaciones

El proyecto usa los emuladores `demo-pedidos-codex`. La batería de navegador cubre los SDK reales con emuladores, dos cuentas, restauración de sesión, cola y borradores offline, pagos, roles, HEIC offline y transición de caché preservando IndexedDB y el diagnóstico push. El banco de tiempos usa Chrome en laboratorio y una configuración sintética de CPU, latencia y red. La experiencia en el teléfono del propietario y la entrega FCM física siguen pendientes.

## Protocolo en el teléfono

1. Servir primero v3.70.14 por HTTPS en un origen de pruebas con un proyecto y datos ficticios. Abrirla en el teléfono del propietario. Cronometrar desde el icono hasta que aparece el Resumen y hasta que el calendario responde. Repetir cinco veces con la PWA cerrada entre intentos. Repetir con conexión lenta y con modo avión tras una apertura en línea.
2. Actualizar ese origen a la candidata y repetir con el mismo teléfono, cuenta de prueba, pedidos y red. En Ajustes, abrir **Diagnóstico de arranque** y pulsar **Copiar diagnóstico** tras cada intento. Anotar dispositivo, sistema, tipo de red y modalidad de apertura por separado.
3. Crear un borrador offline y adjuntar una foto HEIC desde la galería. Reabrir la app y reconectar. Comprobar el borrador, los pedidos pendientes, el calendario y que los avisos conservan su estado.
4. Comparar medianas del Resumen y la primera interacción. Si sigue habiendo lentitud, usar las marcas para localizar el tramo y compartir los tiempos copiados.
