# Cierre del proyecto Mesa Abierta

Mesa Abierta reúne el dominio de renta de mobiliario, un servicio central con MySQL, el portal del cliente, el panel del personal y una aplicación Android centrada en entregar y recoger las piezas. El estado de las reservas y los importes se conservan en el servicio; cada interfaz presenta las tareas de su usuario.

## Qué se llevó al teléfono

El personal necesita consultar dirección y contacto, revisar piezas y registrar qué se entrega o se recoge mientras está en el lugar del evento. Esa parte necesita menos navegación y una cámara disponible a la mano. El catálogo completo, la edición de precios, la devolución de garantías y el resumen financiero permanecen en el panel. El cliente conserva el portal para elegir mobiliario y apartar fechas.

El dominio actual conoce administrador y cliente. La app de ruta usa una cuenta administradora; un rol específico de repartidor sería una mejora del modelo de autorización, no una etiqueta de interfaz que simule seguridad.

| Caso móvil | Adaptación al teléfono | Resultado en el servicio |
| --- | --- | --- |
| Consultar recorrido y reserva | Tarjetas con dirección, filtros simples, contacto y folio plegable | Consulta de la reserva existente |
| Registrar entrega | Importes calculados por el servidor, revisión y una confirmación | Estado entregada, cobros y fecha real |
| Registrar recolección | Tres cantidades por artículo, teclado numérico y confirmación | Estado devuelta, cargos e incidencias calculados por el dominio |
| Documentar estado de las piezas | Cámara en contexto y nota asociada al folio | Sin modificación de la API; evidencia privada local identificada como tal |
| Continuar sin cámara | Aviso visible y nota escrita | Se puede completar la entrega o recolección conectada al servicio |

## Cómo encajan las cinco piezas

El avance 1 concentra tipos y reglas de periodos inclusivos, existencias, garantías y daños en el dominio. El avance 2 lo expone mediante un servicio HTTP con autenticación, autorización y repositorios MySQL. El portal React del avance 3 permite al cliente explorar, cotizar, reservar y consultar sus movimientos. El panel Angular del avance 4 administra artículos e inventario y resuelve el ciclo operativo. La app Capacitor del avance 5 presenta únicamente el trabajo de ruta y sus evidencias locales.

El transporte del portal se extrajo a `compartido/http.ts`. Portal y móvil utilizan el mismo manejo del sobre HTTP, Bearer y respuesta 401. Los tipos provienen del dominio y los cálculos de renta, depósito, incidencias y disponibilidad permanecen en el servicio. El móvil no guarda reservas de negocio aparte ni agrega otro servidor. Sus fotos y notas son archivos privados del dispositivo, no registros sincronizados.

Una reserva creada por el cliente o el panel aparece en el recorrido; al entregar y recoger desde el móvil cambia el estado que leen el panel y el cliente. La prueba cruzada abre ambas interfaces y consulta el mismo folio devuelto. La garantía sigue devolviéndose desde el panel para mantener separada la responsabilidad de cobro.

## Qué aporta la cámara y cómo falla

La fotografía sirve para recordar el estado de las piezas antes de la entrega o al recogerlas; la nota vincula la observación con un momento y un folio. El permiso CAMERA está declarado y se solicita al pulsar Tomar fotografía. Se manejan permiso rechazado, cancelación, respuesta sin imagen, cámara ausente y fallas de almacenamiento. Si falla la captura se explica y se ofrece escribir una nota; si falla el guardado no se afirma que la evidencia se guardó.

La evidencia se almacena en `Directory.Data`, no en la galería pública. Se filtra por servidor y usuario y puede consultarse sin señal en la sesión abierta. Compartir requiere una decisión explícita en el selector del sistema. El archivo se pierde al borrar datos o desinstalar. Sin red no se registran entregas ficticias ni se mantiene una cola silenciosa.

## Decisiones que cambiaría al empezar de nuevo

Definiría antes un contrato para adjuntar evidencias al servicio. Conservarlas solo en el teléfono alcanza para el recorrido local, pero no permite que otro operador las consulte ni protege frente a la pérdida del aparato. Para corregirlo se necesitan endpoints autenticados por reserva, almacenamiento privado de objetos, límites de tamaño y tipo, metadatos, retención y pruebas de autorización. No bastaría con agregar una columna que guarde una ruta del teléfono.

Modelaría desde el inicio el rol de personal de ruta con permisos mínimos. Actualmente las rutas de operación requieren administrador; reutilizar ese rol evita inventar una autorización inexistente, pero da más privilegios de los necesarios. La mejora requiere política de roles, migración de usuarios y pruebas del servidor además de ocultar opciones.

Prepararía una dirección HTTPS compartida y ambientes de demostración desde el avance 2. La red local introduce IP variable, permisos de Windows y conflictos de puertos como el encontrado con el gimnasio. El cambio requiere alojamiento, configuración por ambiente, secretos privados y una cuenta de demostración con datos reproducibles.

Extraería el transporte compartido al comenzar el portal. Hacerlo en este avance permitió que portal y móvil usen la misma implementación, pero hacerlo antes habría evitado repetir decisiones de expiración y mensajes. Lo mantendría separado de la presentación, con pruebas de contrato para todas las aplicaciones.

Definiría identificadores de operación e idempotencia para conexiones inestables. Hoy el dominio impide repetir transiciones ya completadas y la interfaz consulta el estado real, pero una pérdida de respuesta obliga al operador a verificar antes de reintentar. Una cola fiable exigiría idempotencia del servidor, revisión de conflictos y acuses persistentes; no bastaría con guardar el formulario en el teléfono.

## Qué quedó fuera y qué requiere

| Pendiente | Trabajo necesario |
| --- | --- |
| Adjuntos centrales y recuperación de fotos | API de adjuntos, almacenamiento privado, retención, permisos y respaldo |
| Operación de negocio sin conexión | Idempotencia, cola durable, sincronización y resolución de conflictos |
| Rol específico de reparto | Modelo de permisos, cuentas, migraciones y pruebas 401 y 403 |
| Distribución formal | HTTPS, firma release custodiada, política de privacidad y canal de actualización |
| Planificación de rutas y ubicación | Decisión de producto, geocodificación y permiso en contexto; no se solicitó ubicación sin necesidad |
| Retención y cifrado de evidencias locales | Política de conservación y diseño de protección del dispositivo |

El alumno ya aportó cuatro capturas del Android real con la app abierta, el recorrido, el aviso de permiso de cámara negado y una fotografía guardada en Evidencias locales. Por instrucción del alumno, la captura que contiene esa fotografía se conserva solo en el reporte local; las capturas de acceso, recorrido y permiso negado sí se publican. El video final debe documentar además una operación de entrega o recolección desde Android y su reflejo en las otras interfaces. Las capturas de navegador y emulador se identifican como pruebas técnicas y no sustituyen esa evidencia. El video y la presentación ante el grupo los realiza el alumno con el sistema completo.
