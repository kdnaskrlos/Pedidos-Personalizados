# Notificaciones push de Pedidos

Los avisos de ediciones, altas y cambios de estado los solicita una Cloud Function de segunda generación después de la escritura en Firestore. El navegador puede recibirlos con Pedidos cerrada. El tiempo de entrega depende de Firebase, la red y el sistema operativo. Las entregas próximas y vencidas se muestran como pendientes y no hay un trabajo programado.

## Revisar antes de publicar

1. Descarga `demo/preview-ajustes-notificaciones.html` y ábrelo con doble clic. Usa **Vista** para alternar escritorio y móvil, **Cuenta** para ver Ajustes de administrador o Mi cuenta del equipo y **Permiso simulado** para recorrer los estados. Todas las interacciones de ese HTML usan datos simulados.
2. Confirma que el proyecto existente `pedidos-personalizados-6610e` tiene plan **Blaze**, una cuenta de facturación con presupuesto y alertas y acceso a la base Firestore `(default)`. Confirma la ubicación de Firestore y la disponibilidad de Cloud Functions/Eventarc. Este PR fija `us-central1` tanto para la función invocable como para su cliente. Si el proyecto requiere otra región compatible, cambia ambos valores antes de desplegar.
3. En **Firebase Console → Configuración del proyecto → Cloud Messaging → Configuración web → Certificados web**, copia la clave **pública** del par VAPID existente en `claveVapid` de `push-config.mjs`. Si la sección está vacía, solicita autorización para generar el par en ese proyecto. El archivo vacío bloquea la activación del dispositivo mientras permite revisar las preferencias.
4. Verifica las APIs y la identidad con la que se desplegará. El operador necesita permisos de despliegue de Firebase Functions y Firestore Rules y permiso `iam.serviceAccounts.actAs` sobre la identidad de ejecución. La identidad de ejecución de Functions 2.ª gen necesita `roles/datastore.user` y `roles/firebasecloudmessaging.admin` en el proyecto. Comprueba que el agente de Eventarc tenga su rol de agente administrado, y que la cuenta del disparador pueda recibir eventos y llamar al servicio de Cloud Run (`roles/eventarc.eventReceiver` y `roles/run.invoker` según corresponda). Usa identidades gestionadas, sin archivos JSON de cuentas de servicio.

## Comprobaciones de solo lectura

Desde una sesión de Google Cloud autorizada, consulta solo el proyecto de Pedidos. Confirma el plan en Firebase Console. El comando de facturación comprueba la vinculación, mientras que la consola confirma el plan. Revisa en IAM y en el Solucionador de problemas de políticas los permisos del operador, de la identidad de ejecución y del disparador. Una cuenta con acceso de consulta puede devolver permisos insuficientes para ver alguno de estos datos.

```sh
gcloud billing projects describe pedidos-personalizados-6610e --format='value(billingEnabled)'
gcloud firestore databases describe --database='(default)' --project pedidos-personalizados-6610e \
  --format='value(locationId)'
gcloud services list --enabled --project pedidos-personalizados-6610e --format='value(config.name)'
gcloud functions list --gen2 --project pedidos-personalizados-6610e \
  --format='table(name,serviceConfig.serviceAccountEmail,eventTrigger.serviceAccountEmail)'
gcloud projects get-iam-policy pedidos-personalizados-6610e --format=json
```

Si ya existen las funciones, identifica su región y sus cuentas antes de desplegar. Si todavía no existen, verifica la identidad prevista y la compatibilidad de la ubicación de Firestore con el disparador de Eventarc. El cliente y la función invocable deben usar la misma región. Para comunicar el resultado, basta indicar la ubicación, qué APIs faltan y si los permisos están confirmados. Comparte únicamente la clave VAPID pública.

## Comandos después de la aprobación explícita

Desde un checkout limpio de la versión aprobada y con Firebase CLI conectado a la cuenta autorizada, confirma el identificador del proyecto en cada comando. Guarda una copia de las reglas activas desde Firebase Console y anota el commit que está publicado en GitHub Pages. Si las reglas activas difieren de la base del PR, revisa las diferencias antes de reemplazarlas. La habilitación de APIs y las altas de IAM requieren aprobación específica. Ejecuta únicamente las operaciones correspondientes a las carencias confirmadas.

