# Auditoría de Pedidos Personalizados v3.70.19

3 de diciembre de 2026 · `origin/main` en `6ff7ccd706ab390baceca66481f632727352804e` · Impeccable 4.3.1 · motor 0.1.5.

Esta auditoría sustituye para fines de revisión el informe de v3.70.5. Antes de probar, se actualizó `origin/main`, se verificó la declaración `const VERSION = "v3.70.19";` de `index.html` y se confirmó que la base funcional anterior `f14b9fb` precedía a la oficial por 20 commits. Capturas, mediciones y resultados se obtuvieron de nuevo. El código de la aplicación en la rama coincide con el de la base oficial.

## Resumen ejecutivo

**10/20 técnica y 23/40 en experiencia.** Dos evaluaciones independientes. Se confirmaron seis hallazgos P1, cinco P2 y uno P3. Priorizar que el estado de aviso refleje un envío confirmado, que cancelar preserve el borrador y que el alta funcione con teclado y nombres accesibles. Retener el aviso manual explícito, el flujo por etapas, el detalle de pago y la cola local.

## Alcance y método

- Chromium 156 y Firebase Auth/Firestore en localhost con datos ficticios. Escritorio 1440 × 900 y móvil 390 × 844, ambos temas, más lista a 320 px. Las evaluaciones independientes usaron sus propios contextos de Chromium. Las dimensiones son CSS.
- Acceso, alta inicial, Resumen, Pedidos de ambos tipos y estados, búsqueda y vacío, alta y edición, detalle, agenda, Avisos, ajustes personales y de equipo, Equipo y Mi cuenta. Casos adicionales de pago, referencias, modo de prueba, aviso manual y cola local. La matriz principal usó un perfil administrador y verificaciones separadas con perfil de equipo.
- Auditoría técnica con las cinco dimensiones de Impeccable, axe-core, teclado y pruebas del repositorio. Critique con dos evaluaciones aisladas. A valoró diseño y heurísticas sin ver resultados del detector. B ejecutó detector CLI y contraste de resultados en el navegador.
- El laboratorio excluye Android o iOS físicos, lector de pantalla físico, métricas de campo, entrega real por WhatsApp y FCM, y restauración en producción. Las inferencias de accesibilidad combinan árbol accesible, axe y teclado.

## Puntuación técnica · 10/20

| Dimensión | Puntos | Fundamento |
|---|---:|---|
| Accesibilidad | 1/4 | Diálogos sin gestión de foco, controles sin nombre, contraste bajo y acciones anidadas en Avisos. |
| Rendimiento | 2/4 | HTML de 340 kB y SDK inicial de 689 kB decodificados en conjunto. La presentación espera por la fuente. La medición de campo queda fuera del alcance. |
| Responsive | 3/4 | La lista se adapta sin desplazamiento global a 320 px en los perfiles probados. Persisten objetivos pequeños y títulos truncados. |
| Temas | 2/4 | Temas funcionales y persistentes. Varios colores fijos producen contrastes insuficientes. |
| Integridad | 2/4 | El flujo es específico del taller. Los estados de WhatsApp, recuperación del borrador y acciones de prenda pueden comunicar un resultado distinto del real. |

## Puntuación de experiencia · 23/40

| Heurística | Puntos | Fundamento |
|---|---:|---|
| Visibilidad del estado | 3/4 | Etapas y sincronización visibles. Abrir WhatsApp comunica un resultado prematuro. |
| Correspondencia con el trabajo real | 3/4 | Vocabulario del taller. «Entrega» agrupa el pago y los nombres de los dos tipos se solapan para un usuario nuevo. |
| Control y libertad | 2/4 | Hay Atrás y Deshacer. Cancelar elimina el borrador y Escape no cierra el selector de tipo. |
| Consistencia | 2/4 | Aviso manual explícito frente a registro automático al abrir WhatsApp. Distinta semántica entre agenda de entrega y diálogos ordinarios. |
| Prevención de errores | 2/4 | Validación de campos y abono. Persisten falsas confirmaciones y pérdida por cancelación ambigua. |
| Reconocimiento | 2/4 | Los pedidos muestran contexto operativo. Los tipos y algunos iconos necesitan explicación. |
| Flexibilidad y eficiencia | 3/4 | Búsqueda, duplicación, cantidad editable, atajos de fecha. Teclado insuficiente en diálogos. |
| Jerarquía y composición | 3/4 | Lectura rápida y pie fijo en móvil. El selector usa toda la pantalla y el Resumen da peso similar a seis métricas. |
| Recuperación | 2/4 | Mensajes útiles en pago. Los errores siguen lejos del foco en algunos pasos. |
| Ayuda contextual | 1/4 | Pistas puntuales. Falta ayuda al elegir tipo y al retomar un borrador. |

