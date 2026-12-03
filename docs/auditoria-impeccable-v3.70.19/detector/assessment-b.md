# Evaluación B · Detector y navegador

Objetivo `index.html`, slug `index-html`, versión oficial v3.70.19 en `6ff7ccd706ab390baceca66481f632727352804e`. Skill Impeccable 4.3.1, motor `0.1.5` según `engine-probe`, salida CLI `--version` `4.0.0`. No existe `.impeccable/critique/ignore.md`. Evaluación independiente de A. La ejecución usó el proyecto emulado `demo-pedidos-codex`, con datos ficticios.

## Detector de código

`impeccable detect --json index.html`: código 2, **1 aviso, 0 errores**. `dark-glow` (Glowing shadow accents, categoría `slop`) en `index.html`, con `line: 0` y la descripción `Colored box-shadow glow (#dc2626) on dark page`. No corresponde atribuirle una línea real. `#dc2626` es el token claro `--err` en la línea 34 y aparece en otros usos de color, como las líneas 988 y 1071. No aparece como color de un `box-shadow` escrito en el archivo. El navegador confirmó la misma familia de aviso en los indicadores de urgencia, cuyo color realmente es `#ef1f1f` en `.oc2-urgi` (`index.html:781–783`) y `@keyframes urgc` (`index.html:760`).

## Detector de navegador

Chromium 156.0.8078.79, 1440 × 900, cinco pestañas nuevas dentro de un contexto local separado. La prueba previa cambió `document.title` y ejecutó un `<script>` agregado al DOM. `detect.js` devolvió HTTP 200 y ejecutó el detector en las cinco vistas. Las capturas muestran las marcas donde hubo coincidencias. Las pestañas se rotularon `[Human]` en la ejecución de Chromium headless. Se cerraron al terminar y no hay overlay abierto al usuario.

| Vista observada | Tema | Grupos en consola | Coincidencias por regla |
| --- | --- | ---: | --- |
| Acceso | Claro | 0 | 0 |
| Resumen | Claro | 3 | 1 `undersized-ui-text`, 1 `tiny-text`, 1 `overused-font` |
| Pedidos, Pendientes | Oscuro | 81 | 59 `ai-color-palette`, 16 `side-tab`, 3 `dark-glow`, 2 `undersized-ui-text`, 1 `low-contrast`, 1 `overused-font` |
| Avisos | Oscuro | 19 | 15 `side-tab`, 2 `low-contrast`, 2 `undersized-ui-text`, 1 `overused-font` |
| Nuevo pedido, Personalizado, Cliente | Claro | 6 | 2 `undersized-ui-text`, 1 `low-contrast`, 1 `tiny-text`, 1 `gpt-thin-border-wide-shadow`, 1 `overused-font` |

109 grupos y 111 ocurrencias de reglas. El contador tiene dos avisos simultáneos en Pedidos y en Avisos. Las coincidencias de los listados dependen de cuántos pedidos están renderizados. La primera pasada dio 4, 76 y 15 en Resumen, Pedidos y Avisos. En la pasada de confirmación, Resumen se capturó en un estado sin pedidos visibles, Pedidos y Avisos tenían más filas que el primer pase. Se comprobó el clic de `Nuevo pedido` a través del selector de tipo antes de medir el formulario.

### Hallazgos comprobados

- El contador de **Avisos** en tema oscuro usa blanco sobre `#f87171`, **2.8:1**, y texto de **10.5 px** (`index.html:42,67,1901,1910`). Se reprodujo en Pedidos y Avisos. Cuenta información operativa de la navegación. Corregir ambos aspectos en el componente compartido.
- **Ver** en la tarjeta de pedidos editados, sección Avisos oscura, usa `#db2777` sobre `#231c29`, **3.6:1** a 14 px (`index.html:831,834,1925`). Es la pista que indica que la tarjeta abre el listado revisable.
- El **1** del paso activo de Nuevo pedido → Personalizado usa blanco sobre `#0d9488`, **3.7:1** a 12 px (`index.html:307–309,1343–1345`). El nombre Cliente permanece visible. La diferencia de contraste sigue aplicando al número pequeño y afecta a la indicación de progreso.
- La versión lateral está a **10 px** (`index.html:69`) y el pie de Resumen a **11 px** (`index.html:447,2322`). Son metadatos de soporte. En Nuevo pedido el detector los volvió a marcar detrás del modal, junto con el contador de Avisos. Prioridad menor y sin incidencia en los campos del formulario. El mínimo de la regla es un criterio de legibilidad del detector.

### Avisos que requieren contexto

- Las 59 incidencias de `ai-color-palette` provienen del mismo turquesa de **Personalizado** y cuentan también el SVG y sus trazos/círculos por separado. Los 16 + 15 `side-tab` corresponden al borde de la categoría, turquesa para **Personalizado** y naranja para **Sublimación completa** (`index.html:392,516,1343–1345`). La etiqueta de estilo genérico no representa 90 problemas de diseño. Pedidos tiene títulos y pictogramas además del color. Las filas de Avisos mezclan tipos y sólo ofrecen el borde como pista de tipo antes de abrir el detalle (`index.html:2641–2652`). Si hace falta reconocer el tipo allí, complementar el borde con texto o un pictograma identificable.
- `overused-font` en cuatro vistas describe la frecuencia de Plus Jakarta Sans (`index.html:26,28–35`), que es la tipografía especificada del producto. No aporta evidencia de un problema funcional ni justifica cambiarla por sí sola.
- En el modal, `gpt-thin-border-wide-shadow` identifica el borde de 1 px y sombra neutra de desenfoque 50 px (`index.html:164`). La elevación cumple aquí una función de separación sobre el fondo atenuado. Considerarlo un aviso contextual de estilo.
- Los tres halos `dark-glow` ocurren únicamente en los iconos Urgente de las tarjetas observadas y tienen una función semántica. Pueden conservarse el icono y el contraste mientras se reduce, si se busca menos ruido visual, el pulso continuo `urgc 1.6s`; el CSS ya lo deshabilita con `prefers-reduced-motion` (`index.html:781–783`).

El servidor temporal de Impeccable se detuvo con `impeccable live-server stop --keep-inject` desde el directorio aislado y se verificó que el puerto 18404 dejó de responder. Solo se conserva evidencia de la evaluación. El servidor de la app lo administra la evaluación principal.

Evidencia local en este directorio. `detect.json` contiene el resultado del CLI. `browser.json` conserva reglas por elemento, selectores, colores calculados y mensajes de consola. Cada vista tiene captura original y captura con el detector (`01-acceso` a `05-nuevo-pedido`).
