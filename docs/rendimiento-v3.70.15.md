# Auditoría del arranque móvil de v3.70.15

Base oficial v3.70.14, commit `687c3a139700beeed191f51c8d6c2a7cb35d2573`, caché `pedidos-v192`. La revisión del PR #23 usa `pedidos-v194`. Las mediciones iniciales corresponden a la anterior caché candidata `pedidos-v193`.

## Revisión de las regresiones de reapertura

Se compararon la base, el PR antes de esta revisión (`966fc09`) y variantes de ese mismo código con una optimización desactivada. Cada ronda alterna el orden de las variantes. Antes de medir reaperturas, el banco espera el control del worker y abre una vez en línea para llenar la caché del SDK. Cada variante usa un origen local y contexto propio. El cálculo de Auth y las entregas de Firestore siguen simulados.

- **Copia local.** La revisión lee y deserializa la copia una sola vez tras recibir el UID de Auth y verifica su pertenencia. `requestIdleCallback` permanece en la escritura diferida de copias, igual que en v3.70.14.
- **Auth.** El adelanto se conserva en móvil en frío. La comprobación de puntero va antes de consultar el worker. Cuando Navigation Timing ya indica que un worker sirvió la navegación, no se consulta de nuevo el controlador en la cabecera. La comprobación final del controlador cubre navegadores que no informan ese campo.
- **Diagnóstico.** El texto copiable da hitos desde la apertura y duraciones de espera anterior a Auth, sesión, lectura local, JSON, primer render y snapshots local y remoto. La restauración se observa hasta el callback de Auth. La configuración de Firestore es un hito de JavaScript y la llegada de los datos se observa aparte. Los tiempos pueden solaparse en frío. Si se reanuda el mismo documento, el diagnóstico conserva las marcas de su apertura. Los datos se mantienen en memoria y la copia contiene solo versión, conexión y tiempos.

### Qué mostró cada ablación

- **Escritorio con 500 pedidos.** El aumento en frío de 50 ms de la primera revisión dejó de aparecer al alternar las versiones. Las medianas de interacción fueron 471 ms en la base y 469 ms en el PR anterior. En reapertura con caché fueron 159 y 164 ms. Antes de Auth transcurrieron 100 y 106 ms, respectivamente. Sin red, la interacción pasó de 153 a 162 ms y el tramo anterior a Auth de 97 a 105 ms. Retirar solo la cabecera de adelanto en otra serie de escritorio tampoco redujo esas dos reaperturas de forma consistente. Las medianas con caché fueron 157 → 165 ms y sin red 160 → 164 ms. La nueva guarda evita acceder al worker en la cabecera cuando el puntero es de escritorio.
- **Parseo ocioso.** En escritorio, el PR anterior leyó la copia dos veces en 6 de 10 reaperturas por modalidad. En gama media con 5.000 pedidos, se adelantó el parseo en 1 de 10 aperturas con caché y 1 de 10 offline. Ambas tareas excedieron su presupuesto ocioso. En esas dos muestras, los parseos no cruzaron los plazos simulados de Auth ni del primer callback de estado de Firestore. El render y estos callbacks comparten el hilo principal, por lo que exceder el plazo reduce el margen para el siguiente trabajo. Quitar el parseo anticipado movió la mediana de la diferencia pareada de interacción −8 ms con caché y −27 ms offline en este escenario. En red lenta con 500 pedidos, las diferencias fueron +25 ms con caché y −10 ms offline. Se retiró por su beneficio irregular y por duplicar lecturas.
- **Control con Auth rápida.** En gama baja con 5.000 pedidos y 25 ms de espera simulada para Auth, se observó un parseo ocioso de 72 ms dentro de un presupuesto de 16 ms. En esa reapertura con caché, Auth podía responder a los 440 ms, el parseo ocupó el hilo principal entre los 426 y 498 ms y el callback se ejecutó a los 511 ms. El primer render esperaba la resolución de Auth. La entrega de Firestore quedó fuera del intervalo. Fue una de diez reaperturas con caché y no se observó en las diez sin red. La ablación tampoco mostró un beneficio consistente en el tiempo total de esta serie.
- **Reapertura móvil.** Parte del aumento precedía al inicio de Auth. En gama baja sin red con 100 pedidos, el PR anterior añadió 65 ms a la mediana de interacción y 45 ms antes de Auth. La preparación ociosa no llegó a parsear ni a leer la copia por adelantado en esas diez muestras. Por tanto, ese aumento no se atribuye al parseo anticipado. La parte anterior a Auth incluye servir la página y descargar o evaluar el grafo JavaScript. La prueba no identifica dentro de ese tramo una única causa reproducible en el teléfono del propietario.
- **Adelanto de Auth.** Desactivarlo, manteniendo el resto del PR anterior, añadió a la primera interacción en frío 110 ms en gama media con 5.000 pedidos, 216 ms en gama baja con 100 y 273 ms con red lenta y 500. Los valores son medianas de diferencias por ronda. El adelanto se conserva en móvil en frío.
- **Alertas.** Volver al cálculo de v3.70.14 con 5.000 pedidos en gama media añadió 66 ms al cálculo acumulado de alertas con caché y 58 ms offline. La interacción aumentó 29 y 5 ms, respectivamente. El cálculo repetido de fechas se mantiene optimizado.

