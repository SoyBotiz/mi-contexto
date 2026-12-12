# Deska y MCP: cómo se usa, cómo se conecta, qué se protege y qué se probó

Para quien evalúa la integración con Deska. Todo lo que dice este documento está implementado y tiene dónde comprobarse; no describe planes.

## 1. Cómo se usa Deska en el proyecto

Mi Contexto vive en la web. En Deska vive lo que le sirve a un familiar que trabaja ahí: ver cómo va la persona sin salir del trabajo, y prestarle el expediente a sus agentes.

Son dos paneles de comunidad, y son dos por una regla de Deska que entendimos al construirlos: **un panel que ofrece acciones a los agentes no puede tener red**. Así, el panel que habla con el sitio no ofrece acciones, y el que ofrece acciones no puede sacar datos a internet.

| | `deska/mi-contexto` (0.2.1) | `deska/mi-contexto-memoria` (0.3.0) |
|---|---|---|
| Para qué | El día y la semana de la persona en hechos contados, un recuerdo para contarle hoy, y escribirle un mensaje que preparan los cuatro agentes | Darle el expediente a los agentes de quien usa Deska, y recibir lo que proponen |
| Permisos en `panel.json` | `notify`, `open-url` | `agent`, `clipboard-write` |
| Red | Sólo `micontexto.frontera42.com`, declarado en `network` | Ninguna |
| Acciones para agentes | Ninguna | Cinco, declaradas en `agent.actions` |
| Estado | La llave de sesión, en `deska.storage` | El expediente, los borradores y las fotos, en `deska.storage` y `deska.files` |
| SDK de Deska que usa | `deska.storage`, `deska.notify`, `deska.openUrl`, `deska.setTitle` | `deska.on('agent.action')`, `deska.agent.respond`, `deska.on('agent.connected')`, `deska.storage`, `deska.files`, `deska.clipboard` |

Qué hace cada pieza:

- **El panel `mi-contexto`** es un cliente del sitio. Muestra recibidos, escuchados y respondidos de la semana, quién no ha escrito y de qué pregunta la persona. Al escribir un mensaje, el servidor corre a Escucha, Contexto, Cuidado y Voz, y el panel muestra cada paso. Cambia su título con lo que falta por escuchar y avisa cuando la persona oye o responde.
- **El panel `mi-contexto-memoria`** guarda una copia del expediente que la familia descarga del portal y trae al panel. No se conecta a nada: sus datos son ese archivo.
- **El agente de Deska** (cualquiera que el usuario tenga en una tarea) descubre las acciones del panel, lee el expediente y propone. La familia decide.

## 2. Cómo funciona la conexión

Hay dos conexiones MCP distintas. No se mezclan.

### A. Agentes de Deska ↔ panel `mi-contexto-memoria`

Deska publica a sus agentes, por MCP, las acciones que el panel declara en `panel.json` (`agent.actions`, cada una con `kind`, esquema de entrada y de salida). El panel no abre ningún puerto ni servidor: recibe cada llamada como el evento `agent.action` con `callId`, `action` e `input`, y contesta con `deska.agent.respond(callId, resultado)`. Si la conexión con agentes está apagada en Deska, el panel lo detecta con `agent.connected` y lo dice en pantalla.

| Acción | `kind` | Entrada | Devuelve |
|---|---|---|---|
| `leer_expediente` | `read` | Nada | `persona`, `instrucciones`, `hechos` (cada uno con id, tipo, título, texto, quién lo escribió) y `no_se_menciona` (sólo el nombre o el tema) |
| `buscar_hecho` | `read` | `consulta` | `esta`, `vetado`, `hechos`. Si no hay nada, `esta: false`; no inventa |
| `resumen_de_la_semana` | `read` | Nada | Conteos de siete días: `recibidos`, `escuchados`, `respondidos`, `sin_escribir`, `temas_preguntados`. Sin texto de mensajes |
| `proponer_mensaje` | `write` | `de`, `texto` | Deja un borrador a la vista de la familia, o `invalid` si toca algo vetado |
| `proponer_foto` | `write` | `foto` (archivo de la carpeta de la tarea), `se_ve`, `parece` | Deja la foto como tarjeta para que la familia diga quién o qué sale, o `invalid` |

Autenticación: la da Deska. Al panel sólo llegan los agentes de las tareas del propio usuario, en su equipo. El `kind` le dice a Deska qué acciones leen y cuáles escriben.

### B. Cualquier cliente MCP ↔ servidor (`POST /api/mcp`)

Para agentes fuera de Deska, el servidor habla MCP por HTTP (`servidor/memoria.py`, `servidor/app.py`).

