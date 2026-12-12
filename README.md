# Mi Contexto

**Ya resolvimos la ventana de contexto de la IA. ¿Y la de los humanos?**

![Mi Contexto: la pantalla de la persona dice quién manda el mensaje y el dato que ayuda a entenderlo](docs/captura.jpg)

Una persona con memoria deteriorada recibe el mensaje, pero le falta el contexto. Mi Contexto se lo da antes. No es un chat: es un generador de contexto humano.

Una persona con memoria deteriorada (por una enfermedad, un traumatismo, la edad o algo temporal) recibe una nota de voz de su hija y no siempre sabe quién le habla ni de qué. El mensaje llega; lo que falta es el contexto.

Mi Contexto lo genera. Siete agentes escuchan cada mensaje, lo leen y arman lo que esa persona necesita oír antes: quién le habla, qué es de ella y el dato del expediente que ayuda a entender *ese* mensaje. Ana escribe «Encontré una foto de tu gato Clementino»; Carmen oye primero «Este mensaje te lo manda Ana, tu hija. Ana vive en Guadalajara.», después la voz de Ana, y junto al mensaje ve la foto de Clementino que la familia guardó. Luego puede contestar con su voz.

| Una mensajería | Mi Contexto |
|---|---|
| Entrega el mensaje tal cual | Lo escucha, lo transcribe y lo lee antes de entregarlo |
| Supone que sabes quién escribe | Dice quién es y qué lazo tiene, cada vez, sin preguntar «¿te acuerdas?» |
| El tema lo entiende quien recuerda | Elige del expediente el dato que ayuda a entender ese mensaje y reconoce de qué recuerdo habla |
| La foto la manda quien escribe | Pone la foto del recuerdo del que habla el mensaje, y si no hay, se la pide a la familia |
| Todo pasa | Detiene lo que toca un tema que la familia pidió no mencionar, y dice por qué |
| Hay que llenar un perfil | La familia platica: una entrevista por voz arma el expediente y pide las fotos en el momento |

El contexto nunca lo inventa un modelo: sale del expediente que la familia dictó, y el modelo sólo elige qué dato usar. Funciona hoy, en línea, en teléfono y en computadora.

Proyecto de Frontera42 para Deskathon 2026. Todo el código se escribió durante el evento.

## Para quien evalúa