Todos los tiempos de esta revisión son de laboratorio. El perfil de escritorio usa Chromium al ritmo del equipo de pruebas. Los perfiles móviles aplican las limitaciones de CPU y red descritas más abajo. Las diferencias del banco no sustituyen la comprobación en el teléfono.

### Verificación de la revisión frente a v3.70.14

Diez rondas alternadas en cada combinación, 240 aperturas medidas en total. Las columnas muestran medianas en milisegundos de v3.70.14 a la revisión ajustada. La diferencia pareada es la mediana de la resta en cada ronda. El snapshot es del servidor en línea y local sin red.

| Perfil y pedidos | Modalidad | Primera interacción | Diferencia pareada | Antes de Auth | Primer render | Primer snapshot aplicable |
|---|---|---:|---:|---:|---:|---:|
| Escritorio, 500 | Frío | 424 → 420 | -8 | 304 → 301 | 4 → 4 | 444 → 463 |
| Escritorio, 500 | Caché | 150 → 156 | -1 | 95 → 84 | 2 → 2 | 158 → 149 |
| Escritorio, 500 | Sin red | 157 → 162 | +8 | 97 → 94 | 2 → 2 | 153 → 153 |
| Gama media simulada, 5.000 | Frío | 1100 → 996 | -105 | 721 → 480 | 11 → 12 | 1271 → 1147 |
| Gama media simulada, 5.000 | Caché | 503 → 492 | +7 | 239 → 257 | 35 → 26 | 639 → 638 |
| Gama media simulada, 5.000 | Sin red | 532 → 523 | -11 | 258 → 281 | 39 → 27 | 630 → 635 |
| Gama baja simulada, 100 | Frío | 1842 → 1581 | -249 | 1123 → 742 | 27 → 25 | 1988 → 1727 |
| Gama baja simulada, 100 | Caché | 750 → 769 | +5 | 418 → 427 | 13 → 13 | 939 → 957 |
| Gama baja simulada, 100 | Sin red | 690 → 745 | +56 | 368 → 437 | 12 → 12 | 834 → 910 |
| Red lenta simulada, 500 | Frío | 2923 → 2629 | -293 | 2118 → 1349 | 15 → 16 | 3273 → 2985 |
| Red lenta simulada, 500 | Caché | 619 → 647 | -11 | 284 → 302 | 15 → 11 | 978 → 995 |
| Red lenta simulada, 500 | Sin red | 666 → 639 | -30 | 332 → 299 | 13 → 10 | 879 → 846 |

En frío, las tres muestras móviles mejoraron en las diez rondas de cada perfil. Las diferencias pareadas fueron −105 ms, −249 ms y −293 ms. En escritorio, la diferencia en frío fue −8 ms. Con caché, las diferencias pareadas de los cuatro casos quedaron entre −11 y +7 ms. Todas las reaperturas offline transfirieron cero bytes HTTP de la aplicación. La mediana con caché también fue cero.

El render de gama media con 5.000 pedidos bajó de 35 a 26 ms con caché y de 39 a 27 ms sin red. Las tareas de al menos 50 ms bajaron de 3 a 2 con caché y de 2,5 a 2 offline en ese perfil. El heap observado pasó de 33,0 a 40,9 MiB con caché y de 61,1 a 65,6 MiB sin red. Es una lectura puntual sensible a la recolección de basura. En gama baja con 100 pedidos y caché se observó una tarea larga adicional en la mediana. Con red lenta en frío, el tráfico bajó de 436,1 a 390,0 KiB y las solicitudes de 33 a 30. El banco conservó el mismo número de escuchas, lecturas puntuales y escrituras simuladas.

