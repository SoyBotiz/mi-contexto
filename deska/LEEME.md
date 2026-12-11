# Mi Contexto en Deska

Dos paneles de comunidad. Son dos porque Deska no deja que un panel con acciones para agentes (MCP) toque internet.

| Carpeta | Qué hace | Permisos |
|---|---|---|
| `mi-contexto/` | **Cómo va su día y su semana, y escribirle sin salir del trabajo.** Tablero en hechos contados (recibidos, escuchados, respondidos, quién no le ha escrito, de qué pregunta), un recuerdo del expediente para contarle hoy, y el mensaje preparado por los cuatro agentes | `notify`, `open-url`, red sólo a `micontexto.frontera42.com` |
| `mi-contexto-memoria/` | **Datos de la familia para tus agentes, con permiso.** MCP con `leer_expediente`, `buscar_hecho`, `resumen_de_la_semana` (lectura) y `proponer_mensaje` y `proponer_foto` (escritura): el agente ordena una carpeta de fotos y la familia dice quién o qué sale | `agent`, `clipboard-write`, sin red |

## Probarlos

1. En Deska: Marketplace → cargar carpeta, y elegir `deska/mi-contexto`.
2. En el panel, **Ver la familia de ejemplo**. Con familia propia: en el portal, Expediente → **Abrir en Deska** da un código de un solo uso (diez minutos). El panel nunca pide contraseña.
3. Para el segundo panel: en el portal, Expediente → Conectar otra IA → **Descargar el archivo**, y traerlo al panel `mi-contexto-memoria`.

## Reglas que se respetan

- Sin `localStorage`, cookies, micrófono ni cámara: la llave de sesión vive en `deska.storage` y la voz se graba en el sitio (el panel lo abre con `open-url`).
- Nada se carga de fuera del paquete: sin fuentes ni librerías remotas; los colores son los del tema de Deska más el coral de la marca.
- `proponer_mensaje` rechaza con `invalid` lo que toque un tema o persona marcada «no se menciona». La regla es fija y peca de cuidadosa (dos tercios de las palabras de peso del tema). Nada se envía solo: el borrador queda a la vista para que la familia lo revise.
- `proponer_foto` pide al agente describir sólo lo que se ve. Quién es cada quien lo contesta la familia en el panel; el agente no pone nombres. Las fotos las ve el modelo del agente, y el panel lo avisa.
- `buscar_hecho` contesta sólo con hechos del expediente; si no hay, dice que no está.
- El tablero y `resumen_de_la_semana` cuentan hechos, sin texto de mensajes, sin puntajes y sin nadie de lo vetado. No son una evaluación de la persona.

## Qué se probó y qué no

Probado el 10 de diciembre dentro de **Deska 2.10.0 en Linux**, con las dos carpetas cargadas desde «Crear un panel»:

| Panel | Qué se comprobó en Deska |
|---|---|
| `mi-contexto` | Deska acepta su `panel.json`; entra con la familia de ejemplo; prepara un mensaje con los cuatro agentes y lo envía; un mensaje que toca un tema vetado no se envía y dice por qué; Cuidados contesta con el expediente; la voz se descarga y se toca; el título del panel cambia a «3 sin escuchar» |
| `mi-contexto-memoria` | Deska acepta su `panel.json` con MCP; desde «Probar una acción»: `leer_expediente` (11 hechos, 3 vetos), `buscar_hecho` (encuentra el gato; marca vetada la venta de la casa), `proponer_mensaje` (acepta uno, rechaza con `invalid` el que toca lo vetado) |

También dentro de Deska, el 11 de diciembre: el tablero con la semana de la familia de ejemplo y `resumen_de_la_semana` desde «Probar una acción».

El 11 de diciembre Deska 2.10.0 aceptó la versión 0.3.0 con `proponer_foto`. El recorrido de fotos (traer, contestar, guardar el archivo y subirlo al portal) se probó con un doble del SDK, sin agente real.

No probado: un agente real (Dex u otro) llamando al MCP en una tarea, el aviso de «escuchó o respondió», entrar con código de vínculo desde Deska, y la revisión de Deska para publicar (no se ha enviado).