| Criterio del Deskathon | Dónde se comprueba |
|---|---|
| Funciona de punta a punta | Qué se pide: «dile esto a mi mamá», con una nota de voz. Qué se recibe: el mensaje entregado en su pantalla, con quién le habla, el dato que ayuda a entenderlo, la voz y la foto. `https://micontexto.frontera42.com` → «Ver la familia de ejemplo», sin cuenta. `curl https://micontexto.frontera42.com/api/salud` dice qué está conectado. 72 pruebas en `pruebas/` |
| Los agentes hacen el trabajo | Siete agentes en `servidor/agentes.py` y `servidor/entrevista.py`; un agente de Deska clasifica fotos por MCP |
| Para el consumidor | La familia sólo habla; la persona toca un botón. Reglas en `AGENTS.md` |
| Originalidad | El contexto antes del mensaje y la lista de lo que no se menciona |
| Video y descripción | <https://youtu.be/l4KkAaZpzGk> (1:54), grabado sobre el producto real; se arma con `video/` |
| Extra: panel de comunidad de Deska | `deska/mi-contexto` y `deska/mi-contexto-memoria`, probados dentro de Deska 2.10.0 y enviados a su revisión. Cómo instalarlos: [abajo](#instalar-en-deska). En el video, 1:37 |
| Extra: acciones MCP para otros agentes | Cinco en `deska/mi-contexto-memoria/panel.json`, cuatro en `servidor/memoria.py` (`POST /api/mcp`). Conexión, seguridad y pruebas en [docs/deska-y-mcp.md](docs/deska-y-mcp.md) |

No es una propuesta ni una maqueta: corre en producción y se puede usar completo ahora. Corre en un servidor propio (Ubuntu, Caddy con HTTPS, servicio de systemd), no en una plataforma de demos. Se construyó en más de 180 commits entre el 10 y el 11 de diciembre de 2026, con 62 pasos anotados y medidos en [docs/bitacora-desarrollo.md](docs/bitacora-desarrollo.md).

El detalle de cada criterio, cómo comprobarlo en cinco minutos y qué prueba respalda cada afirmación están en [docs/criterios-deskathon.md](docs/criterios-deskathon.md).

## Partes

| Carpeta | Qué es |
|---|---|
| `web/` | Portal de la familia: entrada, mensajes, expediente, bitácora |
| `app/` | Webapp de la persona: una pantalla, a lo mucho dos botones |
| `servidor/` | Cuentas, familias y los agentes |
| `kit/` | Lenguaje visual y de voz: `mc.css`, guía viva y reglas |
| `comun/` | Conexión con el servidor que comparten `web/` y `app/` |
| `deska/` | Dos paneles de comunidad para Deska; ver `deska/LEEME.md` |
| `docs/` | Criterios y evidencia, Deska y MCP, hardware y modelos, stack, bitácora y la investigación de diseño |
| `pruebas/` | 72 pruebas del servidor, sin modelo, voz ni internet; la receta para correrlas en GitHub está en `.github/workflows/pruebas.yml` |
| `video/` | Con qué se graba y se arma el video sobre el producto real |

## Los agentes

Cuando alguien manda un mensaje, cuatro agentes lo preparan y dejan escrito lo que hizo cada uno. La familia lo ve en vivo.

| Agente | Qué decide | Con qué |
|---|---|---|
| Escucha | Transcribe la nota de voz y juzga su propio resultado: si duda, vuelve a oírla con otro motor; si sigue dudando, pide a la familia que revise | Whisper en tarjeta gráfica, con respaldo en el procesador |
| Contexto | Qué dato del expediente hace falta para entender el mensaje. Elige por id; no redacta | Modelo de lenguaje con una herramienta |
| Cuidado | Aprueba, le devuelve el trabajo a Contexto, o avisa a la familia si el mensaje toca algo que no se menciona | Modelo de lenguaje con una herramienta, más una regla fija que el modelo no puede saltarse |
| Voz | Graba la frase de contexto | Qwen3-TTS en tarjeta gráfica, con una voz clonada con permiso; respaldo en el procesador |

La transcripción y la voz corren en modelos abiertos, en una computadora propia con una tarjeta gráfica de consumo (RTX 2060 de 12 GB): los audios de la familia no van a servicios de voz de terceros. Equipo, modelos y tiempos medidos en [docs/hardware-y-modelos.md](docs/hardware-y-modelos.md).

Tres decisiones de diseño:

- **El modelo elige, la plantilla habla.** La frase que oye la persona sale de una plantilla fija con datos del expediente. El modelo no puede inventar un recuerdo porque nunca escribe la frase.
- **A lo vetado ni se le enseña.** Las personas marcadas «no se menciona» no se le muestran a Contexto, y Cuidado las revisa otra vez por nombre con una regla fija.
- **Si algo falla, se dice.** Sin modelo se usa una regla fija; sin voz grabada, la del aparato. El paso lo cuenta tal cual.

## Probarlo

En línea: <https://micontexto.frontera42.com>. En la entrada, **Ver la familia de ejemplo** abre una familia ficticia sin registrarte, con una guía de tres cosas para probar. En **Expediente → Su pantalla** está el QR que abre la pantalla de Carmen en otro aparato.

Quién ve qué:

| Quién | Cómo entra | Qué ve |
|---|---|---|
| Quien crea la familia | Correo y contraseña | Todo: mensajes de todos, expediente, bitácora |
| Los demás familiares | Se registran con el código de la familia | Sólo sus mensajes y las respuestas a ellos |
| La persona | Un enlace o QR, sin cuenta | Su pantalla de una cosa a la vez |

En tu máquina (Python 3.12 o más nuevo):

```bash
python3 -m venv .venv && .venv/bin/pip install -r servidor/requirements.txt
```

```bash
.venv/bin/uvicorn servidor.app:app --port 4173
```

- Portal de la familia: `http://localhost:4173/web/`
- Guía viva del kit: `http://localhost:4173/kit/`

Así corre sin modelo, sin transcripción y sin voz: los agentes usan sus reglas fijas y lo dicen en cada paso. Para prenderlos:

| Qué | Cómo |
|---|---|
| Modelo de lenguaje | `DEEPSEEK_API_KEY`, o `MC_MODELO_URL` + `MC_MODELO` + `MC_MODELO_LLAVE` para cualquier servicio compatible con «chat completions» |
| Transcripción y voz en el procesador | `pip install -r servidor/requirements-voz.txt` |
| Transcripción con tarjeta gráfica | `MC_ESCUCHA_URL` (ver `servidor/ncc/LEEME.md`) |
| Dirección pública para enlaces y QR | `MC_BASE` |

El frente no tiene compilación ni dependencias.

## Instalar en Deska

Son dos paneles de comunidad, en la carpeta `deska/`. Hace falta Deska 1.26 o más nuevo.

1. Descarga este repositorio.
2. En Deska: **Marketplace → Mis paneles → Crear un panel → Cargar una carpeta**, y elige `deska/mi-contexto`. Después **Agregar al lienzo**.
3. En el panel, pulsa **Ver la familia de ejemplo**. No pide cuenta ni contraseña.
4. Para que tus agentes usen el expediente, carga igual `deska/mi-contexto-memoria`. En el portal, **Expediente → Conectar otra IA → Descargar el archivo**, y tráelo al panel.
5. Pide en una tarea de Deska, por ejemplo: «Ordena las fotos de esta carpeta para el expediente». El agente usa las acciones del panel y la familia sólo confirma los nombres.

| Panel | Acciones que otros agentes pueden usar |
|---|---|
| `mi-contexto-memoria` | `leer_expediente`, `buscar_hecho`, `resumen_de_la_semana` (lectura); `proponer_mensaje`, `proponer_foto` (sólo proponen) |

Los dos están enviados a la revisión de Deska; al aprobarse se instalan desde el Marketplace. Detalle en [deska/LEEME.md](deska/LEEME.md) y [docs/deska-y-mcp.md](docs/deska-y-mcp.md).

## El expediente como memoria abierta

El expediente también se entrega como memoria que cualquier IA puede leer: un hecho por entrada, con id, tipo, quién lo escribió y cuándo. Quien creó la familia crea (y quita) una llave de sólo lectura en «Expediente → Conectar otra IA».

| Ruta | Qué entrega |
|---|---|
| `GET /api/memoria` | JSON: hechos, lista «no se menciona» y preguntas sin respuesta |
| `GET /api/memoria.md` | Lo mismo en un solo Markdown |
| `GET /api/memoria.zip` | Un archivo Markdown con encabezado por hecho, más `MEMORIA.md` y `NO_SE_MENCIONA.md` |
| `POST /api/mcp` | Servidor MCP por HTTP con `buscar_hecho`, `que_no_se_menciona`, `resumen_de_la_semana` y `contexto_para` |

La llave va en `X-Llave` o en `Authorization: Bearer`. Sólo lee: no ve mensajes ni audios y no cambia nada. De lo vetado sale el nombre o el tema, nunca el detalle; un hecho que lo nombra no sale. Lo que la familia corrige a mano en un contexto se guarda como hecho con su origen.

## Alta por entrevista

Una familia nueva no llena formularios: platica (`#/entrevista` en el portal). Se toca «Empezar a platicar» una vez; la pregunta se oye en voz, el micrófono se abre solo y, al callar, la respuesta se anota y sigue la siguiente.

| Agente | Qué hace | Candado |
|---|---|---|
| Entrevistador | Decide qué preguntar según lo que falta en el expediente | Las preguntas son plantillas; el modelo sólo elige cuál sigue, por id |
| Escucha | Transcribe y corrige nombres mal escritos («cuernabaca» → «Cuernavaca») | La corrección sólo pasa si son las mismas palabras, en el mismo orden y casi con las mismas letras |
| Archivista | Separa de la respuesta personas, lazos, datos, recuerdos y lo que no se menciona | Cada dato debe estar hecho con palabras de la respuesta (regla fija) |
| Voz | Dice las preguntas | Se graban de antemano, mientras se contesta la anterior; si aún no está, la dice el aparato |

Cuando una respuesta deja a una persona o un recuerdo nuevo, la entrevista pide su foto ahí mismo: «Tomar foto» abre la cámara del teléfono (la de enfrente si la foto es de quien contesta), «Elegir una» abre las fotos guardadas y «Ahora no» sigue con la plática sin volver a pedirla.

Además de lo básico hay un banco de 24 preguntas que sirven para casi cualquier persona (música, comida, oficio, mascotas, lo que le da calma); salen de cinco en cinco y cada una deja un recuerdo. Si ya hay familia pero ningún recuerdo, se empieza por los recuerdos. La entrevista se retoma cuando sea desde Expediente: no empieza de cero, pregunta a partir de lo que ya hay («Ya tengo a Rosa y Leo. ¿Alguien más le va a escribir?»). Todo lo dicho queda en pantalla como historial, con lo que se anotó de cada respuesta y un botón «Corregir» que deshace exactamente lo que esa respuesta puso. Sin modelo, la respuesta se guarda tal cual donde la pregunta lo permite, y la pantalla lo dice. Código en `servidor/entrevista.py`.

## Estado

**Funciona hoy, en línea**
- Alta por entrevista: la familia contesta por voz y los agentes arman el expediente.
- Cuentas con código de familia, recuperación de contraseña y roles: quien crea la familia ve todo; cada familiar, lo suyo. La persona entra con un QR, sin contraseña.
- Mensajes entre aparatos con siete agentes reales; un mensaje de voz queda listo en 11 a 16 s.
- Mensajes que tocan un tema sensible se detienen y dicen por qué.
- Contexto dicho con una voz elegida, y se puede oír antes de enviar.
- La persona vuelve a oír sus mensajes guardados, por quien los mandó y con su foto.
- Foto del recuerdo junto al mensaje. La entrevista la pide en cuanto se habla de alguien o de algo («¿Tienes una foto de Clementino?») y abre la cámara del teléfono; también se sube con un QR.
- Cuidados: medicamentos y preguntas por voz que se contestan sólo con el expediente.
- Expediente como memoria abierta para otras IA, con servidor MCP.
- Base de datos cifrada y 72 pruebas automáticas.
- Dos paneles de comunidad de Deska (`deska/`), probados dentro de Deska 2.10.0: el día y la semana en hechos contados con los mensajes y sus agentes, y el expediente como MCP para tus agentes (cinco acciones).
- Un agente de Deska clasifica una carpeta de fotos para el expediente: lee el expediente por MCP, mira cada foto y la familia sólo confirma quién sale. Probado con un agente real.
- Ajustes: instalar como aplicación, avisos en el aparato y acerca de.

**Aún no**
- Avisos con la aplicación cerrada.
- Transcripción de la respuesta de la persona.
- Distinguir voces por su sonido.
- Entender qué hay en una foto dentro del producto; en Deska la describe el agente de quien lo usa.

**Sin probar**
- Micrófono, cámara y tamaños en un teléfono y una tableta reales.
- Con una persona con memoria deteriorada y su familia.

## Más documentación

| Documento | Qué explica |
|---|---|
| [docs/criterios-deskathon.md](docs/criterios-deskathon.md) | Cada criterio del Deskathon y cómo se cumple |
| [docs/deska-y-mcp.md](docs/deska-y-mcp.md) | Cómo se usa Deska, cómo conecta el MCP, sus criterios de seguridad y qué se probó en un Deska real |
| [docs/hardware-y-modelos.md](docs/hardware-y-modelos.md) | Con qué equipo y qué modelos locales se generan la voz y la transcripción, y cuánto tardan |
| [docs/stack.md](docs/stack.md) | El stack completo: frente, servidor, base, agentes, máquinas y seguridad |
| [docs/bitacora-desarrollo.md](docs/bitacora-desarrollo.md) | Qué se hizo paso a paso y qué se midió |
| [docs/memoria-deteriorada.md](docs/memoria-deteriorada.md) | La investigación de diseño |
| [docs/cruce-ui-ux.md](docs/cruce-ui-ux.md) | Esa investigación cruzada con cada pantalla |
| [docs/guion-video.md](docs/guion-video.md) | El video escena por escena, con sus minutos |
| [docs/entrega.md](docs/entrega.md) | Lo que se escribió en el formulario de entrega |
| [docs/pendientes.md](docs/pendientes.md) | Lo que sigue |
| [AGENTS.md](AGENTS.md) | Las reglas con las que trabajaron los agentes de código |

## Límites que nos pusimos

- No se pregunta «¿te acuerdas?» ni nada que examine la memoria.
- No se inventan recuerdos ni datos.
- No se promete tratamiento, diagnóstico ni mejoría. La bitácora cuenta hechos; no es una evaluación clínica.
- La familia de ejemplo es ficticia.

## Licencia y créditos

El código es de Frontera42 y se publica con licencia MIT ([LICENSE](LICENSE)).

- Fuente Nunito, licencia SIL Open Font 1.1 (`kit/fuentes/OFL.txt`).
- Las fotos de la familia de ejemplo son de banco libre; su origen está en `servidor/ejemplo/CREDITOS.md`.