La reapertura sin red en gama baja con 100 pedidos añadió 56 ms en la mediana pareada de la serie principal. La diferencia se concentró antes de Auth, con una sola lectura y parseos de 2–3 ms. Se hicieron otras diez rondas con cuatro variantes en las que el mismo código oficial se ejecutó bajo dos orígenes, `base` y `control`. En esa serie, la candidata quedó 35 ms por delante de `base` en la mediana pareada, mientras el control oficial quedó 29 ms por delante. El inicio de Auth mostró una diferencia de 69 ms entre las medianas de los dos controles idénticos y la respuesta HTML del worker empezó entre 9 y 11 ms en las cuatro variantes. La penalización de 56 ms no se reprodujo. Los datos muestran variación en el tramo anterior a Auth y queda pendiente comprobar ese tramo en el teléfono.

### Reproducción

```bash
git worktree add --detach /tmp/pedidos-v37014 687c3a139700beeed191f51c8d6c2a7cb35d2573
git worktree add --detach /tmp/pedidos-pr23-antes 966fc09a85fb68478ccfbb16e241af8940f8a082
CASOS=pc:500,medio:5000,bajo:100,lenta:500 REPETICIONES=10 \
  node scripts/medir-rendimiento.mjs /tmp/pedidos-pr23-antes /tmp/pedidos-v37014
VARIANTES=base,ajustada CASOS=pc:500,medio:5000,bajo:100,lenta:500 REPETICIONES=10 \
  node scripts/medir-rendimiento.mjs /tmp/pedidos-pr23-antes /tmp/pedidos-v37014 .
VARIANTES=pr,sin-auth CASOS=pc:500 MODOS=cache,offline REPETICIONES=10 \
  node scripts/medir-rendimiento.mjs /tmp/pedidos-pr23-antes /tmp/pedidos-v37014
VARIANTES=pr,sin-ocio CASOS=bajo:5000 MODOS=cache,offline AUTH_MS=25 REPETICIONES=10 \
  node scripts/medir-rendimiento.mjs /tmp/pedidos-pr23-antes /tmp/pedidos-v37014
VARIANTES=base,control,pr,ajustada CASOS=bajo:100 MODOS=offline REPETICIONES=10 \
  node scripts/medir-rendimiento.mjs /tmp/pedidos-pr23-antes /tmp/pedidos-v37014 .
```

La salida JSON incluye hitos, Navigation Timing, intervalos de lectura y JSON, presupuesto de cada tarea ociosa, tareas de al menos 50 ms, renderizados, memoria y tráfico. `AUTH_MS=25` sustituye la espera simulada de Auth. La entrega de Firestore conserva su ritmo original.

## Primera auditoría de v3.70.15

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

## Resultados

La matriz final usó el código de la candidata en `c0f60e4`. Completó **240 aperturas por versión** y cinco observaciones en cada una de las 48 combinaciones de perfil, volumen y modalidad. Las flechas muestran las medianas de v3.70.14 a v3.70.15. El p90 interpola las últimas observaciones de una serie de cinco y es orientativo.

- **Arranque móvil en frío.** La primera interacción tardó entre 9 % y 15 % menos en gama media simulada, entre 10 % y 16 % menos en gama baja y entre 6 % y 8 % menos con red lenta. Con 5.000 pedidos y red lenta, el comienzo de Auth pasó de 2.073 a 1.368 ms, la primera interacción de 2.871 a 2.668 ms y el primer snapshot de 3.290 a 3.087 ms.
- **Reapertura.** La matriz registró resultados mixtos. Con 5.000 pedidos y gama media simulada offline, el tramo desde Auth hasta la interfaz pasó de 105 a 81 ms, mientras que la interacción completa pasó de 432 a 443 ms. En red lenta con 500 pedidos y caché se observó 554 → 657 ms, incluido un desplazamiento anterior a Auth. En gama baja offline con 5.000 pedidos se observó 837 → 834 ms. La mejora demostrada corresponde principalmente al arranque frío.
- **Trabajo y memoria.** Las tareas largas dependen del escenario. Con 5.000 pedidos en gama media simulada en frío, su duración acumulada antes de la primera interacción pasó de 122 a 60 ms. En frío con red lenta y ese volumen pasó de 201 a 305 ms, aun con interacción más temprana. Las muestras de heap presentan variación entre recargas. Por ejemplo, en gama baja offline con 5.000 pedidos pasaron de unos 50 a 42 MiB.
- **Red y PWA.** Se observaron siete escuchas, dos lecturas puntuales y cero escrituras en el recorrido en línea, en ambas versiones. Offline hubo siete escuchas locales y cero lecturas puntuales o escrituras simuladas. El banco hizo el mismo número de operaciones en ambas versiones. El tráfico mediano de instalación completa pasó de 1.280.566 a 1.282.832 bytes comprimidos. Con red lenta simulada, el control del worker pasó de 8.053 a 8.085 ms, mediana descriptiva de cuatro instalaciones por versión. La reapertura en modo avión transfirió cero bytes de aplicación.