El diseño expresa el flujo de un taller. Tipo, prenda, horma, talla, cantidad, pago, entrega y retiro pertenecen a la tarea. La estabilidad del pie y de los pasos ayuda a anticipar lo que sigue. La confianza cae al llegar a un selector con poca orientación, un total en cero sin precio y una entrega a WhatsApp que registra el aviso antes de confirmar el envío.

## Hallazgos priorizados

| Prioridad | Hallazgo verificado | Recomendación concreta |
|---|---|---|
| P1 | **Abrir WhatsApp registra un aviso no enviado.** En Chromium se partió de «Listo», se bloqueó toda comunicación saliente, incluida la navegación a WhatsApp, y el detalle pasó a «Sin retirar» con marca temporal de «Cliente avisado». `index.html:4343–4367`, `4639`, `4661`. E6. | Abrir el chat sin cambiar el pedido. Registrar el aviso tras confirmación explícita de la persona mediante la acción manual existente. Cubrir apertura bloqueada, chat abandonado y mensaje largo. |
| P1 | **Cancelar en la recuperación borra el borrador.** Se rellenaron dos campos ficticios, se recargó y se abrió «¿Continuar pedido?». «Cancelar» eliminó la clave local y el siguiente intento ya no ofreció retomar, en escritorio y móvil. `index.html:3082–3090`. | Mantener el borrador al cerrar. Añadir «Descartar borrador» con confirmación y un botón «Continuar borrador». |
| P1 | **El teclado llega al fondo de un diálogo.** Tras abrir Nuevo pedido por teclado, el foco siguió en el botón de fondo y Tab avanzó a Avisos. Escape no cerró el selector. El formulario no se expone como diálogo. WCAG 2.4.3 y 4.1.2. `index.html:2998–3030`, E3. | Usar diálogo con nombre. Mover el foco al abrir, contenerlo dentro, gestionar Escape y restaurar el foco al activador. Reutilizar el patrón accesible del selector de fecha. |
| P1 | **Campos y botones sin nombre accesible.** Usuario, PIN, Nombre, WhatsApp, país, Tema y la X se detectaron en axe o árbol accesible. En validación, Siguiente conserva el foco pese a cinco mensajes. WCAG 1.3.1 y 4.1.2. `index.html:1760`, `3587–3609`. E3. | Asociar etiquetas mediante for/id, nombrar acciones de icono y conectar los errores al campo. Al validar, llevar el foco al resumen o al primer error. |
| P1 | **Contraste insuficiente en información operativa.** Axe midió En línea en claro a 3,29:1 y la pestaña Personalizado a 3,32:1. En oscuro, Fecha de entrega dio 1,30:1, las etiquetas del detalle 1,53:1 y el contador de Avisos 2,76:1. WCAG 1.4.3. `index.html:67–81`, `688–703`. E1 y E5. | Medir los pares texto/fondo en claro y oscuro. Usar al menos 4,5:1 para texto normal y tokens por estado. |
| P1 | **Avisos anida acciones enfocables en filas con rol de botón.** Axe detectó descendientes interactivos en las filas por avisar. WCAG 4.1.2. `index.html:2649–2651`. E2. | Usar controles hermanos para abrir, avisar y confirmar, con nombre textual y foco propios. |
| P2 | **Cantidad y pago transmiten información incorrecta durante la edición.** Escribir 2 y salir del campo conserva la papelera donde se espera decrementar. Sin precio, el paso muestra Total y Saldo COP 0, con saldo en verde. `index.html:3925`, `3975–3983`, `4108–4116`. E3 y E7. | Actualizar la acción al editar y anunciar el nombre de la prenda. Mostrar «Pendiente de precio» y suprimir el verde hasta que haya un cálculo válido. |
| P2 | **El selector de tipo exige decidir con poca información.** Personalizado admite Sublimación sencilla, pero el selector de pantalla completa solo muestra los dos nombres. `index.html:3092–3103`. | Mostrar un ejemplo de cada tipo bajo su nombre y explicar si el taller estampa una prenda existente o fabrica la prenda completa. |
| P2 | **Ergonomía y tipografía móvil.** Los filtros miden 33 px de alto, acciones frecuentes en Avisos 36 × 36 px y la navegación usa 10,5 px. El detalle corta el nombre del tipo a 390 px. E2 y E5. | Ampliar controles frecuentes a 44 × 44 px cuando sea posible y permitir dos líneas para el tipo y el diseño. Mantener el texto funcional legible con zoom. |
| P2 | **La edición de un ejemplo requiere datos ausentes.** S-T013 tiene dos Hormas sin completar; intentar avanzar activa el error en Prendas. El flujo con prendas válidas sí abrió fecha, pago y Extras. | Corregir el conjunto ficticio y nombrar el campo y la fila concretos en el error. |
| P2 | **Primer render dependiente de la tipografía y de la carga inicial.** El HTML oculta `#app` mientras espera la fuente y el SDK inicia tres módulos grandes. `index.html:19–26`. | Mostrar la interfaz con fuente de sistema durante la carga. Medir FCP e interacción por separado y comprobar el comportamiento en una red móvil controlada. |
| P3 | **El halo de urgencia añade ruido visual.** El detector lo señaló en fuente y Chromium. E8. | Mantener icono y texto de urgencia y limitar el halo. Conservar movimiento reducido. |

