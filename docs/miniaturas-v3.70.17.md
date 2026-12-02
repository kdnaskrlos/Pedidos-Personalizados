# Miniaturas entre listados en v3.70.17

Base oficial v3.70.16, commit `0b0ff47e1c307a0a4d523475438b29b8a26e88cb` y caché PWA `pedidos-v195`.

## Causas reproducidas

- **Expulsión y nueva lectura.** El límite de 5 MiB de miniaturas se agotó antes que el límite de entradas. En ambas pruebas solo quedaron 98 referencias disponibles tras recorrer todos los pedidos. Al regresar se midieron nuevas llamadas al lector de Firestore. Mantener el presupuesto de originales separado, como en v3.70.16, no evitaba expulsiones entre miniaturas.
- **Reconstrucción del DOM.** Con dos referencias que sí cabían en memoria, v3.70.16 repuso el atributo `src` y reconstruyó ambos elementos en cada regreso. La comprobación de identidad del nodo falló aun con `src` correcto. Un elemento nuevo solicita al navegador sus datos de imagen y la decodificación puede depender de sus cachés internas. Los huecos capturados en el recorrido grande coincidieron con expulsiones y nueva lectura. La prueba aislada de identidad no atribuye esos huecos a la decodificación por sí sola.
- **Invalidaciones y redibujos.** La retirada de una referencia vaciaba la caché completa. El diálogo de cambios del equipo también reconstruía su lista cada 1,5 s aun con el mismo contenido.

## Corrección

Se reutilizan los elementos de imagen ya cargados cuando quedan separados de su vista. Se copian los atributos de la vista de destino para conservar estilos y acciones. Una ventana superpuesta puede compartir el dato sin quitarle su elemento al listado de fondo. Cuando queda el dato y se ha descartado el nodo, el navegador recibe de inmediato la fuente local y difiere las imágenes fuera de pantalla. Las referencias nuevas siguen solicitándose al entrar en el margen visible. La lógica común cubre tarjetas, resultados de búsqueda, calendario, lista de cambios del equipo, detalle y edición. Las filas de Avisos que ya carecían de miniatura conservan su diseño.

Se mantienen hasta 640 miniaturas o 32 MiB de cadenas y hasta 64 originales o 3 MiB. El grupo de nodos conserva hasta 64 imágenes cargadas o 12 MiB de píxeles estimados. Los presupuestos se llenan al visitar referencias. Los originales grandes y las sesiones que superen el presupuesto todavía pueden requerir una nueva lectura. La sesión y el perfil activo se comprueban antes de recuperar una imagen. Una referencia retirada cancela sus lecturas pendientes y elimina su original, miniatura y nodo. Cambiar de cuenta o de permisos vacía todos los grupos. La caché permanece en memoria y la cola conserva la deduplicación y el límite de cuatro lecturas.

## Recorridos con animación

Chromium de escritorio con 100 pedidos y Pixel 7 simulado con 500. Los pedidos ficticios se distribuyeron entre Personalizado y Sublimación, pendientes y entregados. La prueba desplazó todos los listados, regresó dos veces desde Avisos, buscó, cambió filtros y abrió el calendario y el diálogo de cambios del equipo. Las 600 referencias fueron WebP de 240 × 240, calidad 60 % y unos 20 kB por imagen en promedio. El lector de fotos fue simulado y contó cada llamada de la aplicación. La latencia simulada del retorno permite distinguir una nueva consulta de un acierto inmediato. Las cifras no son facturación ni tráfico de Firebase de producción.

Se congeló la animación existente en 80–85 ms para capturar píxeles de la miniatura con la transición visible. En cada tamaño se inspeccionaron dos entradas al listado, una al calendario y una al diálogo de cambios del equipo. La revisión de las capturas confirmó los huecos en listado y calendario de v3.70.16. La candidata mostró las imágenes en los ocho fotogramas examinados.