### Repetición de los casos con mayor variación

Se repitieron cinco aperturas adicionales por modalidad y versión en tres combinaciones. Se invirtió el orden de las versiones en gama media. Las diferencias grandes con caché en gama media y red lenta de la matriz inicial no reaparecieron. En escritorio con 500 pedidos se mantuvo un aumento de 50 ms en frío, 31 ms con caché y 21 ms offline. En móvil se mantuvieron aumentos offline de 38–40 ms en los dos casos de confirmación, junto con tiempos menores en frío. Falta comprobar estas variaciones y su causa en dispositivos físicos antes de autorizar una publicación.

| Perfil y volumen | Primera interacción en frío | Con caché | Sin red |
|---|---:|---:|---:|
| Escritorio, 500 | 468 → 518 ms | 149 → 180 ms | 161 → 182 ms |
| Gama media simulada, 5.000 | 1.185 → 1.106 ms | 468 → 460 ms | 432 → 472 ms |
| Red lenta simulada, 500 | 2.954 → 2.665 ms | 624 → 624 ms | 568 → 606 ms |

### Matriz completa

### Frío · latencia en ms

| Perfil | Pedidos | Interfaz | Interacción | Interacción p90 | Auth a interfaz | Primer snapshot aplicado |
|---|---:|---:|---:|---:|---:|---:|
| Escritorio | 100 | 439 → 448 (+2 %) | 450 → 470 (+4 %) | 534 → 612 | 90 → 95 | 432 → 495 |
| Escritorio | 500 | 403 → 506 (+25 %) | 407 → 514 (+26 %) | 452 → 564 | 100 → 104 | 430 → 572 |
| Escritorio | 1.000 | 417 → 488 (+17 %) | 421 → 496 (+18 %) | 497 → 559 | 80 → 112 | 488 → 504 |
| Escritorio | 5.000 | 476 → 465 (-2 %) | 513 → 482 (-6 %) | 595 → 511 | 116 → 112 | 470 → 522 |
| Gama media sim. | 100 | 1136 → 1019 (-10 %) | 1140 → 1034 (-9 %) | 1204 → 1107 | 249 → 261 | 1270 → 1122 |
| Gama media sim. | 500 | 1065 → 967 (-9 %) | 1078 → 983 (-9 %) | 1134 → 1109 | 242 → 250 | 1205 → 1093 |
| Gama media sim. | 1.000 | 1136 → 965 (-15 %) | 1150 → 976 (-15 %) | 1214 → 999 | 248 → 243 | 1275 → 1109 |
| Gama media sim. | 5.000 | 1071 → 981 (-8 %) | 1083 → 990 (-9 %) | 1111 → 1015 | 250 → 250 | 1221 → 1153 |
| Gama baja sim. | 100 | 1797 → 1627 (-9 %) | 1822 → 1645 (-10 %) | 1860 → 1744 | 448 → 448 | 1955 → 1770 |
| Gama baja sim. | 500 | 1828 → 1532 (-16 %) | 1856 → 1557 (-16 %) | 1946 → 1577 | 474 → 459 | 2009 → 1711 |
| Gama baja sim. | 1.000 | 1827 → 1587 (-13 %) | 1870 → 1605 (-14 %) | 1958 → 1705 | 483 → 466 | 2059 → 1788 |
| Gama baja sim. | 5.000 | 1742 → 1512 (-13 %) | 1763 → 1565 (-11 %) | 1810 → 1614 | 462 → 449 | 2066 → 1808 |
| Red lenta sim. | 100 | 2873 → 2662 (-7 %) | 2896 → 2681 (-7 %) | 2930 → 2802 | 524 → 537 | 3209 → 2985 |
| Red lenta sim. | 500 | 2839 → 2664 (-6 %) | 2854 → 2673 (-6 %) | 2915 → 2770 | 520 → 528 | 3203 → 3018 |
| Red lenta sim. | 1.000 | 2882 → 2650 (-8 %) | 2892 → 2659 (-8 %) | 3014 → 2728 | 527 → 546 | 3262 → 3030 |
| Red lenta sim. | 5.000 | 2860 → 2660 (-7 %) | 2871 → 2668 (-7 %) | 2902 → 2814 | 512 → 543 | 3290 → 3087 |

### Caché · latencia en ms