No se confirmó un P0 general durante los recorridos. Para una persona que usa teclado o lector de pantalla, los problemas de foco y nombre afectan el alta. Para quien retoma pedidos en móvil, la pérdida por «Cancelar» es especialmente relevante. Para un operador nuevo, conviene explicar los dos tipos antes de pedirle elegir.

### Qué conservar

- La terminología y los campos del taller, los pasos fijos del alta y el total, saldo y fecha visibles en el detalle.
- La navegación inferior, búsqueda y filtros, cola local, separación entre ajustes personales y de equipo y agrupación por tipo y estado.
- «Marcar como avisado» como acción explícita, separada de «Avisar por WhatsApp». La acción aparece en «¡Pedido listo!» y en el detalle para los cuatro perfiles probados. E4.

## Evaluaciones y evidencias

- **Assessment A** — revisión UX independiente. Su evaluación de las diez heurísticas se conserva arriba. Reprodujo el foco que sale del selector y la pérdida del borrador en dos tamaños. Probó WhatsApp sobre un pedido ficticio con todas las salidas remotas bloqueadas. La captura E6 muestra el estado posterior. El registro no se infiere de la captura por sí sola. La prueba observó el estado previo «Listo», interceptó una navegación al dominio de WhatsApp y comprobó el estado «Sin retirar» y el registro en el historial.
- **Assessment B** — [detalle de reglas, falsos positivos y capturas](detector/assessment-b.md). El CLI salió con código 2 y un aviso estático `dark-glow`. El detector se inyectó en cinco pestañas de Chromium. Las 111 ocurrencias de la pasada de confirmación incluyen repeticiones por elemento. Los 59 avisos de paleta surgen del acento de Personalizado y el detector cuenta piezas del mismo pictograma por separado. Se conservaron los acentos como pistas del dominio. En Avisos, donde la pista previa al detalle es principalmente cromática, conviene complementarla con texto o un pictograma. El servidor temporal se detuvo y los overlays se conservaron en capturas.
- [E0 · Versión en la pantalla de acceso](evidencias/e0-version.png) · [E1 · Resumen, cuatro combinaciones](evidencias/e1-resumen.png) · [E2 · Pedidos, agenda, avisos y equipo](evidencias/e2-operacion.png) · [E3 · Formularios y ajustes](evidencias/e3-formularios.png) · [E4 · Aviso manual](evidencias/e4-aviso-manual.png) · [E5 · Detalle y visor](evidencias/e5-detalle.png)
- [E6 · Aviso registrado tras bloquear WhatsApp](evidencias/e6-aviso-sin-envio.png) · [E7 · Cantidad 2 con papelera](evidencias/e7-cantidad.png) · [E7 · Precio pendiente mostrado como cero](evidencias/e7-precio-pendiente.png) · [E8 · Detector aplicado a Pedidos](detector/03-pedidos-overlay.png)
- [Pruebas, métricas y límites de ejecución](pruebas.md) · [axe y geometría por vista](evidencias/axe-y-geometria.json) · [Impeccable CLI JSON](detector/detect.json) · [Impeccable en Chromium JSON](detector/browser.json)

El informe y los archivos visuales contienen resultados de una auditoría de solo lectura del código. Las escrituras de flujos se aplicaron únicamente a los emuladores. La rama contiene la skill y documentación de auditoría. El motor local de Linux está excluido de Git y el iniciador oficial conserva la versión fijada.
