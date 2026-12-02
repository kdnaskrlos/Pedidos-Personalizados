# Reutilización de miniaturas en v3.70.16

La prueba de navegador reprodujo el fallo en v3.70.15. Al reconstruir el listado, ambas referencias ya leídas se quedaban sin `src` en los tres regresos medidos. `IntersectionObserver` volvía a programarlas aunque sus datos siguieran en memoria. Además, abrir originales y anticipar referencias vecinas podía expulsar miniaturas de la caché compartida.

## Cambios

- `loadFotos` revisa la caché durante el mismo render y asigna `src` a los elementos recién creados. Las referencias nuevas esperan al observador de intersección. Si ya se confirmó que una referencia histórica carece de miniatura, se reutiliza el original cuando está en memoria.
- Una lectura ya enviada se aprovecha aunque el elemento que la solicitó haya desaparecido. Las tareas en espera sin consumidores se cancelan. Se conserva una cola común que deduplica por ID, limita a cuatro las lecturas concurrentes y reserva capacidad para el visor.
- El presupuesto total se mantiene en 8 MiB y 256 entradas. Se asignan 5 MiB y 192 entradas a miniaturas y 3 MiB y 64 entradas a originales, con expulsión por uso dentro de cada grupo. Los límites cuentan cadenas de datos. El navegador gestiona por separado la memoria de decodificación. El visor puede necesitar volver a leer originales que ya hayan salido de su presupuesto.
- La vía rápida comprueba la misma sesión activa que las consultas. Los cambios de cuenta, permisos y referencias conservan la invalidación de v3.70.15. Los resultados de la generación anterior se descartan. La caché de fotos vive en memoria.

## Regresiones

En Chromium de escritorio y con perfil Pixel 7 simulado, la miniatura y una referencia histórica recuperaron su `src` en el mismo render, con el observador detenido. Tres regresos al listado, una búsqueda y un cambio de filtro conservaron las tres lecturas de la primera apertura (miniatura, comprobación histórica y original histórico). Cambiar la referencia o la cuenta requirió una nueva lectura. Las pruebas unitarias cubren la separación de presupuestos, la reutilización de una lectura en curso y la invalidación de la sesión.

## Tiempo de arranque frente a v3.70.15

El banco existente ejecutó 90 aperturas con pedidos ficticios y sin referencias, alternando el orden de las versiones en cinco rondas por escenario. Mide el arranque en Chromium con Auth y Firestore simulados. La prueba de navegador anterior cubre los listados con referencias.

| Perfil | Modalidad | Primera interacción, ms (base → candidata) | Diferencia pareada, ms | Primer render, ms (base → candidata) |
|---|---|---:|---:|---:|
| Escritorio, 500 | Frío | 413 → 439 | +7 | 6,7 → 5,2 |
| Escritorio, 500 | Caché | 127 → 142 | +10 | 1,9 → 1,8 |
| Escritorio, 500 | Sin red | 130 → 126 | +12 | 2,1 → 2,2 |
| Gama media simulada, 5.000 | Frío | 1.019 → 1.080 | +55 | 12,3 → 12,2 |
| Gama media simulada, 5.000 | Caché | 479 → 467 | −57 | 24,0 → 21,7 |
| Gama media simulada, 5.000 | Sin red | 462 → 486 | +29 | 18,5 → 20,1 |
| Gama baja simulada, 100 | Frío | 1.552 → 1.554 | +36 | 23,4 → 25,8 |
| Gama baja simulada, 100 | Caché | 689 → 730 | +51 | 11,7 → 14,3 |
| Gama baja simulada, 100 | Sin red | 724 → 647 | −77 | 9,6 → 11,6 |

La diferencia pareada es la mediana de la resta en cada ronda. El primer render varió como máximo 2,6 ms en mediana. En frío con gama media, el retraso apareció antes del inicio de Auth (436 → 517 ms). El flujo conservó siete escuchas y dos lecturas puntuales en línea, siete escuchas locales sin red y cero escrituras en el banco.

En otras cinco rondas de los dos aumentos mayores se añadió un control con código oficial idéntico bajo otro origen. En frío con gama media, la diferencia pareada de la candidata cambió de +55 a −36 ms y el control quedó en −57 ms. Con caché en gama baja pasó de +51 a +15 ms y el control quedó en +92 ms. El aumento de la primera serie quedó dentro de la variación observada con el código oficial. La prueba de arranque se hizo en el simulador.

```bash
git worktree add --detach /tmp/pedidos-base-37015 58b70e5b8bfe99eaf38b886f035c0275b09cb153
VARIANTES=base,pr CASOS=pc:500,medio:5000,bajo:100 REPETICIONES=5 \
  node scripts/medir-rendimiento.mjs . /tmp/pedidos-base-37015
VARIANTES=base,control,pr CASOS=medio:5000 MODOS=frio REPETICIONES=5 \
  node scripts/medir-rendimiento.mjs . /tmp/pedidos-base-37015
VARIANTES=base,control,pr CASOS=bajo:100 MODOS=cache REPETICIONES=5 \
  node scripts/medir-rendimiento.mjs . /tmp/pedidos-base-37015
```

## Actualización PWA

Se verificó en Chromium de escritorio y en el perfil Pixel 7 simulado la sustitución del worker `pedidos-v194` por `pedidos-v195`, la reapertura sin red y la primera conversión HEIC offline. La comprobación de caché conservó el valor de prueba de almacenamiento local. La validación en teléfonos físicos queda pendiente.