| Perfil | Pedidos | Interfaz | Interacción | Interacción p90 | Auth a interfaz | Primer snapshot aplicado |
|---|---:|---:|---:|---:|---:|---:|
| Escritorio | 100 | 158 → 149 (-6 %) | 160 → 152 (-5 %) | 175 → 167 | 33 → 34 | 155 → 142 |
| Escritorio | 500 | 153 → 173 (+13 %) | 155 → 180 (+16 %) | 159 → 184 | 35 → 35 | 137 → 176 |
| Escritorio | 1.000 | 155 → 144 (-7 %) | 157 → 150 (-4 %) | 168 → 172 | 40 → 38 | 146 → 158 |
| Escritorio | 5.000 | 149 → 171 (+15 %) | 154 → 177 (+15 %) | 181 → 220 | 35 → 42 | 180 → 181 |
| Gama media sim. | 100 | 361 → 366 (+2 %) | 389 → 378 (-3 %) | 508 → 517 | 45 → 64 | 435 → 453 |
| Gama media sim. | 500 | 324 → 359 (+11 %) | 334 → 363 (+9 %) | 458 → 467 | 49 → 48 | 419 → 452 |
| Gama media sim. | 1.000 | 352 → 371 (+5 %) | 364 → 379 (+4 %) | 465 → 462 | 54 → 60 | 455 → 464 |
| Gama media sim. | 5.000 | 417 → 538 (+29 %) | 429 → 541 (+26 %) | 568 → 589 | 104 → 83 | 555 → 655 |
| Gama baja sim. | 100 | 715 → 842 (+18 %) | 749 → 858 (+15 %) | 929 → 928 | 94 → 102 | 866 → 974 |
| Gama baja sim. | 500 | 719 → 729 (+1 %) | 747 → 750 (0 %) | 874 → 869 | 120 → 103 | 878 → 884 |
| Gama baja sim. | 1.000 | 724 → 652 (-10 %) | 739 → 671 (-9 %) | 849 → 894 | 106 → 105 | 887 → 835 |
| Gama baja sim. | 5.000 | 782 → 813 (+4 %) | 801 → 838 (+5 %) | 1009 → 964 | 199 → 203 | 990 → 1072 |
| Red lenta sim. | 100 | 552 → 598 (+8 %) | 560 → 611 (+9 %) | 1125 → 1163 | 50 → 58 | 765 → 808 |
| Red lenta sim. | 500 | 545 → 651 (+19 %) | 554 → 657 (+19 %) | 1103 → 1199 | 61 → 83 | 776 → 876 |
| Red lenta sim. | 1.000 | 579 → 605 (+4 %) | 589 → 618 (+5 %) | 1134 → 1224 | 67 → 82 | 831 → 846 |
| Red lenta sim. | 5.000 | 618 → 707 (+14 %) | 638 → 724 (+14 %) | 1211 → 1251 | 132 → 137 | 892 → 947 |

### Sin red · latencia en ms

| Perfil | Pedidos | Interfaz | Interacción | Interacción p90 | Auth a interfaz | Primer snapshot aplicado |
|---|---:|---:|---:|---:|---:|---:|
| Escritorio | 100 | 153 → 171 (+12 %) | 157 → 175 (+11 %) | 184 → 194 | 34 → 33 | 146 → 158 |
| Escritorio | 500 | 141 → 174 (+23 %) | 143 → 176 (+23 %) | 159 → 185 | 29 → 39 | 150 → 169 |
| Escritorio | 1.000 | 150 → 137 (-9 %) | 155 → 139 (-10 %) | 156 → 160 | 36 → 36 | 152 → 146 |
| Escritorio | 5.000 | 164 → 168 (+2 %) | 175 → 173 (-1 %) | 181 → 186 | 34 → 34 | 204 → 194 |
| Gama media sim. | 100 | 381 → 373 (-2 %) | 388 → 380 (-2 %) | 418 → 404 | 46 → 42 | 454 → 467 |
| Gama media sim. | 500 | 323 → 336 (+4 %) | 328 → 338 (+3 %) | 391 → 393 | 48 → 42 | 425 → 440 |
| Gama media sim. | 1.000 | 351 → 345 (-2 %) | 361 → 353 (-2 %) | 383 → 366 | 54 → 49 | 463 → 458 |
| Gama media sim. | 5.000 | 423 → 423 (0 %) | 432 → 443 (+3 %) | 455 → 449 | 105 → 81 | 534 → 543 |
| Gama baja sim. | 100 | 639 → 656 (+3 %) | 652 → 658 (+1 %) | 752 → 810 | 83 → 88 | 809 → 820 |
| Gama baja sim. | 500 | 683 → 721 (+6 %) | 695 → 732 (+5 %) | 725 → 764 | 113 → 117 | 834 → 877 |
| Gama baja sim. | 1.000 | 665 → 674 (+1 %) | 679 → 692 (+2 %) | 687 → 815 | 98 → 111 | 857 → 859 |
| Gama baja sim. | 5.000 | 805 → 804 (0 %) | 837 → 834 (0 %) | 868 → 880 | 199 → 220 | 1028 → 1065 |
| Red lenta sim. | 100 | 548 → 623 (+14 %) | 558 → 634 (+14 %) | 584 → 639 | 52 → 58 | 762 → 822 |
| Red lenta sim. | 500 | 548 → 616 (+13 %) | 561 → 640 (+14 %) | 570 → 700 | 71 → 88 | 768 → 829 |
| Red lenta sim. | 1.000 | 541 → 613 (+13 %) | 553 → 626 (+13 %) | 617 → 692 | 66 → 87 | 774 → 840 |
| Red lenta sim. | 5.000 | 654 → 632 (-3 %) | 682 → 650 (-5 %) | 719 → 741 | 135 → 116 | 899 → 910 |