```sh
gcloud services enable cloudfunctions.googleapis.com run.googleapis.com eventarc.googleapis.com \
  pubsub.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  firestore.googleapis.com fcm.googleapis.com fcmregistrations.googleapis.com \
  --project pedidos-personalizados-6610e
```

Si faltan permisos y se usa la cuenta predeterminada de Functions de segunda generación, un administrador de IAM puede asignar los roles de ejecución. Si el proyecto usa otra cuenta de ejecución o de Eventarc, sustituye la identidad por la que corresponda. Verifica primero los permisos ya concedidos.

```sh
numero_pedidos=$(gcloud projects describe pedidos-personalizados-6610e --format='value(projectNumber)')
cuenta_pedidos="${numero_pedidos}-compute@developer.gserviceaccount.com"
for rol_pedidos in roles/datastore.user roles/firebasecloudmessaging.admin roles/eventarc.eventReceiver; do
  gcloud projects add-iam-policy-binding pedidos-personalizados-6610e \
    --member="serviceAccount:${cuenta_pedidos}" --role="${rol_pedidos}"
done
```

Con las APIs habilitadas, la clave pública en la versión aprobada y los permisos verificados, comprueba que CI esté en verde para ese commit. Despliega las reglas primero y después las dos funciones. La edición de un cliente antiguo sigue permitida sin `autorAviso`, incluso cuando el pedido ya lleva un sello anterior. Esas ediciones no generan push. Usa el cliente nuevo para restaurar respaldos que ya contengan `autorAviso`. Ese cliente retira el sello al importar.

```sh
npm ci
npm ci --prefix functions
npx --no-install firebase deploy --only firestore:rules --project pedidos-personalizados-6610e
npx --no-install firebase deploy --only functions:avisosDePedidos,functions:probarNotificacion \
  --project pedidos-personalizados-6610e
```

Tras desplegar las reglas y funciones, publica en GitHub Pages por el flujo existente de la rama aprobada con la clave pública configurada. Comprueba el registro de `sw.js` del mismo origen. Recarga después de instalar el worker para activar el dispositivo. En Windows y Android, comprueba en Chrome o Edge compatible. En iPhone, agrega la PWA a Inicio, ábrela desde su icono y activa los avisos desde allí con iOS compatible y permisos del sistema.

### Reversión tras autorización

1. Para detener nuevos envíos, restaura la versión anterior de ambas funciones si ya existían, o retira únicamente `avisosDePedidos` y `probarNotificacion` si fueron creadas en esta publicación. Conserva los pedidos, fotografías y preferencias. Los avisos ya entregados pueden permanecer en el sistema.
2. Si hay que revertir el cliente, vuelve a publicar la versión anterior de GitHub Pages con un identificador de caché nuevo en `sw.js` para que las instalaciones recojan la reversión. Comprueba que una instalación existente recarga y que un empleado puede seguir guardando cambios.
3. Conserva las reglas compatibles mientras existan clientes nuevos abiertos o pendientes de actualizar. Restaurar antes las reglas anteriores puede rechazar las ediciones de empleados que incluyan `autorAviso`. Solo vuelve a las reglas guardadas cuando los clientes que envían ese campo se hayan retirado. Una reversión de este PR no requiere tocar índices ni borrar colecciones.

La colección de deduplicación lleva `expiraEn` a siete días. Para que se limpie de forma automática, habilita esta política TTL con aprobación para su coste:

```sh
gcloud firestore fields ttls update expiraEn --collection-group=notificacionesEventos \
  --enable-ttl --project pedidos-personalizados-6610e
```

## Comprobación real tras el despliegue

