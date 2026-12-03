# Evaluación Impeccable · Pedidos Personalizados v2

Entrega de revisión para la rama `prototype/pedidos-redesign`. [Prototipo autónomo](pedidos-v2.html) · [Primera versión](pedidos.html) · [Dirección visual](DESIGN-v2.md) · [Capturas autocontenidas](evidencia-v2.html)

El marco oscuro y la barra lateral más estrecha amplían el área de trabajo. Los indicadores y las listas conservan cantidades, fechas y estados. En móvil se mantienen la navegación inferior y el alta central, con filtros que cambian de línea y filas que conservan las fechas juntas. Se adoptó la geometría y jerarquía del documento adjunto con el contenido y la marca del taller.

## Audit

| Dimensión | Puntos | Evidencia |
|---|---:|---|
| Accesibilidad | 3/4 | axe no detectó incidencias en las cinco vistas y los seis escenarios muestreados. El selector contiene el foco y lo devuelve al cerrar. La navegación de primer nivel puede perder el foco tras redibujar la vista. |
| Rendimiento | 3/4 | El HTML de 2,4 MiB funciona con la red desactivada y sin solicitudes de recursos. El tamaño incluye la tipografía, las imágenes y la conversión HEIC. |
| Diseño adaptable | 3/4 | Sin desbordamiento en las vistas muestreadas de 1440, 390 y 320 px. Se comprobó también navegación a 1024 y 768 px. Algunos controles secundarios quedan por debajo de 44 px. |
| Temas | 3/4 | Claro y oscuro conservan jerarquía y estados. El rediseño usa variables sobre estilos heredados que aún incluyen valores semánticos fijos. |
| Integridad | 3/4 | La diferencia con la primera versión se limita a la hoja visual y al espacio de claves locales. El detector marca dos advertencias, tratadas en la sección de Critique. |
| **Total** | **15/20** | **Bueno** |

## Critique

Dos evaluaciones independientes. Una revisó la experiencia en Chromium y la otra verificó los hallazgos del detector de Impeccable v4.3.1.

| Heurística de Nielsen | Puntos | Observación |
|---|---:|---|
| Visibilidad del estado | 3/4 | Estados y fechas explícitos. El aviso de éxito de la acción manual aparece en pantalla sin anunciarse mediante una región viva. |
| Correspondencia con el trabajo | 4/4 | Distingue los tipos de pedido y prioriza entregas, prendas, cantidades y saldo. |
| Control y libertad | 3/4 | Hay deshacer y recuperación tras recargar. Falta una salida clara del formulario que conserve el borrador. |
| Consistencia | 3/4 | Jerarquía y superficies coherentes. El contador de retiro de Avisos muestra un subconjunto sin explicitar el umbral. |
| Prevención de errores | 3/4 | Valida datos obligatorios y pagos. Descarta y elimina con confirmación. |
| Reconocimiento | 3/4 | Cliente, código y etiqueta de entrega aparecen juntos. En Avisos algunas acciones se distinguen solo por icono a primera vista. |
| Flexibilidad y eficiencia | 2/4 | Búsqueda y filtros útiles. La navegación por teclado pierde el foco al redibujar el destino. |
| Diseño y legibilidad | 3/4 | La separación entre trabajo y seguimiento facilita el escaneo. En detalle a 320 px algunos nombres de prenda se eliden. |
| Recuperación de errores | 3/4 | Mensajes junto al campo y búsqueda restablecible. El estado vacío ofrece orientación limitada. |
| Ayuda y documentación | 2/4 | La interfaz ofrece ayudas puntuales. Los umbrales de alertas y la salida con borrador requieren deducción. |
| **Total** | **29/40** | **Bueno** |

### Prioridades observadas

- **P1 · Foco y feedback.** Al activar Pedidos, Avisos, Ajustes o Equipo con Enter, el documento puede devolver el foco a `body`. El toast de aviso confirmado y deshacer cambia el estado visible sin una región viva. Dar foco al encabezado del destino y anunciar las confirmaciones.
- **P1 · Lectura de prendas.** En el detalle a 320 px, «Franela blanco» se elide antes del precio. Permitir que el nombre salte de línea y conservar precio y cantidad alineados.
- **P1 · Interrupciones.** Escape en Prendas ofrece «Cancelar» o «Descartar borrador». La recuperación tras recargar funciona. Hacer visible una salida que conserve el borrador y permita seguir operando.
- **P2 · Avisos y ergonomía.** Rotular en pantalla las acciones de WhatsApp y confirmación, explicar el umbral de retiro y aumentar los objetivos táctiles secundarios que se quedan por debajo de 44 px.
- **P2 · Densidad de controles.** Los siete filtros de pedidos ocupan dos filas a 390 px. Mantener los más usados al alcance y dar a los demás una agrupación reconocible, sin perder sus opciones.

### Detector automatizado

El motor 0.1.5 registró dos advertencias y cero errores en el HTML. Inter quedó como referencia tipográfica del encargo. El aviso de halo rojo correspondía a CSS heredado y Chromium confirmó `box-shadow: none` en la etiqueta urgente del detalle oscuro. En la comprobación renderizada también se localizaron tres textos a 10 px —la insignia de Avisos, el nombre del perfil y la abreviatura del mes del detalle— y un borde superior naranja de 4 px en el detalle. Esos casos se mantienen como observaciones de legibilidad y uso del acento.

## Polish

El pase final corrigió el contraste del distintivo «Urgente» y del abono en el detalle, y la continuidad del marco de escritorio. Las validaciones se capturaron en ambos temas. La sesión de v2 tiene su propio espacio de almacenamiento, por lo que las pruebas no alteran pedidos, borradores ni preferencias de v1.

## Comprobaciones

- Capturas de Chromium a 1440 × 900 y 390 × 844 en claro y oscuro, con 19 pedidos ficticios y reloj fijo. Reflujo adicional a 320 × 740 en ambos temas. La evidencia conserva 12 capturas a su tamaño original.
- axe sobre Resumen, Pedidos, detalle, Avisos y el error del primer paso de creación a los tres tamaños y en ambos temas. Prueba de teclado con Enter, Tab y Escape en el selector de tipo.
- Regresiones del prototipo con datos ficticios. Alta de ambos tipos, búsqueda y edición, recuperación de borrador, referencia HEIC y visor, saldos y descarga PNG, agenda, confirmación manual tras WhatsApp simulado, entrega y deshacer, cola offline y reconexión, permisos, cuenta inactiva y respaldo. Sin errores de JavaScript ni solicitudes externas en esos recorridos.
- Prueba del HTML autónomo con red desactivada y verificación de todas las imágenes de la evidencia. Las simulaciones no realizan operaciones de producción.
- El inventario de cobertura anterior sigue aplicando. Se verificó que el HTML y el JavaScript de la versión anterior se conservan byte a byte al excluir el bloque de CSS añadido y las nuevas claves locales.
- Regresión del repositorio en copia aislada de la revisión base. Pasaron 54 pruebas unitarias, 18 de Firestore y 8 de navegador. Las suites emuladas informaron cero fallos y Node terminó con código 0. La CLI de Firebase devolvió código 2 durante el apagado del emulador.
- GitHub Actions ejecuta estas suites al abrir un PR hacia `main`. La revisión de esta entrega queda en su rama, sin PR ni despliegue. La comprobación visual se hizo con Chromium y móvil emulado.