| Aspecto | Cómo es |
|---|---|
| Transporte | JSON-RPC 2.0 sobre HTTPS, un `POST` por mensaje a `https://micontexto.frontera42.com/api/mcp`. Acepta lotes de hasta 20 mensajes; un aviso sin `id` contesta `202` |
| Métodos | `initialize` (devuelve `protocolVersion`, `capabilities.tools`, `serverInfo` e `instructions`), `ping`, `tools/list`, `tools/call` |
| Autenticación | Llave de sólo lectura (rol `lector`) en `Authorization: Bearer …` o en `X-Llave`. Sin llave: `401` |
| Quién da la llave | Sólo quien creó la familia, desde el portal: Expediente → Conectar otra IA. La puede cambiar o quitar; al cambiarla, la anterior deja de servir |
| Acciones | `buscar_hecho`, `que_no_se_menciona`, `resumen_de_la_semana`, `contexto_para`. Las cuatro son de lectura |
| Qué devuelve | El resultado como JSON dentro de `content[0].text`. Una acción que no existe da el error `-32602`; un método que no existe, `-32601` |
| Límites | Cuerpo de hasta 20 KB; `consulta` a 400 caracteres, `de` a 60 y `mensaje` a 2 000 |

El mismo expediente se entrega también sin MCP, con la misma llave: `GET /api/memoria` (JSON), `/api/memoria.md` (Markdown) y `/api/memoria.zip` (un archivo por hecho).

### C. Panel `mi-contexto` ↔ servidor

No es MCP: es la API del sitio por HTTPS, al único dominio declarado en `network`. El panel **nunca pide la contraseña**. Quien ya entró al portal pide ahí un código de seis caracteres, de un solo uso y con diez minutos de vida (`POST /api/vinculo`); lo escribe en el panel y el panel recibe una llave de sesión propia con su mismo rol (`POST /api/vinculo/entrar`). La llave se guarda en `deska.storage`. La familia de ejemplo entra sin código.

## 3. Criterios de seguridad

Sólo lo que está implementado.

| Criterio | Cómo se cumple | Dónde se comprueba |
|---|---|---|
| Mínimo privilegio | La llave `lector` sólo abre `/api/memoria*` y `/api/mcp`. Con ella, leer el estado, mandar un mensaje, cambiar el expediente o crear otra llave contesta `403` | `lector()` y `solo(...)` en `servidor/app.py`; `test_la_llave_de_lectura_solo_lee_la_memoria` |
| Sólo lectura en el servidor MCP | Sus cuatro acciones leen. Ninguna escribe en el expediente ni manda mensajes | `ACCIONES` y `llamar()` en `servidor/memoria.py` |
| La llave se puede revocar | Quien creó la familia la cambia o la quita; la anterior deja de servir al momento | `test_quitar_o_cambiar_la_llave_la_apaga` |
| Lo vetado no sale | Un hecho que nombra a alguien o algo marcado «no se menciona» no se entrega. De lo vetado sale sólo el nombre o el tema, para que la otra IA sepa qué callar, nunca el detalle | `hechos()` y `no_se_menciona()` en `servidor/memoria.py`; `test_hechos_con_origen_y_sin_lo_vetado` |
| Lo vetado no se busca ni se propone | `buscar_hecho` contesta `no_se_menciona` y `contexto_para` contesta `enviar: false`. Como aquí no hay un agente que entienda rodeos, la regla peca de cuidadosa: un tema se da por tocado con dos tercios de sus palabras de peso | `_veto_cuidadoso()` en `servidor/memoria.py`; `vetoTocado()` en el panel; `test_mcp` |
| La regla no depende de un modelo | Es una regla fija. Un texto con instrucciones escondidas no la puede convencer | `revision_fija()` en `servidor/agentes.py`; `test_instrucciones_escondidas_no_saltan_la_regla` |
| Nada se envía solo | `proponer_mensaje` deja un borrador; la familia lo copia al otro panel y ahí pasa otra vez por Cuidado antes de enviarse. `proponer_foto` deja una tarjeta; nada entra al expediente hasta que la familia contesta y sube el archivo en el portal | `deska/mi-contexto-memoria/app.js` |
| El agente no pone nombres a las personas | `proponer_foto` pide describir sólo lo que se ve; quién es cada quien lo contesta la familia. Una descripción que toca algo vetado se rechaza con `invalid` | Descripción de la acción en `panel.json`; `app.js` |
| El panel con acciones no tiene red | No declara `network`. Lo que un agente lee del expediente no puede salir a internet desde el panel | `deska/mi-contexto-memoria/panel.json` |
| El panel con red no tiene acciones | Un agente no puede usarlo para mandar mensajes a la persona | `deska/mi-contexto/panel.json` |
| Sin contraseña en el panel | Código de un solo uso de diez minutos; con tope de intentos por dirección | `/api/vinculo` en `servidor/app.py` |
| Reglas del entorno de paneles | Sin `localStorage`, cookies, micrófono ni cámara; nada se carga de fuera del paquete, sólo el SDK de Deska; la voz se graba en el sitio, que el panel abre con `open-url` | `deska/*/index.html`, `deska/*/app.js` |
| Entradas acotadas | Tamaños topados y todo lo que entra al servidor pasa por `servidor/saneo.py` | `servidor/app.py` |
| El agente sabe cómo comportarse | `initialize` y `leer_expediente` devuelven instrucciones: usar sólo esos hechos, no mencionar lo vetado, no preguntarle a la persona si se acuerda | `INSTRUCCIONES` en `servidor/memoria.py` |
| Honestidad con el usuario | El panel avisa que las fotos las ve el modelo del agente. `resumen_de_la_semana` dice en su descripción que no es una evaluación | `deska/mi-contexto-memoria/app.js`, `panel.json` |

