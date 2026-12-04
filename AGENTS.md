# Pedidos Personalizados

Este archivo guía el trabajo en este repositorio. La referencia de cada entrega se verifica en Git y se registra en [ESTADO_ACTUAL](docs/ESTADO_ACTUAL.md) y [BITACORA](docs/BITACORA.md).

## Responsabilidades

- **ChatGPT** lleva arquitectura, dirección del proyecto, planificación, auditoría independiente y supervisión.
- **Codex** lleva implementación, investigación técnica, ejecución de pruebas y documentación. Reproduce los fallos cuando sea posible y entrega el cambio en una rama y un PR revisables.
- **Propietario** realiza la validación funcional, incluidas las comprobaciones físicas, y autoriza la publicación.

## Desarrollo y revisión

- Mantener separado este repositorio de Punto de Venta y de los demás proyectos.
- Conservar diseño, cálculos, pagos, numeración, autenticación, permisos por cuenta, sincronización, borradores, cola offline y notificaciones push, salvo el cambio expresamente solicitado.
- Usar datos ficticios y los emuladores con proyecto `demo-pedidos-codex`. Cualquier intervención en Firebase de producción, incluidas reglas, funciones y datos, requiere autorización del propietario.
- Para cambios de rendimiento, conservar la referencia reproducible, repetir ambas versiones con las mismas condiciones y distinguir simulaciones, emuladores y dispositivos físicos.
- Antes de entregar, ejecutar `npm test`, `npm run test:emuladores` y `npm run test:navegador`, verificar GitHub Actions y documentar las limitaciones. Para cambios del shell PWA, verificar transición de caché, reapertura offline y compatibilidad HEIC.
- Registrar la versión oficial y la candidata por separado. Publicar o fusionar únicamente con autorización del propietario.

## Diseño visual

- Diseñar exclusivamente en modo claro y para escritorio y móvil. La aplicación conserva su modo oscuro hasta que el propietario autorice un cambio de producto.
- Para traslados a Penpot, reproducir la revisión oficial con datos ficticios. El propietario edita una copia en el navegador y devuelve una exportación `.penpot` manual a Codex Cloud. Conservar la referencia original y la correspondencia con HTML y CSS.
- Antes de implementar, documentar las diferencias y consultar decisiones de accesibilidad, adaptación responsive o funcionalidad que requieran modificar el diseño entregado. Implementar los cambios que apruebe el propietario. La renovación integral con Impeccable queda pausada. Impeccable puede evaluar una implementación y ChatGPT la revisa antes de solicitar autorización de publicación.

## Formato permanente de revisión de Codex

- Cada revisión de Codex debe comenzar con un resumen breve y directo, incluso si no hay incidencias.
- Indicar la versión o PR revisado, los cambios principales, el resultado de las pruebas y GitHub Actions, los problemas o bloqueos detectados (o indicar que no se detectaron) y el estado de publicación: apto, no apto, pendiente o publicado.
- Si hay un bloqueo, explicar brevemente qué debe corregirse. Ampliar el análisis únicamente cuando sea necesario o el propietario lo solicite.
- No confundir la aptitud técnica para publicar con la autorización del propietario, ni afirmar que una versión está publicada sin verificarlo.
