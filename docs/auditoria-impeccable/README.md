# Auditoría de Pedidos Personalizados

3 de diciembre de 2026 · aplicación v3.70.5 · revisión auditada `fc0471c` · Impeccable 4.3.1, motor 0.1.5.

**Técnica: 11/20. UX: 26/40 (provisional).** Se confirmaron 4 P1, 5 P2 y 1 P3. No se encontró un P0 general en los recorridos probados. La prioridad es corregir el foco de los diálogos, los nombres accesibles y el contraste de información operativa. La valoración UX fue de una sola revisión. La evaluación independiente queda pendiente.

## Método y cobertura

Chromium 156 con Firebase emulado y datos ficticios. Escritorio 1440 × 900 y móvil 390 × 844, ambos temas, más lista a 320 px. Se recorrieron acceso y alta inicial, Resumen, Pedidos de ambos tipos, búsqueda y vacío, alta y edición, detalle, agenda, Avisos, Ajustes, Equipo y Mi cuenta. También se revisaron validación de pago, fotos, pedido listo, cambios del equipo y respaldo. Se usaron teclado, axe-core, detector CLI y detector inyectado en Chromium.

25 pruebas unitarias pasaron. Pasaron 3 de 4 pruebas existentes de Chromium, incluida la de 10 a 100 partidas. La cuarta falló al coincidir su fecha fija con «Mañana» y pasó al separar las fechas en una copia temporal. Los tiempos son de laboratorio. WhatsApp, push y restauración en producción quedan fuera de esta evidencia.

## Puntuación técnica

| Dimensión | Puntos | Fundamento |
|---|---:|---|
| Accesibilidad | 1/4 | Foco, nombres accesibles, contraste y controles anidados. |
| Rendimiento | 2/4 | HTML 328 kB y tres módulos Firebase de 689 kB decodificados en conjunto. La fuente puede retrasar la presentación. |
| Responsive | 3/4 | Sin desplazamiento horizontal global en las vistas medidas. Controles bajos y texto truncado. |
| Temas | 2/4 | Ambos temas persistieron. Algunos colores fijos pierden contraste. |
| Integridad | 3/4 | Tipos y estados coherentes. Halo y semántica desigual. |
| **Total** | **11/20** | |

## Puntuación UX

| Heurística | Puntos | Fundamento |
|---|---:|---|
| Visibilidad del estado | 3/4 | Conexión y estados visibles. Ceros transitorios durante carga. |
| Correspondencia con el trabajo real | 4/4 | Prendas, abonos, entregas y retiros estructuran el flujo. |
| Control y libertad | 2/4 | Atrás y Deshacer disponibles. El foco escapa y Escape no cierra el alta. |
| Consistencia | 3/4 | Estados reconocibles. Diálogos y acceso a tema varían. |
| Prevención de errores | 3/4 | Valida el abono y confirma descartes. |
| Reconocimiento | 2/4 | Filtros visibles. Acciones críticas de Avisos solo con iconos. |
| Eficiencia | 3/4 | Búsqueda, duplicación y cola local. |
| Jerarquía y composición | 3/4 | Tarjetas claras. Crear aviso precede al trabajo pendiente. |
| Recuperación | 2/4 | Pago explica la causa. Prendas remite genéricamente al rojo. |
| Ayuda contextual | 1/4 | Orientación puntual sobre acciones y recuperación. |
| **Total provisional** | **26/40** | |

## Hallazgos y recomendaciones

| Prioridad | Evidencia | Recomendación |
|---|---|---|
| P1 | Shift+Tab abandona el diálogo de alta y llega al fondo. `index.html:2861`, E2. WCAG 2.4.3 y 4.1.2. | Usar diálogo con nombre, gestionar foco inicial, confinamiento y retorno. Vincular Escape a la confirmación existente. |
| P1 | Usuario, PIN, campos de Cliente, selector de país y X sin nombre accesible. `index.html:1655`, `2620`, `3444`, E2–E3. WCAG 1.3.1 y 4.1.2. | Asociar etiquetas y errores a sus controles. Nombrar botones de icono. |
| P1 | Contraste 1,30:1 en Fecha de entrega y 2,76:1 en contador de Avisos en oscuro. En línea da 3,29:1 en claro. E1–E3. WCAG 1.4.3. | Validar pares por tema con mínimo 4,5:1 para texto normal. |
| P1 | Avisos anida acciones enfocables dentro de filas con rol de botón. `index.html:2537`, E2. | Usar controles hermanos con nombre y foco propios. |
| P2 | Filtros de 33 px de alto, acciones de 36 × 36 px y navegación de 10,5 px. El nombre del tipo se trunca. E2–E4. | Usar objetivos frecuentes de 44 × 44 px y permitir dos líneas para los títulos. |
| P2 | El ejemplo S-T013 tiene dos Hormas vacías y bloquea avanzar. E4. | Completar ejemplos válidos y señalar por texto y foco la primera fila que requiere atención. |
| P2 | Crear aviso desplaza las prioridades y aparecen ceros transitorios. E1. | Priorizar vencidos y próximas entregas. Mostrar carga hasta recibir conteos. |
| P2 | La fuente puede ocultar la app. Duplicar 100 partidas tomó 421 ms en escritorio y 253 ms en móvil emulado. `index.html:19`, `1208`, `1822`. | Pintar con fuente de sistema de inmediato. Medir arranque y render de edición masiva por separado. |
| P2 | Resumen de errores y avisos temporales sin anuncio accesible uniforme. E2 y E4. | Anunciar estados y mantener errores accionables junto al campo. |
| P3 | Halo rojo de urgencia detectado en CLI y Chromium. E3–E4. | Conservar el icono y texto de urgencia, reducir la sombra y respetar movimiento reducido. |

El detector CLI devolvió código 2 y un aviso `dark-glow`. El detector en Chromium confirmó texto funcional pequeño y halos. La familia tipográfica única y los bordes de color se consideraron señales de revisión. Los bordes comunican el tipo de pedido.

**Conservar** la navegación inferior y el alta central, los cuatro pasos con validación de pago, la agenda con atajos y confirmación, el cierre «¡Pedido listo!», la cola sin conexión y la separación entre preferencias personales y ajustes de equipo.

## Evidencias visuales

Las imágenes contienen únicamente datos de prueba. Los conteos de las capturas pueden variar con el momento de la sincronización o el avance del escenario.

- [E1 · Resumen en escritorio y móvil, claro y oscuro](evidencias/evidencia-1.png)
- [E2 · Validación, pago, agenda y avisos](evidencias/evidencia-2.png)
- [E3 · Lista a 320 px, detalle, ajustes y acceso](evidencias/evidencia-3.png)
- [E4 · Edición, cierre del flujo, visor y detector](evidencias/evidencia-4.png)
- [Resultado JSON del detector CLI](evidencias/detector-cli.json)
