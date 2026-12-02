# Carga directa de miniaturas en v3.70.18

Base oficial v3.70.17, commit `fb09ddbabf75e5358692a9edd0f5056c95f09e0c`, caché PWA `pedidos-v196`.

## Comportamiento recuperado

- v3.70.12 (`1da18f0`) solicitaba las miniaturas del listado al dibujarlo. La caché de promesas compartía las consultas simultáneas y conservaba los resultados. v3.70.13 (`4bb0554`) añadió el observador de intersección y los límites.
- v3.70.18 pone en cola las miniaturas del listado al dibujarlo, incluidas las que quedan fuera de pantalla. Las filas que ya están en pantalla tienen prioridad. Los aciertos se asignan en el mismo render. Se retiraron el observador, el atributo de carga diferida y la reserva de nodos de v3.70.17.
- La caché actual vuelve a usar la misma promesa para cada consulta en curso. Mantiene cuatro lecturas simultáneas como máximo, con dos plazas reservadas para el visor. Se conservan 640 miniaturas o 32 MiB de cadenas y 64 originales o 3 MiB. Si el usuario cambia de vista, se cancelan los consumidores que desaparecen. La invalidación por referencia y el borrado por cambios de permisos o sesión siguen vigentes.
- Las miniaturas nuevas usan 240 px al 70 % en WebP o JPEG. Las referencias completas conservan 1.200 px, WebP 72 %, JPEG 75 % y el ajuste por tamaño. Las imágenes guardadas conservan su codificación.

## Validación de listados y consumo

Se ejecutó el mismo recorrido con imágenes ficticias WebP de 240 × 240 al 70 %, un pedido por referencia y un lector de fotos instrumentado. Se usaron 100 pedidos en Chromium de escritorio y 500 con perfil Pixel 7. Las capturas se tomaron con las animaciones activas, entre los 80 y 85 ms de la entrada a Pedidos, Calendario y Cambios del equipo. Las tres versiones mostraron las miniaturas en los ocho fotogramas de regreso. La revisión de las capturas cotejó en particular el listado y el calendario de v3.70.12 con la candidata.

| Medición | v3.70.12 | v3.70.17 | v3.70.18 |
|---|---:|---:|---:|
| Primer filtro con 100 pedidos totales, sin desplazar | 50 | 16 | 50 |
| Primer filtro con 500 pedidos totales, sin desplazar | 250 | 8 | 250 |
| Lecturas acumuladas al recorrer todos los pedidos | 100 / 500 | 100 / 500 | 100 / 500 |
| Lecturas adicionales en los regresos capturados | 0 / 0 | 0 / 0 | 0 / 0 |
| Heap JS tras recorrer 500 pedidos y forzar recolección | 18,1 MiB | 18,2 MiB | 18,2 MiB |

La carga directa adelanta las lecturas del filtro actual. Un usuario que abra el listado y solo mire el principio puede generar más lecturas que con v3.70.17. El Resumen de arranque no solicita fotos de Pedidos. El recorrido completo de 500 pedidos retuvo las 500 miniaturas, unos 27,9 MiB de cadenas en la estimación conservadora de la caché. Los datos corresponden a un lector simulado y excluyen facturación y memoria nativa del navegador.

Las regresiones comprueban carga fuera de pantalla sin desplazamiento, reutilización en renderizados sucesivos con una consulta en curso, edición de una referencia, alternativa histórica sin miniatura y cambio de cuenta. La prueba de generación compara las miniaturas con el codificador al 70 % en WebP y JPEG. La comprobación física queda pendiente.

## Arranque frente a v3.70.17

El banco de arranque ejecutó 90 navegaciones con pedidos ficticios sin fotos, cinco rondas por escenario y orden alternado. Usa Chromium con red y CPU limitadas y Auth y Firestore simulados. Aísla el arranque en el Resumen de la primera carga de un listado con referencias, medida arriba.

| Perfil | Modalidad | Primera interacción, ms (base → candidata) | Diferencia pareada, ms | Primer render, ms (base → candidata) |
|---|---|---:|---:|---:|
| Escritorio, 500 | Frío | 403 → 415 | +7 | 3,8 → 4,1 |
| Escritorio, 500 | Caché | 135 → 146 | −16 | 1,7 → 1,9 |
| Escritorio, 500 | Sin red | 155 → 137 | −9 | 1,8 → 2,0 |
| Gama media simulada, 500 | Frío | 960 → 956 | −29 | 12,7 → 10,5 |
| Gama media simulada, 500 | Caché | 374 → 368 | −20 | 6,4 → 5,4 |
| Gama media simulada, 500 | Sin red | 365 → 366 | −22 | 7,2 → 7,0 |
| Gama baja simulada, 100 | Frío | 1.489 → 1.511 | −20 | 22,4 → 22,8 |
| Gama baja simulada, 100 | Caché | 692 → 747 | +12 | 11,9 → 14,6 |
| Gama baja simulada, 100 | Sin red | 708 → 732 | +35 | 11,8 → 10,6 |

La diferencia pareada es la mediana de la resta en cada ronda. El mayor aumento del primer render fue 2,7 ms. La diferencia de +35 ms sin red en gama baja coincidió con 37 ms de aumento antes de iniciar Auth. El arranque en esta prueba no solicita miniaturas.

Se repitieron 30 aperturas de gama baja con un tercer origen de código oficial idéntico. Sin red, la candidata quedó en −4 ms de diferencia pareada y los dos orígenes oficiales variaron 106 ms. Con caché, la candidata quedó en +48 ms y el control oficial en +4 ms. En ese caso las medianas de primer render fueron 12,5 ms en la base y 13,2 ms en la candidata. El aumento de la primera interacción con caché queda pendiente de medición física. El banco no activó la cola de miniaturas en ninguna de esas reaperturas.

```bash
git worktree add --detach /tmp/pedidos-base-37017 fb09ddbabf75e5358692a9edd0f5056c95f09e0c
VARIANTES=base,pr CASOS=pc:500,medio:500,bajo:100 REPETICIONES=5 \
  node scripts/medir-rendimiento.mjs . /tmp/pedidos-base-37017
VARIANTES=base,control,pr CASOS=bajo:100 MODOS=cache,offline REPETICIONES=5 \
  node scripts/medir-rendimiento.mjs . /tmp/pedidos-base-37017
MINIATURAS_CAPTURAS=/tmp/pedidos-miniaturas npm run test:navegador
```

## Actualización PWA

Se verificó el cambio a `pedidos-v197` desde `pedidos-v196` en Chromium de escritorio y el perfil Pixel 7. La reapertura en modo avión conservó el valor de prueba del almacenamiento local y permitió la primera conversión HEIC offline.
