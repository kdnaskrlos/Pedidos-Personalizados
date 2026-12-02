# Auditoría de rendimiento de v3.70.13

Base oficial v3.70.12 en `1da18f0fba1e86aeb8965a539b3cc2e9a878efed`. Candidata v3.70.13 con caché `pedidos-v191`.

## Hallazgos y decisiones

| Área | Hallazgo en v3.70.12 | Cambio en v3.70.13 |
|---|---|---|
| Primera presentación | El HTML podía quedar oculto mientras esperaba las fuentes, con plazos de 1.200 y 2.500 ms. | Plus Jakarta Sans variable en WOFF2 local con licencia OFL, precarga latina y `font-display: swap`. Desaparece la barrera de tipografía. El plazo de 2.500 ms de reintento de datos y el de 1.200 ms de conciliación de escrituras tienen propósitos independientes. |
| Sesión y recursos | Se leía la copia de arranque incluso si Auth confirmaba que no había usuario. Se probaba WebP al ejecutar el módulo. | Se lee la copia al recibir un UID y se verifica su pertenencia antes de mostrarla. Se conserva la comprobación de perfil activo y permisos. WebP se detecta al codificar la primera foto. |
| Firestore | Cada snapshot de pedidos reconstruía todas las subconsultas. Las entregas de metadatos podían iniciar la misma alineación de contadores. | Primer snapshot aceptado completo y después `docChanges()`. Se conservan las consultas y el orden de precedencia, incluida una baja en una sola subconsulta que todavía coincide con otra. Se repite la alineación cuando cambia el máximo confirmado o la operación anterior falla. La importación explícita comprueba sus límites en una transacción. |
| Renderizado | Resumen, avisos y pestañas repetían filtros, cálculos y ordenamientos sobre la misma colección. | Se reutilizan resultados mientras coincidan colección, ajustes y minuto. Pedidos filtra una vez por tipo y omite reconstrucciones por metadatos sin cambios visibles. |
| Copia local | Se serializaba de nuevo al pintar aun con los mismos datos. | Se evita guardar estados iguales por referencia y se programa la escritura en tiempo ocioso. La copia sigue usando el formato anterior con alternativa compacta ante cuota. La persistencia de Firestore en IndexedDB, los borradores, la cola y las fotografías locales conservan su propio almacenamiento. |
| Miniaturas | La vista recorría y solicitaba todas las referencias de una vez. El detalle descargaba originales. | IntersectionObserver con margen de 160 px en listas, calendario, avisos, detalle y edición. Una miniatura inexistente permite intentar el original sujeto a sus permisos y se recuerda 60 s. |
| Visor y memoria | La apertura esperaba todas las imágenes y la caché en memoria no tenía límite. | Apertura inmediata, miniatura provisional disponible, original seleccionado primero y precarga de anterior y siguiente. LRU de 256 entradas y 8 MiB estimados en cadenas, deduplicación y hasta cuatro lecturas concurrentes. Cambiar de pedido o de sesión invalida las solicitudes obsoletas de la interfaz. |
| Codificación | Canvas devolvía Base64 de forma síncrona después del escalado. | Se usa `toBlob` y FileReader con alternativa de compatibilidad. Se preservan las dimensiones, calidades, orientación, límites de la codificación, almacenamiento y conversión HEIC en su worker. |
| PWA | Las peticiones del shell repetían trabajo de red tras acertar en la caché. Los módulos podían reemplazarse uno por uno. | El worker usa los archivos precargados de una versión. La actualización instala el conjunto, conserva el control de recarga durante el trabajo y registra el cambio en el historial push. |

Se revisaron las suscripciones de anuncios, equipo, ajustes, respaldos y estado global. Cada una tiene un uso distinto. Las reglas, los índices, las funciones, las consultas por permisos y el protocolo push se conservan. Se conserva el acceso simultáneo al historial, calendario, estadísticas y búsquedas. Paginar Firestore exigiría revisar esos consumidores y el presupuesto de lecturas. Una caché materializada adicional en IndexedDB duplicaría la persistencia del SDK y requeriría su propio control de permisos y migración.

