# Estado actual de Pedidos Personalizados

## Fase 1 de la auditoría · 3 de diciembre de 2026

- Base funcional verificada en `origin/main`: **v3.70.19**, `6ff7ccd`. Candidata en `fix/auditoria-fase-1` para revisión. El número de versión y la caché PWA se mantienen.
- Abrir WhatsApp o Recordar conserva el estado y las fechas del pedido. La confirmación explícita de aviso usa la cola de Firestore y Deshacer. Cancelar la recuperación conserva los datos y las imágenes del borrador. Descartarlo requiere confirmación. [Guía de uso](../GUIA.md#avisar-que-un-pedido-está-listo)
- [Auditoría de referencia](https://github.com/kdnaskrlos/Pedidos-Personalizados/blob/audit/impeccable-v3.70.19/docs/auditoria-impeccable-v3.70.19/README.md) · [Validación de la fase 1](BITACORA.md#2026-12-03--fase-1-de-la-auditoría)

## Antecedentes

- Actualización del 2 de diciembre de 2026.
- Repositorio `kdnaskrlos/Pedidos-Personalizados`. Base oficial publicada **v3.70.12** en `993c844f367ab74321b251d9542ba0e40720d415`, caché `pedidos-v198`. La restauración reemplazó el código funcional de v3.70.18 y conservó su historial. [GitHub Pages](https://kdnaskrlos.github.io/Pedidos-Personalizados/) · [Restauración](restauracion-v3.70.12.md)
- Candidata **v3.70.19** en `codex/v3.70.19-aviso-manual`, pendiente de revisión y autorización de publicación. Añade el aviso manual a **¡Pedido listo!** y al detalle. El seguimiento sobrevive al cierre completo en el mismo perfil del navegador. Reabrir y Entregado esperan la resolución de la escritura y el pedido pasa a **Sin retirar** cuando Firestore confirma la escritura. La instalación actualiza el HTML en el mismo espacio de caché `pedidos-v198`. [Flujo de aviso](../GUIA.md#avisar-que-un-pedido-está-listo) · [Bitácora](BITACORA.md)
- En la comparación controlada, la reapertura fue entre 64 % y 75 % más rápida en PC y entre 65 % y 68 % en el perfil móvil. Las mediciones usan Chromium y datos ficticios. [Resultados completos](rendimiento-v3.70.13.md#mediciones)
- Avisar y Recordar respetan la plantilla configurada; solo incluyen detalle, saldo o total cuando se solicita mediante su variable. No se cambian cálculos, Firebase ni notificaciones.

## Incidencia de notificaciones en móvil

El propietario confirmó que escritorio funciona y que el interruptor móvil se apaga tras un tiempo en v3.70.11. Se reprodujeron una lectura temporal de permiso `default`, una sesión aún sin restaurar y un rechazo de IndexedDB al recibir un mensaje de BroadcastChannel. v3.70.12 conserva la intención, separa permiso y registro y añade 100 eventos locales consultables y copiables. Sigue pendiente identificar el desencadenante en el teléfono y verificar FCM real. [Auditoría y protocolo](notificaciones-push.md#v37012--incidencia-del-interruptor-móvil)

## Auditoría de v3.70.7

La candidata distingue la intención persistida en IndexedDB de la verificación del registro. La auditoría corrigió la falsa activación tras un arranque sin red y la baja ignorada durante una renovación. Usa caché de aplicación `pedidos-v185`. Pendiente de comprobación física en Android e iOS. [Investigación y pruebas](notificaciones-push.md) · [PR #15](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/15)

## Alcance de v3.70.6

- Entrega desde la base v3.70.5, con diseño y publicación aprobados por el propietario. [PR #14](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/14) · [Issue #13](https://github.com/kdnaskrlos/Pedidos-Personalizados/issues/13)
- Resumen PNG según el tipo real, datos administrativos reducidos y precio unitario visible solo en partidas de más de una unidad. El detalle interno conserva la trazabilidad.
- Las partidas del detalle y del PNG se ordenan por el catálogo de niños, adultos y plus. Los empates conservan el orden de origen y las tallas fuera del catálogo se muestran al final. El almacenamiento y el formulario de edición conservan el orden original.
- El botón de búsqueda restaura los filtros y el foco. El botón de edición del visor se alinea debajo de la foto visible. Caché PWA `pedidos-v183`.

## Evidencia y operaciones de v3.70.6

- Verificación local con Node 24, Java 21, Chromium y el proyecto de emuladores `demo-pedidos-codex`. Pasaron 27 pruebas unitarias, 18 de Firestore y 5 de navegador. Se comprobó la carga de Cloud Functions con ese mismo ID. El resultado del workflow remoto se consulta en el PR.
- La galería de aprobación incluye capturas de escritorio y móvil y los PNG de ambos tipos, con datos ficticios. [Galería](../demo/v3706/index.html)
- GitHub Pages publica desde la raíz de `main`. La actualización de la PWA pasa de `pedidos-v182` a `pedidos-v183`. [Sitio](https://kdnaskrlos.github.io/Pedidos-Personalizados/)
- Los cambios se limitan a este repositorio y excluyen Firebase, sus reglas, índices, funciones y datos.

## Verificación de la publicación oficial

La evidencia de CI y la revisión fusionada figuran en el PR. El sitio y su service worker permiten comprobar la versión servida.
