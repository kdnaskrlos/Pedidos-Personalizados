# Sistema visual del prototipo

## Dirección

Interfaz de operación sobria para mostrador y taller. Superficies neutras de densidad moderada, Inter variable y jerarquía por peso y posición. El naranja se reserva para las acciones principales y los elementos seleccionados. Los colores de aviso, éxito y peligro comunican estados con texto además de color. La referencia Stalisty se intentó abrir y el acceso falló en el entorno. La dirección se deriva de la descripción y del trabajo de Comic Shop.

## Composición

En escritorio, navegación lateral estable, barra superior de contexto y una vista de Resumen con cuatro indicadores operativos, entregas prioritarias y seguimiento del equipo. Pedidos presenta dos grupos de tipo cuando hay espacio y cada fila muestra diseño, cliente, fecha y estado. En móvil, la navegación baja a la zona táctil y la agenda y el tema quedan arriba. Los grupos de pedido pasan a pestañas y las filas reorganizan fechas y estados en dos columnas.

## Tokens

| Rol | Claro | Oscuro |
|---|---|---|
| Fondo de trabajo | `#f6f7f8` | `#141518` |
| Superficie principal | `#ffffff` | `#1c1e23` |
| Superficie secundaria | `#f3f4f6` | `#262930` |
| Texto principal | `#191a1e` | `#f2f2f3` |
| Texto secundario | `#565d69` | `#b2b7c3` |
| Acento operativo | `#a84212` | `#ffa779` |
| Peligro | `#a62c2c` | `#ffaaaa` |

Controles con radio de 9 px, superficies de 14 px y diálogos de 16 px. Anatomía compartida entre botones, cuadros modales, tablas y listas. Se conservan pictogramas de línea con trazo coherente.

## Interacción

Los diálogos aíslan el fondo, reciben foco al abrir, admiten Escape y devuelven el foco a su origen. Los botones destructivos requieren confirmación. El tema, los pedidos y las preferencias se conservan en el almacenamiento local admitido por el navegador. Los pasos de creación permanecen visibles en móvil y se distribuyen por tarea.
