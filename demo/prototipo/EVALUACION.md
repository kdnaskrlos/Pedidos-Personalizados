# Evaluación del prototipo

3 de diciembre de 2026. Aplicación oficial v3.70.19 en `6ff7ccd`. El prototipo incorpora como punto de partida los flujos corregidos de avisos y borradores del PR #29, revisión `2fa87ba`. El HTML se construyó y evaluó fuera de la aplicación oficial.

## Critique · 30/40 antes del pulido

Dos revisiones independientes en contextos nuevos de Chromium. La evaluación A valoró el diseño y los recorridos. La evaluación B ejecutó Impeccable 4.3.1, motor 0.1.5, tanto en el archivo como en cinco vistas renderizadas. Los números corresponden a esa pasada independiente.

| Heurística | Nota |
|---|---:|
| Visibilidad del estado | 3/4 |
| Correspondencia con el trabajo real | 4/4 |
| Control y libertad | 3/4 |
| Consistencia y estándares | 3/4 |
| Prevención de errores | 3/4 |
| Reconocimiento | 3/4 |
| Flexibilidad y eficiencia | 3/4 |
| Estética y minimalismo | 3/4 |
| Diagnóstico y recuperación | 3/4 |
| Ayuda y documentación | 2/4 |

La revisión destacó las entregas prioritarias, el seguimiento diferenciado y la adaptación real de las filas y la navegación a móvil. Las tareas más útiles al abrir la aplicación son identificar lo vencido y resolver los pedidos pendientes de aviso. La ayuda permanece centrada en los pasos del formulario, los nombres de las acciones y el panel de prueba.

El detector CLI produjo dos avisos en el artefacto. `overused-font` corresponde a Inter, una decisión de legibilidad y consistencia. `dark-glow` señaló CSS heredado, sin reproducirse en las cinco vistas que revisó el detector. En la primera pasada, el detector de navegador sí encontró texto funcional de 10 px en móvil. El contador y las etiquetas de fecha y estado se ampliaron después.

## Audit · 16/20

| Dimensión | Nota | Evidencia y límite |
|---|---:|---|
| Accesibilidad | 3/4 | axe no detectó infracciones WCAG A/AA en 28 comprobaciones de vistas y perfiles. Teclado, foco inicial, Escape y campos inválidos probados. Falta validación con lector de pantalla físico y de todas las combinaciones de contenido. |
| Rendimiento | 3/4 | Un solo archivo de 2,48 MB con la fuente y el decodificador HEIC. Sin solicitudes de recursos durante los recorridos probados. La portabilidad aumenta el tamaño del archivo. |
| Temas | 3/4 | Paletas diferenciadas, persistencia y contraste comprobados en vistas base. Algunos componentes y casos extremos heredan estilos de la aplicación de origen. |
| Responsive | 4/4 | Navegación inferior y filas reorganizadas en móvil, con pruebas a 320, 390 y 1440 px. No hubo desbordamiento horizontal en las 28 comprobaciones. |
| Integridad | 3/4 | Formularios y cálculos conservan los recorridos del taller. El prototipo implementa respuestas locales para servicios externos. La persistencia depende del almacenamiento del navegador. |

## Polish · cambios incorporados

- Descarga PNG visible y probada en móvil.
- «Vencidos» abre la lista filtrada, con acceso independiente a Avisos.
- Simulación tiene nombre accesible en la barra móvil. Los diálogos aíslan el fondo. El formulario enfoca el primer control inválido y asocia los errores con sus campos.
- «Crear aviso» queda como acción secundaria. La barra móvil concentra la acción de alta y oculta el botón redundante en el encabezado.
- Estado y fecha ganan tamaño en móvil. En Avisos, el nombre del tipo acompaña al pedido y abrir el detalle, WhatsApp y confirmación son controles hermanos.

## Pruebas ejecutadas

Chromium headless, tamaño de escritorio 1440 px, móvil emulado a 390 px y prueba de ancho a 320 px. Se inspeccionaron ambos temas y se bloquearon las solicitudes externas.

- **Escritorio:** PIN incorrecto, acceso, Ajustes, notificación simulada, crear usuario, Mi cuenta, agenda, alta de Sublimación, HEIC, borrador tras recargar, búsqueda, visor, descarga, edición, simulación de WhatsApp, confirmación manual, entrega, eliminación y Deshacer.
- **Móvil:** alta de Personalizado con marca, prenda, color, horma y talla, precio/abono/saldo, cola sin conexión y reconexión, exportación PNG, tema, recuperación de error y administración.
- **Otros casos:** respaldo JSON, restauración del archivo, vinculación de fotos, Drive simulado, roles y permisos, cuenta inactiva, alta inicial, error y carga simulados.

Se verificó la misma secuencia de bytes que entrega el enlace de descarga. La política del Chromium administrado bloqueó la navegación mediante `file:`. Las pruebas de interacción utilizaron los mismos bytes servidos por localhost, con CSS, JS, fuente, iconos, imágenes y trabajador HEIC integrados. Los navegadores pueden aplicar políticas propias de almacenamiento y acceso a archivos.
