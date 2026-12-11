# Mi Contexto en Deska

Dos paneles de comunidad. Son dos porque Deska no deja que un panel con acciones para agentes (MCP) toque internet.

| Carpeta | Qué hace | Permisos |
|---|---|---|
| `mi-contexto/` | Escribir un mensaje y ver a los cuatro agentes prepararlo, oír la voz generada, enviarlo; ver si la persona lo escuchó; preguntar al expediente | `notify`, `open-url`, red sólo a `micontexto.frontera42.com` |
| `mi-contexto-memoria/` | El expediente como MCP para tus agentes: `leer_expediente`, `buscar_hecho` (lectura) y `proponer_mensaje` (escritura) | `agent`, `clipboard-write`, sin red |

## Probarlos

1. En Deska: Marketplace → cargar carpeta, y elegir `deska/mi-contexto`.
2. En el panel, **Ver la familia de ejemplo**. Con familia propia: en el portal, Expediente → **Abrir en Deska** da un código de un solo uso (diez minutos). El panel nunca pide contraseña.
3. Para el segundo panel: en el portal, Expediente → Conectar otra IA → **Descargar el archivo**, y traerlo al panel `mi-contexto-memoria`.

## Reglas que se respetan

- Sin `localStorage`, cookies, micrófono ni cámara: la llave de sesión vive en `deska.storage` y la voz se graba en el sitio (el panel lo abre con `open-url`).
- Nada se carga de fuera del paquete: sin fuentes ni librerías remotas; los colores son los del tema de Deska más el coral de la marca.
- `proponer_mensaje` rechaza con `invalid` lo que toque un tema o persona marcada «no se menciona». La regla es fija y peca de cuidadosa (dos tercios de las palabras de peso del tema). Nada se envía solo: el borrador queda a la vista para que la familia lo revise.
- `buscar_hecho` contesta sólo con hechos del expediente; si no hay, dice que no está.

## Qué se probó y qué no

Probado: revisión de `panel.json` con las herramientas de `deska-panel-examples` (el panel con red), el flujo completo del primero en su vista previa contra el servidor en línea, y las tres acciones del segundo con un `deska` simulado. No probado: dentro de la aplicación Deska real ni con un agente real llamando al MCP.