| Medición | 100 pedidos, base → candidata | 500 pedidos, base → candidata |
|---|---:|---:|
| Solicitudes iniciales al lector | 100 → 100 | 500 → 500 |
| Expulsiones al terminar el desplazamiento | 2 → 0 | 402 → 0 |
| Solicitudes adicionales hasta la última captura | 2 → 0 | 2 → 0 |
| Fotogramas con la miniatura visible | 1 de 4 → 4 de 4 | 1 de 4 → 4 de 4 |
| Datos retenidos, MiB estimados | 5,0 → 5,1 | 5,0 → 25,5 |
| Heap JS tras el desplazamiento y la recolección, MiB | 6,2 → 6,3 | 6,7 → 17,0 |

La candidata retuvo 54 nodos al terminar el desplazamiento en cada caso, unos 11,9 MiB de píxeles estimados. Esta cifra no mide la memoria del decodificador ni la GPU. El heap incluye la aplicación y el banco de pruebas. Para guardar los fotogramas durante una ejecución se puede usar `MINIATURAS_CAPTURAS=/tmp/pedidos-miniaturas npm run test:navegador`. Falta comprobar el comportamiento en dispositivos físicos, especialmente Safari en iOS.

## Arranque frente a v3.70.16

Se midieron 90 aperturas del banco existente, con cinco rondas alternadas en cada combinación. El banco usa pedidos sin referencias y simula Auth y Firestore. El recorrido visual anterior cubre los pedidos con miniaturas. La reserva de nodos se llena después de que las imágenes visitadas se cargan.

| Perfil | Modalidad | Primera interacción, ms (base → candidata) | Diferencia pareada, ms | Primer render, ms (base → candidata) |
|---|---|---:|---:|---:|
| Escritorio, 500 | Frío | 388 → 406 | −19 | 3,7 → 3,7 |
| Escritorio, 500 | Caché | 160 → 155 | −6 | 1,8 → 2,2 |
| Escritorio, 500 | Sin red | 139 → 136 | −3 | 2,1 → 2,2 |
| Gama media simulada, 500 | Frío | 890 → 932 | +42 | 9,1 → 10,1 |
| Gama media simulada, 500 | Caché | 382 → 361 | −38 | 6,5 → 6,5 |
| Gama media simulada, 500 | Sin red | 352 → 383 | +32 | 5,8 → 7,4 |
| Gama baja simulada, 100 | Frío | 1.491 → 1.504 | −11 | 24,3 → 28,3 |
| Gama baja simulada, 100 | Caché | 781 → 749 | −60 | 10,9 → 14,5 |
| Gama baja simulada, 100 | Sin red | 704 → 665 | −4 | 11,5 → 12,0 |

La diferencia pareada es la mediana de la resta en cada ronda. El mayor aumento del primer render fue de 4 ms. En frío con gama media, parte del retraso precedió a Auth (414 → 447 ms).

En 30 aperturas adicionales se repitieron los dos aumentos mayores con un tercer origen que sirvió el mismo código oficial. En frío, las medianas de interacción de base, control y candidata fueron 940, 936 y 966 ms. Las diferencias pareadas del control y la candidata fueron −54 y −60 ms. Sin red, las medianas fueron 468, 455 y 441 ms, con diferencias pareadas de −13 y −34 ms. Los aumentos iniciales de +42 y +32 ms no se repitieron en la comparación pareada.

```bash
git worktree add --detach /tmp/pedidos-base-37016 0b0ff47e1c307a0a4d523475438b29b8a26e88cb
VARIANTES=base,pr CASOS=pc:500,medio:500,bajo:100 REPETICIONES=5 \
  node scripts/medir-rendimiento.mjs . /tmp/pedidos-base-37016
VARIANTES=base,control,pr CASOS=medio:500 MODOS=frio,offline REPETICIONES=5 \
  node scripts/medir-rendimiento.mjs . /tmp/pedidos-base-37016
```

## Actualización PWA

Se verificó el cambio del worker `pedidos-v195` al `pedidos-v196` en Chromium de escritorio y el perfil Pixel 7. La reapertura en modo avión conservó el valor de prueba del almacenamiento local y permitió la primera conversión HEIC offline.