La lista larga conserva su estructura, búsqueda completa y desplazamiento. Virtualizar tarjetas de altura variable requiere comprobar foco, navegación y retorno de desplazamiento en dispositivos físicos. El decodificador HEIC de 2 MiB sigue en la precarga para permitir su primer uso sin conexión. El dibujo de Canvas sigue en el hilo principal y la codificación usa la API asíncrona cuando está disponible. Migrar a binario reduciría el crecimiento de Base64, aproximadamente 33 % antes de JSON, pero exigiría una estrategia de permisos, funcionamiento offline y migración de fotografías. 

El límite de caché cubre las cadenas retenidas por el módulo. El navegador gestiona los píxeles decodificados y las miniaturas presentes en la pantalla. Las solicitudes que aún están en cola se descartan al cerrar o alejarse de una referencia. Una lectura ya iniciada puede terminar en el SDK y su resultado se ignora cuando la vista o la sesión dejan de autorizarlo.

## Mediciones

El programa usa Chromium real, datos ficticios, servidor HTTP local, Cache Storage y worker reales. Las respuestas de Auth, Firestore y las fotos están simuladas. El plazo de respuesta de Auth y cada snapshot es 20 ms en PC y 180 ms en el perfil móvil. Las referencias simulan 40 ms y 300 ms, respectivamente. El perfil móvil es Pixel 7 de Playwright en la misma máquina Linux. Las solicitudes externas se bloquean.

```bash
git worktree add --detach /tmp/pedidos-v37012 1da18f0fba1e86aeb8965a539b3cc2e9a878efed
node scripts/medir-rendimiento.mjs /tmp/pedidos-v37012 > /tmp/medicion-v37012.json
node scripts/medir-rendimiento.mjs . > /tmp/medicion-v37013.json
```

## Validación física antes de publicar

1. Servir la base y la candidata con HTTPS en un origen de pruebas, conectadas a un proyecto de pruebas y con datos ficticios. Instalar la base en Chrome o Edge de escritorio, Chrome en Android y Safari en iOS como app de inicio. Entrar con una cuenta de prueba por dispositivo y habilitar avisos.
2. Abrir la base recién instalada y reabrirla con caché. Repetir con conexión limitada y anotar cuánto tarda la primera interacción. Comprobar tipografía, listas, calendario, filtros y regreso a la posición anterior. Repetir con la candidata y registrar modelo físico, SO y navegador.
3. Crear un pedido y un borrador con fotos sin red. Cerrar y reabrir la PWA, suspenderla, recuperar la conexión y comprobar que el pedido se sincroniza una sola vez. Revisar pagos, saldo, numeración y conservación del borrador.
4. En el mismo origen, servir la candidata mientras hay una edición abierta. Comprobar que la recarga espera una oportunidad segura y que la versión pasa a v3.70.13 y la caché a `pedidos-v191`. Verificar una reapertura sin red y que las operaciones y sesiones locales siguen disponibles.
5. Abrir pedidos sin fotos, con una foto histórica sin miniatura y con seis fotos, incluidas HEIC. Desplazarse, cambiar referencias con rapidez, cerrar durante una descarga y volver a abrir. Verificar encuadre, gestos, zoom, recorte, giro, descarga individual, PNG y conservación de la imagen completa. Repetir después de cambiar de cuenta o revocar acceso al pedido de prueba.
6. Confirmar en Ajustes o Mi cuenta que la intención de notificaciones y el diagnóstico sobreviven a la actualización. Probar un aviso real en ambos dispositivos del entorno de pruebas, suspender, bloquear, reiniciar y recuperar la conexión. Verificar que apagar en un equipo no apaga el otro y que cerrar sesión impide entregas de la cuenta anterior. Comparar el historial local sin copiar identificadores, tokens ni información de clientes. [Protocolo push](notificaciones-push.md)