## 4. Evidencia de que se instaló y se probó

Todo en **Deska 2.10.0 sobre Linux**, con las dos carpetas cargadas como paneles.

| Fecha | Qué se hizo | Resultado |
|---|---|---|
| 10 dic 2026 | Cargar `deska/mi-contexto` | Deska aceptó el `panel.json`. Entró con la familia de ejemplo, preparó un mensaje con los cuatro agentes y lo envió; un mensaje que tocaba un tema vetado se detuvo y dijo por qué; el título cambió a «3 sin escuchar» |
| 10 dic 2026 | Cargar `deska/mi-contexto-memoria` y usar «Probar una acción» | `leer_expediente` devolvió 11 hechos y 3 vetos; `buscar_hecho` encontró el gato y marcó vetada la venta de la casa; `proponer_mensaje` aceptó un borrador y rechazó con `invalid` el que tocaba lo vetado |
| 11 dic 2026 | `resumen_de_la_semana` desde «Probar una acción» y el tablero de la semana | Respondió con los conteos de la familia de ejemplo |
| 11 dic 2026 | Cargar la versión 0.3.0 con `proponer_foto` | Deska la aceptó |
| 11 dic 2026 | **Tarea con un agente real** (Deska Harness) en una carpeta con cuatro fotos: «ordénalas para el expediente» | El agente encontró el panel por MCP, llamó una vez a `leer_expediente` y cuatro veces a `proponer_foto`. Propuso «El Datsun rojo», «El gato Clementino» y «Leo»; en el retrato de una mujer no propuso nada, para no adivinar. El panel mostró las cuatro tarjetas, la familia contestó y quedó «Guardar para el portal (4)» |

Dónde verlo:

- **En el video**, minuto 1:37: la tarea del agente real y las tarjetas en el panel (`https://youtu.be/l4KkAaZpzGk`).
- **Capturas** tomadas dentro de Deska: `deska/mi-contexto/screenshots/` (cuatro) y `deska/mi-contexto-memoria/screenshots/` (una).
- **Pasos para repetirlo**: `deska/LEEME.md`.

El servidor MCP se puede probar ahora mismo, sin instalar nada. Estas llamadas se hicieron el 11 de diciembre de 2026 contra producción, con la familia de ejemplo:

| Llamada | Respuesta |
|---|---|
| `tools/list` sin llave | `401`: «Hace falta la llave de lectura que da la familia.» |
| `initialize` | `protocolVersion: 2025-03-26`, `serverInfo: {name: "mi-contexto", version: "1"}`, `capabilities: {tools: {}}` |
| `tools/list` | `buscar_hecho`, `que_no_se_menciona`, `resumen_de_la_semana`, `contexto_para` |
| `buscar_hecho {consulta: "gato"}` | `estado: "hay"`, con el hecho «El gato Clementino» |
| `buscar_hecho {consulta: "la venta de la casa"}` | `estado: "no_se_menciona"`, sin hechos |
| `que_no_se_menciona` | Una persona y dos temas, sólo con su nombre |
| `contexto_para {de: "Rosa", mensaje: "Hola ma, hoy jugó Leo y metió un gol"}` | `enviar: true`, «Este mensaje te lo manda Rosa, tu hija. Leo es tu nieto.» |
| `contexto_para {de: "Rosa", mensaje: "Ya quedó la venta de la casa"}` | `enviar: false`, con el motivo |
| `tools/call` de una acción que no existe | Error `-32602` |

Para repetirlas (la llave de la familia de ejemplo es pública a propósito; con una familia propia se usa la llave de lectura del portal):

```bash
LLAVE=$(curl -s https://micontexto.frontera42.com/api/demo | python3 -c 'import sys,json; print(json.load(sys.stdin)["llave"])')
```

```bash
curl -s https://micontexto.frontera42.com/api/mcp -H "Authorization: Bearer $LLAVE" -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```bash
curl -s https://micontexto.frontera42.com/api/mcp -H "Authorization: Bearer $LLAVE" -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"buscar_hecho","arguments":{"consulta":"gato"}}}'
```

Y en las pruebas automáticas, sin red ni modelo: `test_mcp`, `test_la_llave_de_lectura_solo_lee_la_memoria`, `test_hechos_con_origen_y_sin_lo_vetado`, `test_paquete_un_archivo_por_hecho` y `test_quitar_o_cambiar_la_llave_la_apaga`, en `pruebas/test_servidor.py`.
