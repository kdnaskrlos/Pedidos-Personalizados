# Segunda auditoría de arranque y referencias — v3.70.14

## Base verificada

v3.70.13 publicada desde `4bb0554a7969cd8f516a51d2092a3e060ecf698a`. PR #21 fusionado, CI 46810208576 y Pages 46810771878 exitosos. La documentación anterior aún describía una candidata. La revisión de código confirma tipografía local sin bloqueo, copia de arranque asociada al UID, render agrupado en requestAnimationFrame, cambios incrementales de Firestore, carga por proximidad, visor progresivo y caché de fotos limitada a 8 MiB / cuatro lecturas.

## Hallazgos pendientes de medición física

- El ensayo anterior simula Pixel 7 en CPU de PC, Auth y Firestore simulados. No mide la CPU, almacenamiento, radio, latencia ni restauración real de sesión del teléfono. No permite atribuir la lentitud observada a una sola causa.
- Arranque: Firebase Auth y Firestore son imports estáticos; se espera restaurar Auth y, sin copia de sesión válida, el perfil autorizado. No se elimina ninguna comprobación de permisos.
- La copia local completa se deserializa sincrónicamente con JSON.parse después de Auth. Con historial grande puede ocupar el hilo principal. No se cambia el modelo de persistencia sin medir tamaño y duración reales.
- Las siete escuchas del administrador, el primer snapshot completo y el render del resumen siguen siendo trabajo de arranque. No se pagina ni difiere información de permisos, calendario o estadísticas sin una prueba representativa.
- Shell anterior incluye la raíz y index.html (342.435 bytes cada uno sin compresión). Ambas rutas navegan usando index.html. Se unifica su precarga y resolución; ahorra una solicitud y una copia de unos 342 kB sin comprimir al instalar/actualizar, no en cada reapertura. Se mantiene la precarga del HEIC de ~2 MiB para conservar conversión offline.
- El original de referencia anterior era máximo 1600 px, WebP .80/JPEG .82, objetivo 380.000 caracteres data URL (~280 kB). Miniatura 240 px/.70.

## Candidata

Compresión de nuevas fotos y ediciones: 1200 px máximo sin ampliar, WebP .72, JPEG .75 cuando WebP no es compatible; miniatura 240 px/.60. Objetivo 200.000 caracteres data URL, aproximadamente 150 kB binarios; si es necesario se reduce resolución/calidad de forma progresiva. No es un mínimo de 100 kB ni una garantía absoluta: se conserva el límite de seguridad existente. Una imagen cuadrada a 1200 px tiene 43,75 % menos píxeles que a 1600 px; la reducción de bytes depende del contenido. Las imágenes históricas, borradores ya guardados y archivos maestros no se migran. Menor nitidez al ampliar es una contrapartida aceptada para referencias.

La regresión Chromium cubre dimensiones, ruido sintético de alta complejidad, peso y JPEG de compatibilidad, miniaturas y visor histórico de 1600 px. La migración del worker verifica la eliminación de v191 conservando IndexedDB y caché push. Se conserva HEIC y su prueba existente. No se modifican Firebase, reglas, funciones, cálculos, notificaciones, permisos ni los pedidos del usuario. No se declara nueva mejora de tiempo ni reducción real de bytes en producción hasta ejecutar mediciones.

## Protocolo de verificación

CI existente: unitarias, reglas/transacciones en emuladores, navegador, PWA, HEIC, recorte, cola offline y roles. Comparar una reapertura normal y una instalación en frío en el mismo teléfono, cuenta y red, tres veces cada una; distinguir primer contenido visible, lista operable y sincronización. Medir duración de restauración Auth, parseo de copia local, primer snapshot y render, con CPU real y sin información de clientes. Abrir referencias antiguas y subir nuevas fotos representativas de textos pequeños, mockups y fotos complejas; comprobar zoom, descarga, recorte y offline. Registrar los tamaños reales antes/después, sin estimar ahorro de facturación a partir de una sola imagen.
