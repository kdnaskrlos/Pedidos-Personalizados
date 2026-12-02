# Restauración de v3.70.12

El propietario decidió retirar los cambios funcionales de v3.70.13 a v3.70.18. La rama de restauración parte de v3.70.18 (`3141998e252679e46d2a378016e5a2cf7218b90b`) y recupera el estado funcional exacto de `1da18f0fba1e86aeb8965a539b3cc2e9a878efed`. El único ajuste al código histórico de la aplicación es el identificador de caché `pedidos-v198`. Se conservan las versiones anteriores, sus auditorías y el historial de Git.

## Compatibilidad

La comparación de ambos commits confirmó que `cola-local.mjs`, `pedidos-sync.mjs`, `pagos.mjs`, los módulos de notificaciones, las reglas, las funciones y la configuración de Firebase son idénticos. También se mantienen las claves y los formatos de borradores y copia local, los IDs de las referencias y la asignación de originales y miniaturas. La restauración solo cambia lo que se sirve al cliente. Los documentos de pedidos, imágenes y usuarios permanecen en Firestore y las imágenes existentes conservan sus bytes originales.

Al activar el worker, el navegador sustituye `pedidos-v197` por `pedidos-v198`. El proceso conserva `libs-v1`, `pedidos-push-v1`, Local Storage e IndexedDB. Una vez instalado el worker, se puede reabrir el cliente sin red. La primera actualización requiere conexión para descargar el shell. Los dispositivos que ya estaban offline conservan la versión que tengan hasta que puedan recibir la actualización.

## Prueba de migración

El escenario de navegador sirve los archivos de v3.70.18 desde el commit oficial, con la configuración sustituida por el proyecto local de emuladores `demo-pedidos-codex`. Inicia sesión en escritorio y Pixel 7 simulado, crea operaciones sin red y guarda un borrador con imagen. Instala el worker restaurado en el mismo origen, vuelve a desconectar y comprueba la versión y los datos locales antes de reconectar. Las pruebas restantes usan el cliente restaurado y datos ficticios.

En Chromium de escritorio y Pixel 7 simulado, el cliente restaurado abrió sin red, mostró el borrador con su imagen y recuperó las operaciones pendientes. Al reconectar, el escenario comprobó el envío único de cada pedido, la numeración y el acceso al detalle con sus referencias. También se verificó la primera conversión HEIC offline después del cambio de worker. Queda pendiente la comprobación en dispositivos físicos antes de publicar.