1. Inicia sesión como administrador en dos dispositivos. Activa cada uno y usa **Enviar prueba a este dispositivo**. Después cierra las ventanas de Pedidos conservando la sesión.
2. Con un empleado autorizado, cambia la nota o talla de un pedido compartido. Comprueba que el administrador recibe un aviso en cada dispositivo y que el nombre corresponde al actor real. El aviso muestra el código y una descripción genérica. Abre cada aviso y comprueba que Pedidos carga el pedido tras verificar el acceso en el servidor.
3. Desactiva los avisos en un dispositivo y repite la edición. Comprueba que queda el aviso en el otro. Apaga «Ediciones» para la cuenta y repite. Comprueba también el cierre de sesión, la denegación de permisos del navegador y la navegación después de revocar el acceso.
4. Verifica en registros que el trigger de contexto autenticado se ejecuta en este proyecto. La edición lleva un sello con UID y fecha de servidor validados por Rules. Un UID válido proporcionado por Eventarc debe concordar con el sello, o con `creadorUid` en el alta. Si el entorno no entrega un UID utilizable, el backend usa el sello autenticado de esta misma escritura. Las versiones viejas de Pedidos que editan sin sello deben recargar para participar en los avisos.

## Alcance, costes y límites

- El token es por dispositivo y sus documentos quedan bajo `usuarios/{uid}/dispositivos/{id}`. El cliente renueva al volver a usar Pedidos y recuperar conexión. El backend sigue hasta los 20 dispositivos más recientes y descarta registros con más de 45 días o rechazados definitivamente por FCM. Cerrar sesión o desactivar primero silencia la suscripción local e intenta eliminar tanto el registro remoto como la suscripción. Si se cierra sin conexión, el borrado remoto puede quedar pendiente hasta una renovación, invalidación por FCM o vencimiento. Un dispositivo silenciado no muestra el contenido de esos avisos.
- FCM transporta datos y `sw.js` presenta un único aviso del sistema con Pedidos abierta o cerrada. El SW verifica que el UID e identificador correspondan al dispositivo vinculado. El clic verifica de nuevo identidad, perfil y acceso mediante Firestore. Los avisos ya mostrados pueden seguir presentes en el sistema hasta descartarlos.
- El backend descarta cambios sin interés, demos, restauraciones, actores inactivos y al propio autor. Aplica el mismo acceso que las reglas de Firestore. Un miembro activo con permiso para el tipo de pedido puede recibir avisos si figura entre los lectores o si el pedido es público y su perfil permite ver pedidos públicos. Vuelve a comprobar acceso y preferencias antes de enviar. El límite es 30 eventos por actor y minuto y una prueba por cuenta y minuto. El consumidor reserva el identificador antes de enviar para evitar duplicados. Un fallo después de reservar se registra y puede perder ese aviso, sin afectar el guardado del pedido.
- FCM no cobra por el volumen de notificaciones. Blaze habilita las demás piezas. Con cinco usuarios, dos dispositivos por usuario y 100 cambios relevantes diarios, el orden de magnitud es unas 3.500 lecturas y 200 escrituras de Firestore diarias, más invocaciones, operaciones de dispositivos y borrados TTL. Las cuotas gratuitas del proyecto y los precios de la región determinan el cargo real. Revisa el presupuesto antes de publicar y vigila Eventarc, Cloud Functions, almacenamiento de compilaciones, Firestore y los registros.
- Pruebas de CI y locales usan el proyecto ficticio `demo-pedidos-codex`, emuladores y respuestas simuladas de FCM. La entrega real con la app cerrada, los permisos del sistema y la disponibilidad en los dispositivos físicos se validan después de un despliegue autorizado.

## Fuentes técnicas