### Tareas largas, memoria y tráfico

| Perfil | Pedidos | Modo | Tareas / ms largos hasta interacción | Heap JS MiB | Solicitudes / KiB HTTP | Render / cambios del DOM |
|---|---:|---|---:|---:|---:|---:|
| Escritorio | 100 | Frío | 1 → 0 / 50 → 0 | 3,2 → 3,2 | 34 → 32 / 437,5 → 439,7 | 3 → 3 / 2 → 2 |
| Escritorio | 100 | Caché | 0 → 0 / 0 → 0 | 10,2 → 10,2 | 0 → 0 / 0,0 → 0,0 | 3 → 3 / 2 → 2 |
| Escritorio | 100 | Sin red | 0 → 0 / 0 → 0 | 11,9 → 12,0 | 0 → 0 / 0,0 → 0,0 | 2 → 2 / 1 → 1 |
| Escritorio | 500 | Frío | 0 → 0 / 0 → 0 | 3,1 → 3,0 | 37 → 35 / 444,7 → 442,6 | 3 → 3 / 2 → 2 |
| Escritorio | 500 | Caché | 0 → 0 / 0 → 0 | 13,6 → 12,6 | 0 → 0 / 0,0 → 0,0 | 4 → 3 / 2 → 2 |
| Escritorio | 500 | Sin red | 0 → 0 / 0 → 0 | 14,9 → 15,6 | 0 → 0 / 0,0 → 0,0 | 3 → 2 / 1 → 1 |
| Escritorio | 1.000 | Frío | 1 → 1 / 51 → 54 | 3,5 → 3,5 | 32 → 37 / 435,1 → 446,9 | 3 → 3 / 2 → 2 |
| Escritorio | 1.000 | Caché | 0 → 0 / 0 → 0 | 14,6 → 16,1 | 0 → 0 / 0,0 → 0,0 | 4 → 3 / 2 → 2 |
| Escritorio | 1.000 | Sin red | 0 → 0 / 0 → 0 | 19,0 → 18,5 | 0 → 0 / 0,0 → 0,0 | 3 → 3 / 1 → 1 |
| Escritorio | 5.000 | Frío | 1 → 1 / 83 → 56 | 7,0 → 6,6 | 39 → 38 / 461,0 → 447,4 | 3 → 3 / 2 → 2 |
| Escritorio | 5.000 | Caché | 0 → 0 / 0 → 0 | 27,9 → 46,6 | 0 → 0 / 0,0 → 0,0 | 3 → 4 / 2 → 2 |
| Escritorio | 5.000 | Sin red | 0 → 0 / 0 → 0 | 49,1 → 45,7 | 0 → 0 / 0,0 → 0,0 | 4 → 3 / 1 → 1 |
| Gama media sim. | 100 | Frío | 2 → 3 / 152 → 200 | 3,2 → 3,2 | 38 → 34 / 445,2 → 439,7 | 3 → 4 / 2 → 2 |
| Gama media sim. | 100 | Caché | 0 → 0 / 0 → 0 | 10,2 → 10,2 | 0 → 0 / 0,0 → 0,0 | 4 → 6 / 2 → 2 |
| Gama media sim. | 100 | Sin red | 0 → 0 / 0 → 0 | 12,0 → 12,0 | 0 → 0 / 0,0 → 0,0 | 2 → 3 / 1 → 1 |
| Gama media sim. | 500 | Frío | 3 → 3 / 151 → 175 | 3,1 → 3,1 | 40 → 34 / 447,1 → 439,7 | 4 → 4 / 2 → 2 |
| Gama media sim. | 500 | Caché | 0 → 0 / 0 → 0 | 13,8 → 13,3 | 0 → 0 / 0,0 → 0,0 | 5 → 5 / 2 → 2 |
| Gama media sim. | 500 | Sin red | 0 → 0 / 0 → 0 | 14,9 → 14,1 | 0 → 0 / 0,0 → 0,0 | 4 → 5 / 1 → 1 |
| Gama media sim. | 1.000 | Frío | 3 → 2 / 192 → 117 | 3,6 → 3,6 | 40 → 35 / 447,1 → 442,6 | 5 → 4 / 2 → 2 |
| Gama media sim. | 1.000 | Caché | 0 → 0 / 0 → 0 | 18,3 → 19,4 | 0 → 0 / 0,0 → 0,0 | 6 → 6 / 2 → 2 |
| Gama media sim. | 1.000 | Sin red | 0 → 0 / 0 → 0 | 18,0 → 19,1 | 0 → 0 / 0,0 → 0,0 | 4 → 5 / 1 → 1 |
| Gama media sim. | 5.000 | Frío | 2 → 1 / 122 → 60 | 7,6 → 6,7 | 41 → 37 / 470,0 → 446,9 | 4 → 5 / 2 → 2 |
| Gama media sim. | 5.000 | Caché | 1 → 1 / 74 → 52 | 48,3 → 49,2 | 0 → 0 / 0,0 → 0,0 | 6 → 6 / 2 → 2 |
| Gama media sim. | 5.000 | Sin red | 1 → 0 / 60 → 0 | 42,9 → 35,9 | 0 → 0 / 0,0 → 0,0 | 4 → 5 / 1 → 1 |
| Gama baja sim. | 100 | Frío | 4 → 5 / 472 → 481 | 3,3 → 3,3 | 42 → 36 / 470,0 → 442,7 | 4 → 5 / 2 → 2 |
| Gama baja sim. | 100 | Caché | 2 → 2 / 176 → 173 | 10,5 → 10,2 | 0 → 0 / 0,0 → 0,0 | 7 → 5 / 2 → 2 |
| Gama baja sim. | 100 | Sin red | 2 → 2 / 156 → 142 | 12,4 → 12,0 | 0 → 0 / 0,0 → 0,0 | 5 → 4 / 1 → 1 |
| Gama baja sim. | 500 | Frío | 5 → 5 / 483 → 416 | 3,1 → 3,1 | 42 → 38 / 470,0 → 448,1 | 4 → 5 / 2 → 2 |
| Gama baja sim. | 500 | Caché | 2 → 2 / 180 → 159 | 13,4 → 13,0 | 0 → 0 / 0,0 → 0,0 | 6 → 7 / 2 → 2 |
| Gama baja sim. | 500 | Sin red | 2 → 2 / 179 → 187 | 16,7 → 16,0 | 0 → 0 / 0,0 → 0,0 | 4 → 4 / 1 → 1 |
| Gama baja sim. | 1.000 | Frío | 4 → 5 / 430 → 447 | 3,6 → 3,6 | 43 → 39 / 503,4 → 448,1 | 4 → 4 / 2 → 2 |
| Gama baja sim. | 1.000 | Caché | 2 → 2 / 152 → 152 | 18,3 → 19,6 | 0 → 0 / 0,0 → 0,0 | 6 → 7 / 2 → 2 |
| Gama baja sim. | 1.000 | Sin red | 2 → 2 / 150 → 150 | 18,1 → 19,3 | 0 → 0 / 0,0 → 0,0 | 5 → 4 / 1 → 1 |
| Gama baja sim. | 5.000 | Frío | 4 → 5 / 394 → 492 | 7,1 → 8,7 | 47 → 41 / 536,9 → 465,7 | 4 → 3 / 2 → 2 |
| Gama baja sim. | 5.000 | Caché | 3 → 3 / 294 → 310 | 48,1 → 50,8 | 0 → 0 / 0,0 → 0,0 | 5 → 5 / 2 → 2 |
| Gama baja sim. | 5.000 | Sin red | 3 → 3 / 279 → 335 | 50,0 → 42,1 | 0 → 0 / 0,0 → 0,0 | 4 → 5 / 1 → 1 |
| Red lenta sim. | 100 | Frío | 2 → 3 / 207 → 255 | 3,3 → 3,3 | 33 → 30 / 436,1 → 388,4 | 4 → 5 / 2 → 2 |
| Red lenta sim. | 100 | Caché | 1 → 1 / 50 → 55 | 9,5 → 10,1 | 2 → 1 / 3,4 → 1,0 | 6 → 5 / 2 → 2 |
| Red lenta sim. | 100 | Sin red | 0 → 0 / 0 → 0 | 11,2 → 11,1 | 0 → 0 / 0,0 → 0,0 | 3 → 4 / 1 → 1 |
| Red lenta sim. | 500 | Frío | 3 → 2 / 193 → 174 | 3,1 → 3,1 | 33 → 30 / 436,1 → 388,4 | 4 → 4 / 2 → 2 |
| Red lenta sim. | 500 | Caché | 1 → 2 / 52 → 138 | 13,5 → 13,4 | 1 → 0 / 1,0 → 0,0 | 6 → 8 / 2 → 2 |
| Red lenta sim. | 500 | Sin red | 1 → 2 / 51 → 140 | 16,8 → 16,5 | 0 → 0 / 0,0 → 0,0 | 4 → 5 / 1 → 1 |
| Red lenta sim. | 1.000 | Frío | 3 → 3 / 208 → 259 | 3,6 → 3,6 | 33 → 30 / 436,1 → 395,0 | 4 → 4 / 2 → 2 |
| Red lenta sim. | 1.000 | Caché | 1 → 2 / 56 → 117 | 17,8 → 17,7 | 0 → 0 / 0,0 → 0,0 | 8 → 7 / 2 → 2 |
| Red lenta sim. | 1.000 | Sin red | 1 → 2 / 51 → 123 | 17,5 → 17,2 | 0 → 0 / 0,0 → 0,0 | 5 → 5 / 1 → 1 |
| Red lenta sim. | 5.000 | Frío | 3 → 4 / 201 → 305 | 7,2 → 6,7 | 33 → 30 / 436,1 → 417,3 | 4 → 4 / 2 → 2 |
| Red lenta sim. | 5.000 | Caché | 2 → 2 / 132 → 156 | 32,7 → 34,5 | 0 → 0 / 0,0 → 0,0 | 7 → 8 / 2 → 2 |
| Red lenta sim. | 5.000 | Sin red | 3 → 2 / 186 → 140 | 49,3 → 47,1 | 0 → 0 / 0,0 → 0,0 | 5 → 5 / 1 → 1 |

