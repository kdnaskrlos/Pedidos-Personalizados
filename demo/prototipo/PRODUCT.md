# Pedidos Personalizados · contexto del prototipo

## Plataforma y alcance

Aplicación web de operación para el taller Comic Shop. El prototipo se ejecuta en un HTML autónomo con datos ficticios. La aplicación oficial vive fuera de este directorio. La base funcional es v3.70.19 con las correcciones de aviso y borrador del PR #29, revisión `2fa87ba`.

## Personas y tareas

- El equipo de mostrador recibe solicitudes, captura los datos del cliente y organiza el trabajo. Alterna entre el móvil y el PC y necesita retomar pedidos tras interrupciones.
- Producción identifica plazos, prendas, cantidades, tallas y referencias. El detalle debe responder rápidamente qué preparar y para cuándo.
- Administración revisa avisos, permisos, catálogos, copias, actividad y disponibilidad del servicio. Puede simular estas acciones desde su cuenta de prueba.

## Reglas y lenguaje

Se conservan Personalizado y Sublimación completa, los pasos Cliente, Prendas, Entrega y Extras, las validaciones de fecha y pago y las categorías de pedidos. El cliente pasa de pendiente de aviso a sin retirar mediante confirmación explícita. Los pagos solo modifican valores de un pedido ficticio. Se ofrecen cuentas de equipo, administrador y una cuenta inactiva para estados de acceso.

## Criterios de éxito

Poder comenzar y completar un pedido con imagen desde un navegador de escritorio o móvil, encontrarlo, editarlo, descargar su resumen, cambiar su estado y deshacer los cambios previstos. Deben poder recorrerse también los controles administrativos, avisos, permisos, agenda, errores, estados vacíos y reanudación. Los servicios externos se representan mediante respuestas locales.