[FCM Web y VAPID](https://firebase.google.com/docs/cloud-messaging/web/get-started), [Recepción de mensajes web](https://firebase.google.com/docs/cloud-messaging/web/receive-messages), [Triggers de Firestore con contexto](https://firebase.google.com/docs/functions/firestore-events), [Precios de Firebase](https://firebase.google.com/pricing) y [TTL en Firestore](https://firebase.google.com/docs/firestore/ttl).

## Auditoría de la recuperación en v3.70.7

En v3.70.6, Ajustes borraba la vinculación local al encontrar ausente el documento de Firestore, y la renovación ya no podía identificar el dispositivo. El servidor retira registros con tokens rechazados definitivamente o con más de 45 días sin renovar.

Al auditar el primer commit del PR #15 se reprodujeron otros dos fallos: un arranque sin red mostraba «Activo» sin comprobar el registro y una baja manual se ignoraba mientras una renovación ocupaba el controlador. También se verificó que Cache Storage era la única fuente de la intención de activación y que el bloqueo entre pestañas solo cubría renovaciones.

### Intención, entrega y recuperación

- IndexedDB conserva la intención asociada al UID, el identificador del dispositivo y una generación de la activación. El token permanece en el SDK FCM y en su documento habitual de Firestore.
- El switch muestra la intención. El estado «Pendiente de verificación» mantiene disponible la baja manual y deshabilita el botón de prueba. «Activo» exige que la sesión de página haya confirmado el token y su registro.
- La primera sesión autenticada migra la vinculación heredada del mismo UID. Después de migrar, eliminar Cache Storage no elimina la intención. Si se borran todos los datos del sitio, se necesita activar el dispositivo de nuevo.
- El worker comprueba el UID, el dispositivo y el permiso local de entrega antes de mostrar un aviso. Una baja persistida prevalece aunque sobreviva una copia antigua de la caché. El worker actualizado conserva una lectura de la vinculación anterior para las instalaciones que todavía no han abierto la nueva app.
- La baja, el cierre de sesión y la revocación invalidan la generación antes de intentar limpiar FCM. Web Locks coordina las mutaciones. Los navegadores que no lo exponen usan una concesión caducable en IndexedDB. Una operación de red ya enviada puede terminar y dejar un documento remoto huérfano. El worker lo ignora y una baja manual pendiente reintenta la limpieza al recuperar la conexión con la cuenta correspondiente.
- El controlador revisa al abrir, reanudar o volver a conectar la app y con señales de cambio de suscripción. Mientras esté visible, revisa cada minuto si toca actuar. La comprobación ordinaria se limita a una vez cada 15 minutos por página. Los fallos aumentan progresivamente la espera de uno a 15 minutos. Una señal del worker que llegue durante la espera queda pendiente. Firestore usa el mismo documento y solo lo escribe si falta, cambia el token o toca renovar la vigencia semanal.
- Un perfil inactivo o un error terminal de su suscripción bloquea la interfaz y la entrega local. Ante un fallo no definitivo, la intención se conserva y se exige un perfil confirmado por el servidor para reanudar. Los permisos insuficientes o un perfil inactivo confirmado retiran la intención. Las respuestas de una suscripción anterior al cambio de sesión se descartan.

### Validación y límites

- Las pruebas de lógica simulan pérdida de red, pérdida de un registro remoto, rotación del token, revocación y baja manual, dos pestañas, cierre de sesión durante una escritura, espera progresiva y migración después de perder Cache Storage.
- Chromium verifica una actualización real de service worker y la persistencia de IndexedDB en un contexto con perfil móvil. El emulador de Firebase comprueba el bloqueo tras eliminar el perfil anterior y la baja persistida. Los casos simulados se ejecutan con el workflow del PR.
- Android físico e iOS físico quedan pendientes: abrir y volver a primer plano tras suspensión, bloqueo o reinicio, reconectar con un registro eliminado, verificar el cambio de permiso y recibir avisos reales de FCM. En iOS, comprobar desde la PWA añadida a la pantalla de inicio. Si el navegador cambia la suscripción sin clientes activos, la recuperación se completa al abrir la app. [PR #15](https://github.com/kdnaskrlos/Pedidos-Personalizados/pull/15)

## Escritorio pendiente tras actualizar a v3.70.7

En Chromium de escritorio se cargaron los módulos y workers de las revisiones oficiales `d676719` y `6528b81`. Se activaron los avisos en v3.70.6, se simuló que FCM y Firestore habían retirado el registro remoto, y se instaló el worker de v3.70.7 sobre el mismo origen. IndexedDB recibió el ID original. Al simular el rechazo `messaging/token-unsubscribe-failed`, el panel quedó en «Pendiente de verificación» con el interruptor marcado y sin escritura de reemplazo. Con v3.70.8 se pudo completar el registro bajo el mismo ID. La instalación, actualización del worker y migración se ejecutaron en Chromium real. Los tokens y el transporte de la reproducción histórica se simularon. Falta comprobar si el PC físico presenta ese mismo código.

El SDK Messaging 10.12.2 intenta borrar el token en el backend antes de limpiar su copia local. Si el DELETE falla, la inscripción local queda intacta. En v3.70.8, cuando ya se confirmó que falta el registro remoto o que el token es obsoleto, la app puede retirar la suscripción Web Push anterior del navegador y volver a pedir el token al SDK. Si falla la actualización del token y la causa todavía no es definitiva, se consulta el documento del dispositivo antes de rotar. Se conserva una suscripción existente ante fallos transitorios. La ruta normal usa la misma transacción y el mismo ID, con escritura solo si falta el documento, cambia el token o toca renovar la vigencia.

En Ajustes o Mi cuenta, el bloque **Diagnóstico** muestra la etapa y un código de una lista fija mientras se verifica el registro o tras un fallo de migración. Puede distinguir almacenamiento, worker, SDK, token, suscripción, Web Locks y escritura en Firestore. Solo se necesita compartir esa línea si persiste el problema. El panel no registra ni transmite tokens, UID, ID del dispositivo, rutas de Firestore, mensajes del SDK ni trazas. «Activo» exige un token válido, una comprobación confirmada por Firestore y el guardado local correspondiente.

Tras un error, la reconciliación conserva la espera progresiva. Una pestaña ocupada se indica como `otra-pestana` y el controlador reintenta en la siguiente comprobación apta. Si se activa el worker correcto, se adelanta el reintento de un registro que estaba esperando un worker activo. Las operaciones del SDK sin cancelación muestran `espera-prolongada` a los 20 segundos y conservan el bloqueo mientras puedan estar modificando la suscripción. Si esa espera persiste, una recarga termina la ejecución de esa página. En móvil se mantienen la intención, los permisos y las preferencias por dispositivo.

## v3.70.12 · Incidencia del interruptor móvil

El propietario confirmó en v3.70.11 que escritorio funciona y que móvil se apaga después de un tiempo. Todavía no hay una captura del instante exacto en el teléfono. Contra la revisión oficial `149eb435` fallaron tres regresiones que reproducen el síntoma:

| Señal reproducida | Resultado en v3.70.11 | Corrección en la candidata |
| --- | --- | --- |
| El navegador devuelve `default` momentáneamente al reanudar | `renovar()` llamaba a `dispositivo(false)` y podía eliminar el documento y el token | La falta de permiso pausa la entrega. El interruptor conserva la intención, el botón de prueba queda inhabilitado y se comprueba de nuevo al recuperar el permiso. |
| Auth todavía no entrega una cuenta al abrir | El observador llamaba a `retirar()` como si se hubiera solicitado cerrar sesión | Se silencia la entrega sin borrar la intención. Una cuenta distinta no hereda la vinculación anterior. Solo se vuelve a verificar para la cuenta autenticada con perfil activo. |
| IndexedDB rechaza la lectura disparada por BroadcastChannel | El rechazo se convertía en `null` y la interfaz mostraba el interruptor apagado | Se conserva la última intención de esa cuenta y la verificación pasa a pendiente. Una lectura posterior exitosa registra la recuperación. Se descartan respuestas desplazadas por un cambio de sesión o una lectura más reciente. |

Se distingue la intención de los dos controles de entrega: permiso del navegador y registro verificado. Un `denied` bloquea la entrega y no provoca una solicitud automática de permisos. Si el usuario concede el permiso en el navegador, puede recuperarse una intención que seguía marcada. Una baja manual, incluso mientras el permiso esté bloqueado, o un cierre de sesión voluntario persisten una baja definitiva. Si falla esa escritura, la app intenta guardar un veto separado en el almacenamiento de caché de avisos y trasladarlo a IndexedDB al recuperarlo. El worker respeta ese veto, falla cerrado cuando no puede leer la autorización y mantiene las comprobaciones de cuenta, dispositivo y duplicados. Si las dos formas de almacenamiento están indisponibles, la app no puede garantizar que la baja sobreviva al cierre; una baja que falla se informa como no confirmada. Borrar todos los datos del sitio exige volver a activar el dispositivo.

Las notificaciones de un perfil temporalmente no verificable se pausan. Una respuesta del servidor que confirma que el perfil ya no existe o está inactivo mantiene la baja definitiva. El bloqueo entre pestañas, las generaciones de vinculación y las comprobaciones antes de cada mutación siguen vigentes. En la reanudación, reconexión y actualización del worker se conservan los límites de reintento. El backend puede eliminar documentos vencidos (45 días) o tokens rechazados definitivamente; el cliente sigue recuperando el mismo ID cuando puede verificar permiso y sesión. La revisión de `functions/index.mjs` no encontró una escritura del backend que apague la intención local. No se cambiaron sus reglas, funciones, consultas de diagnóstico ni datos.

### Historial local y validación física

En **Ajustes** o **Mi cuenta**, abre **Diagnóstico de notificaciones** y usa **Copiar historial**. Muestra los últimos 100 eventos, con fecha, hora y zona del navegador, versión, motivo, estado, permiso, etapa y códigos permitidos cuando corresponden. La app y el worker usan almacenamiento local de ese navegador. No se guardan tokens, UID, credenciales, datos de clientes, rutas ni mensajes del SDK en el historial. No se transmite ni genera lecturas o escrituras en Firebase. Durante una indisponibilidad de IndexedDB se retiene una cola local en memoria hasta que vuelva; esos eventos pueden perderse si el proceso se termina antes de recuperar el almacenamiento.

Cuando se autorice una instalación con la candidata:

1. Actualiza el escritorio y el móvil sin limpiar datos. En el móvil usa la misma instalación donde ocurrió la incidencia. En iOS abre la PWA desde su icono de Inicio. Confirma la versión y conserva el historial desde el primer arranque.
2. En ambos dispositivos, activa los avisos y usa **Enviar prueba a este dispositivo**. Bloquea y desbloquea el teléfono, abre otra app y vuelve, cierra y reabre la PWA, y repite después de un reinicio. Alterna modo avión y restablécelo. Comprueba el interruptor, el permiso, el registro y la entrega real.
3. En el móvil, retira y vuelve a conceder el permiso del navegador con el interruptor marcado. Después desactívalo manualmente mientras esté bloqueado y comprueba que conceder el permiso no lo reactiva. Repite el cierre de sesión y abre dos ventanas en escritorio para verificar que un reintento tardío no revierta una baja.
4. Si el problema reaparece, copia el historial antes de cambiar permisos, borrar datos o volver a activar. Indica sistema, navegador o modo PWA y la hora aproximada. Comparte solo la línea diagnóstica o el historial local sin capturas que incluyan pedidos.

Las regresiones unitarias simulan permisos, reconexión, autenticación, pérdida o rotación del token y fallos de lectura. Chromium usa IndexedDB, Cache Storage, Web Locks y service workers reales con perfil móvil emulado. También se comprueba reapertura de un handle cerrado, copia del historial y actualización de `pedidos-v189` a `pedidos-v190`. FCM y el comportamiento del sistema operativo no se validaron en Android o iOS físicos.

### Revisión adicional del PR #20 · Intención ausente y suscripción al perfil

Una lectura exitosa sin registro de intención se distingue de una lectura fallida. El historial usa `primera-activacion`, `intencion-ausente`, `almacen-error` y `baja-manual` para esos casos. Un marcador anónimo de que hubo intención o baja puede sobrevivir a la pérdida de IndexedDB. Solo sirve para el diagnóstico y para impedir que se vuelva a migrar un vínculo legado. El worker exige la autorización vigente en IndexedDB, y una instalación antigua migra su vínculo al abrir la app con la cuenta correspondiente. Un ID de dispositivo, una suscripción push o un registro remoto por sí solos no autorizan la entrega.

Si el borrado de datos locales destruye también el marcador y el historial, el navegador ya no puede distinguir una instalación nueva de una instalación borrada. Se requiere activación explícita. Si solo desaparece la intención y queda el marcador, se puede identificar la ausencia inesperada, pero también se requiere activación explícita. El historial no se restaura desde Firebase.

Ante un error terminal transitorio de la suscripción al perfil, la app pausa la sesión local y reabre la suscripción con espera progresiva de uno a 60 segundos mientras conserva la misma sesión de Auth. Mientras no haya conexión espera sin iniciar una escucha nueva. Requiere un perfil activo confirmado por el servidor, descarta respuestas de escuchas anteriores y cancela el reintento al salir o cambiar de cuenta. Un error de permisos no entra en ese bucle.