## Pruebas y limitaciones

- **65 pruebas unitarias, 18 en Auth/Firestore y 9 de navegador**, más la verificación de la entrada de Cloud Functions con el proyecto de emuladores `demo-pedidos-codex`. GitHub Actions ejecuta estas mismas suites en el PR. [Comprobaciones del PR #23](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/23/checks)
- Se cubrieron el adelanto selectivo de Auth, la lectura única de la copia tras confirmar el UID, el estado inválido del JSON, las fechas de alertas y la copia de las fases del diagnóstico. El navegador verificó sesión, permisos, pagos, borradores, cola offline y el estado de notificaciones. Una comprobación con los workers del repositorio en Chromium verificó ambas actualizaciones, desde `pedidos-v192` y desde `pedidos-v193` hacia `pedidos-v194`. En escritorio y en el perfil Pixel 7 simulado, se conservó una copia local y funcionó la primera conversión HEIC sin red.
- El laboratorio controla la CPU y la red HTTP en Chromium. La CPU del propietario, la radio, el almacenamiento, el coste real del SDK y la latencia de FCM requieren comprobación física. Las fases del diagnóstico ayudan a localizar en el teléfono la demora anterior a Auth.

## Protocolo en el teléfono

1. Servir primero v3.70.14 por HTTPS en un origen de pruebas con un proyecto, una cuenta administradora de prueba y datos ficticios. Abrirla en el teléfono del propietario. Cronometrar desde el icono hasta que aparece el Resumen y hasta que el calendario responde. Repetir cinco veces con la PWA cerrada entre intentos. Repetir con conexión lenta y con modo avión tras una apertura en línea.
2. Actualizar ese origen a la candidata y repetir con el mismo teléfono, cuenta de prueba, pedidos y red. En Ajustes, abrir **Diagnóstico de arranque** y pulsar **Copiar diagnóstico** tras cada intento. Anotar dispositivo, sistema, tipo de red y modalidad de apertura por separado.
3. Crear un borrador offline y adjuntar una foto HEIC desde la galería. Reabrir la app y reconectar. Comprobar el borrador, los pedidos pendientes, el calendario y que los avisos conservan su estado.
4. Comparar medianas del Resumen y la primera interacción. Si sigue habiendo lentitud, usar las marcas para localizar el tramo y compartir los tiempos copiados.
