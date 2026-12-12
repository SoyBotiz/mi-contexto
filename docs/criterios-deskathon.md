# Criterios del Deskathon y dónde se comprueba cada uno

Deskathon 2026, tema «Agentes para todos»: alguien que no programa pide algo y recibe el resultado terminado. «No queremos otro chat». Equipo Frontera42. Todo el código se escribió durante el evento.

Este documento es para quien evalúa, sea una persona o una IA: cada criterio trae lo que se pide, cómo se cumple y el archivo o la dirección donde se comprueba.

## Resumen

| Criterio | Puntos | Se cumple | Dónde se comprueba |
|---|---|---|---|
| Funciona de punta a punta | 30 | Sí. En línea, con familia de ejemplo que se abre sin cuenta | `https://micontexto.frontera42.com`, `servidor/app.py`, `pruebas/test_servidor.py` (72 pruebas) |
| Los agentes hacen el trabajo | 25 | Sí. Siete agentes dentro del producto, coordinados, y un agente de Deska que clasifica fotos | `servidor/agentes.py`, `servidor/entrevista.py`, `deska/mi-contexto-memoria/` |
| Para el consumidor | 20 | Sí. La familia sólo habla; la persona toca un botón | `app/`, `web/`, `docs/memoria-deteriorada.md`, `docs/cruce-ui-ux.md` |
| Originalidad | 15 | Sí. El contexto antes del mensaje y la lista de lo que no se menciona | `README.md`, `servidor/contexto.py` |
| Video y descripción | 10 | Sí. Video de 1:54 grabado sobre el producto real | `https://youtu.be/l4KkAaZpzGk`, `video/`, `README.md` |
| Extra: panel de comunidad en Deska | +7 | Sí. Dos paneles que corren dentro de Deska 2.10.0, con capturas y manifiesto válidos | `deska/mi-contexto/`, `deska/mi-contexto-memoria/`, `deska/LEEME.md`, `docs/deska-y-mcp.md` |
| Extra: acciones para otros agentes (MCP) | +3 | Sí. Cinco acciones MCP en el panel y cuatro en el servidor | `deska/mi-contexto-memoria/panel.json`, `servidor/memoria.py`, `docs/deska-y-mcp.md` |

## Es un producto que corre, no una propuesta

Todo lo que este documento afirma se puede comprobar desde fuera, sin pedirnos nada. Cinco comprobaciones, de la más rápida a la más completa:

| Qué se afirma | Cómo comprobarlo | Qué debe salir |
|---|---|---|
| Está en producción | `curl https://micontexto.frontera42.com/api/salud` | `{"modelo":true,"escucha":true,"voz":true,"correo":true}`: modelo de lenguaje, transcripción, voz y correo conectados |
| El flujo completo se usa sin cuenta | Abrir `https://micontexto.frontera42.com` → «Ver la familia de ejemplo». La guía del inicio propone tres pasos: enviarle un mensaje a Carmen, abrir su pantalla y preguntar algo en Cuidados | El mensaje pasa por Escucha, Contexto, Cuidado y Voz a la vista; en la pantalla de Carmen se oye el contexto y luego el mensaje; «Empezar de nuevo» restaura los datos |
| Los agentes detienen lo vetado | En la familia de ejemplo, escribir un mensaje que nombre un tema de «No se menciona» (están en Expediente) | El mensaje se detiene y dice por qué; no se puede enviar |
| El servidor hace lo que dice | `python3 -m venv .venv && .venv/bin/pip install -r servidor/requirements.txt -r servidor/requirements-pruebas.txt` y luego `.venv/bin/python -m unittest discover -s pruebas -t .` | `Ran 72 tests` y `OK` en unos 8 s, sin modelo, sin voz y sin internet |
| El video muestra el producto real | `https://youtu.be/l4KkAaZpzGk` (1:54) | Las pantallas son grabaciones del sitio en línea y de Deska; los momentos de cada criterio están abajo |

### Lo que se construyó, contado

| Qué | Cuánto | Dónde se cuenta |
|---|---|---|
| Commits | Más de 180, del 10 de diciembre a las 18:07 al 11 de diciembre, uno por parte y con su motivo | `git log --reverse --date=iso` |
| Pasos de trabajo, cada uno con lo que se midió | 62 | `docs/bitacora-desarrollo.md` |
| Pruebas automáticas del servidor | 72 | `pruebas/test_servidor.py` |
| Rutas del servidor, cada una con quién puede usarla | 47 | `servidor/app.py`, `solo(...)` |
| Agentes dentro del producto | 7 | `servidor/agentes.py`, `servidor/entrevista.py`, `servidor/escucha.py`, `servidor/voz.py`, `servidor/memoria.py` |
| Paneles de Deska | 2, con 5 acciones MCP | `deska/`, `docs/deska-y-mcp.md` |
| Acciones MCP del servidor | 4 | `servidor/memoria.py` |

### Por qué cabe en dos días

No es magia ni maqueta; son decisiones que quitan trabajo, y cada una se ve en el repositorio:

- **Frente sin compilación ni dependencias.** HTML, CSS y JavaScript planos (`web/`, `app/`, `kit/`). No hay framework que configurar ni paquetes que instalar.
- **Un servidor pequeño.** FastAPI sobre SQLite, un documento sellado por familia. Unas 6 300 líneas entre el servidor, el JavaScript del frente y las pruebas.
- **Escrito con agentes de código bajo reglas fijas.** `AGENTS.md` trae el mapa, las reglas técnicas y las diez reglas de producto; cada paso terminado quedó en la bitácora con su medición. Por eso hay más de 180 commits pequeños y no unos cuantos grandes.
- **El modelo elige y la plantilla escribe.** Como ningún modelo redacta lo que la persona oye, no hubo que afinar instrucciones largas ni revisar textos generados: se prueba con reglas fijas (`pruebas/`), sin modelo.
- **Infraestructura propia ya disponible.** Un servidor con dominio y certificado, y una computadora con tarjeta gráfica para transcripción y voz (`docs/hardware-y-modelos.md`). Durante el evento se escribió el código, no se montó la infraestructura.
- **Cada pieza tiene respaldo y lo dice.** Sin modelo, sin tarjeta gráfica o sin voz, el mensaje sale igual por regla fija, y el paso lo cuenta en pantalla. Por eso el sitio no depende de que todo esté encendido para funcionar.

### De dónde salen las voces

La transcripción (Whisper `large-v3-turbo`) y la voz (Qwen3-TTS 1.7B, con una voz clonada con permiso) corren en modelos abiertos, en una computadora propia con una RTX 2060 de 12 GB. No se usa ningún servicio de voz de terceros: los audios de la familia no salen de equipo propio. Una nota de voz queda lista de punta a punta en 15.8 s, medido en producción. Equipo, memoria usada, tiempos y cómo comprobarlo: `docs/hardware-y-modelos.md`.

### Qué prueba respalda cada afirmación

| Afirmación | Prueba en `pruebas/test_servidor.py` |
|---|---|
| Un mensaje normal pasa y el contexto sale del expediente | `test_un_mensaje_normal_pasa_y_el_contexto_sale_del_expediente` |
| Nombrar a alguien vetado detiene el mensaje | `test_nombrar_a_quien_no_se_menciona_detiene_el_mensaje`, `test_un_tema_vetado_detiene_el_mensaje` |
| Instrucciones escondidas en un mensaje no saltan la regla | `test_instrucciones_escondidas_no_saltan_la_regla` |
| Memoria contesta sólo del expediente y no inventa | `test_pregunta_contesta_del_expediente`, `test_pregunta_sin_dato_no_inventa`, `test_pregunta_sobre_lo_que_no_se_menciona` |
| Cada familiar ve sólo lo suyo; la persona sólo su pantalla | `test_cada_quien_ve_lo_suyo`, `test_la_persona_solo_ve_su_pantalla`, `test_otra_familia_no_ve_nada` |
| Cuentas reales con recuperación | `test_crear_entrar_y_salir`, `test_enlace_de_un_solo_uso`, `test_olvide_no_revela_quien_tiene_cuenta`, `test_freno_de_intentos` |
| Otras IA leen el expediente sin lo vetado | `test_mcp`, `test_la_llave_de_lectura_solo_lee_la_memoria`, `test_hechos_con_origen_y_sin_lo_vetado` |
| El mensaje lleva la foto del recuerdo; lo vetado nunca sale en foto | `test_el_mensaje_lleva_la_foto_del_recuerdo`, `test_a_quien_no_se_menciona_nunca_sale_su_retrato` |
| La entrevista arma el expediente y pide la foto | `test_la_entrevista_pide_la_foto_de_lo_que_acaba_de_anotar`, `test_algo_mencionado_nace_como_recuerdo` |

## 1. Funciona de punta a punta (30)

Qué pide: un producto que se use completo, no una maqueta.

Cómo se cumple:

- Está en línea en `https://micontexto.frontera42.com`. La familia de ejemplo se abre sin cuenta desde la entrada.
- Corre en un servidor propio (Ubuntu, Caddy con HTTPS, servicio de systemd), no en una plataforma de demos. Detalle en `docs/stack.md`.
- El recorrido completo corre en aparatos distintos:
  1. Alguien crea la familia y platica con el Entrevistador: oye la pregunta, contesta en voz y sigue.
  2. Comparte el código; cada familiar crea su cuenta.
  3. Un familiar graba una nota de voz.
  4. Los agentes la transcriben, eligen el contexto, revisan lo vetado y graban la voz.
  5. El familiar oye cómo quedó y envía.
  6. La persona abre su pantalla con un QR, oye el contexto y el mensaje, ve la foto del recuerdo y responde con su voz.
  7. La familia oye la respuesta y ve los hechos en la bitácora.
- Cuentas reales: contraseña cifrada con scrypt (`servidor/cifrado.py`), recuperación por correo con enlace de un solo uso, sesiones que caducan, roles (`solo(...)` en `servidor/app.py`).
- En el video: 0:39 la entrevista pregunta en voz y anota; 0:55 una nota de voz pasa por los cuatro agentes; 1:13 un mensaje se detiene por un tema vetado; 1:20 la pantalla de la persona; 1:30 Cuidados.
- Estado en el servidor, un documento sellado por familia (`servidor/cifrado.py`); todo lo que entra pasa por `servidor/saneo.py`.
- 72 pruebas automáticas del servidor: `.venv/bin/python -m unittest discover -s pruebas -t .`
- Cada pieza tiene respaldo: si falta el modelo, la tarjeta gráfica o la voz, el mensaje sale igual y la pantalla lo dice.

## 2. Los agentes hacen el trabajo (25)

Qué pide: que el trabajo lo hagan agentes, no la persona llenando pantallas.

Cómo se cumple: la familia sólo habla. Siete agentes hacen lo demás.

| Agente | Trabajo que le quita a la familia | Cómo se le limita |
|---|---|---|
| Entrevistador | Decidir qué falta en el expediente y preguntarlo | Preguntas de plantilla; el modelo sólo elige cuál sigue |
| Archivista | Pasar lo que se dijo a personas, lazos, datos, recuerdos y vetos | Sólo palabras de la respuesta; todo queda a la vista con su botón de corregir |
| Escucha | Transcribir la nota de voz y corregir nombres mal escritos | Con poca confianza prueba otro motor y avisa; al corregir no puede cambiar palabras |
| Contexto | Elegir qué dato necesita la persona para entender el mensaje, y qué recuerdo toca | Elige por id; la frase la escribe una plantilla |
| Cuidado | Revisar que no se toque a nadie ni nada vetado | Puede devolverle el trabajo a Contexto hasta dos veces; lo vetado lo decide además una regla fija |
| Voz | Decir el contexto en voz | Dice con qué voz grabó; el texto siempre va escrito |
| Memoria | Contestarle a quien cuida lo que la persona pregunta | Sólo con hechos del expediente y citando cuáles; si no está, lo dice |

Rasgos de agente, no de formulario con modelo:

- **Se coordinan.** Cuidado devuelve el contexto a Contexto con el motivo, y Contexto elige de nuevo.
- **Deciden parar.** Si el mensaje toca un tema vetado, se detiene y no se envía.
- **Proponen.** «Mencionaste un Datsun rojo. Puedes añadir una foto.» Si no estaba en el expediente, nace como recuerdo.
- **Dejan rastro.** Cada paso queda escrito y la familia lo ve en «Cómo se preparó».
- **Aprenden de la corrección.** Lo que la familia corrige a mano queda como hecho con su autor.

**Un agente de Deska va un paso más allá.** Con el panel `mi-contexto-memoria`, un agente de Deska recorre una carpeta de fotos del equipo de la familia, lee el expediente por MCP, mira cada foto y la propone con lo que se ve; la familia sólo contesta «¿Es Rosa?» o «¿Quién sale aquí?». Probado el 11 de diciembre con un agente real (Deska Harness): leyó el expediente, clasificó cuatro fotos, y en el retrato que no podía identificar no adivinó. Está en el video, en 1:37.

Agentes también para construirlo: el repositorio se escribió con agentes de código siguiendo `AGENTS.md`; el registro está en `docs/bitacora-desarrollo.md`.

## 3. Para el consumidor (20)

Qué pide: que sirva a personas comunes, no a técnicos.

Cómo se cumple:

- **Para quién:** familias de una persona con memoria deteriorada, por demencia, traumatismo u otra causa. No se nombra ningún diagnóstico en la interfaz.
- **La persona no aprende nada:** sin cuenta, sin contraseña, a lo mucho dos botones con icono y texto, sin gestos ni tiempos límite. Única excepción, documentada: la cuadrícula de retratos de «Mensajes guardados», donde se elige una cara (`docs/cruce-ui-ux.md`).
- **Vuelve a oír lo que quiera:** sus mensajes quedan guardados por quien los mandó, con su foto; «Oír otra vez» dice de quién es el mensaje.
- **La familia no llena formularios:** habla. Cada pantalla tiene una sola cosa que ver y una que hacer.
- **Diseñado sobre guías reales** de diseño para memoria deteriorada (`docs/memoria-deteriorada.md`), cruzadas pantalla por pantalla (`docs/cruce-ui-ux.md`).
- **Diez reglas de producto no negociables** en `AGENTS.md`: nunca preguntar «¿te acuerdas?», nunca inventar, nunca dar contexto de lo vetado, lo dicho también va escrito.
- **Privacidad que una familia entiende:** quien creó la familia ve todo; cada familiar ve sólo lo suyo; sólo ella o él cambia los temas que no se mencionan.
- **Ayuda en palabras llanas** (`web/ayuda.html`) y ajustes de letra, voz, fotos y silencio de noche.
- **Honestidad:** no se promete tratamiento ni mejoría; la bitácora sólo cuenta hechos.

## 4. Originalidad (15)

Qué pide: una idea propia.

Cómo se cumple:

- No es un chat ni un recordatorio. Es **el dato que hace falta, dicho antes del mensaje**: «Este mensaje te lo manda Rosa, tu hija. Leo es tu nieto.»
- **La lista de lo que no se menciona** es pieza central: detiene mensajes, filtra respuestas, rechaza fotos y viaja como aviso a otras IA.
- **El modelo elige y la plantilla escribe.** Ningún modelo redacta lo que la persona oye; por eso nada se inventa.
- **Voz y transcripción en modelos locales,** en hardware propio de consumo: privacidad de la familia, sin costo por mensaje y con respaldo si se apaga (`docs/hardware-y-modelos.md`).
- **El expediente es de la familia y es abierto:** otras IA lo leen con permiso, en JSON, Markdown o MCP.
- **Armar el expediente platicando y con fotos clasificadas por un agente**, en vez de llenar un formulario.

## 5. Video y descripción (10)

- Video en `https://youtu.be/l4KkAaZpzGk`, de 1:54. Todas las pantallas son grabaciones del producto real: el sitio en línea con la familia de ejemplo y Deska con un agente real. Se arma con `video/grabar.cjs`, `video/armar.py` y `video/render.sh`; los tiempos salen de la narración.
- Descripción: `README.md` y este documento.

## Extra: funciona como panel de comunidad de Deska (+7)

Dos paneles, porque Deska no deja que un panel con acciones para agentes toque internet.

| Panel | Para qué | Permisos |
|---|---|---|
| `deska/mi-contexto` (0.2.1) | El día y la semana de la persona en hechos contados, y escribirle con los cuatro agentes sin salir de Deska | `notify`, `open-url`, red sólo a `micontexto.frontera42.com` |
| `deska/mi-contexto-memoria` (0.3.0) | El expediente para los agentes de quien usa Deska, y la clasificación de fotos | `agent`, `clipboard-write`, sin red |

Qué se comprobó dentro de Deska 2.10.0:

- Deska acepta los dos `panel.json` al cargarlos, sin problemas que corregir.
- Cumplen las reglas del entorno de paneles: sin `localStorage`, cookies, micrófono ni cámara; nada se carga de fuera del paquete; estado en `deska.storage` y archivos en `deska.files`; colores del tema de Deska.
- Cada panel trae `icon.svg` y `screenshots/`, lo que Deska pide para publicarlo.
- `mi-contexto`: entra con la familia de ejemplo, prepara un mensaje con los cuatro agentes y lo envía; un mensaje que toca un tema vetado se detiene y dice por qué; el título del panel cambia con lo que falta por escuchar.
- `mi-contexto-memoria`: las cinco acciones responden desde «Probar una acción» y desde una tarea con un agente real.

- **Enviados a la revisión de Deska** el 11 de diciembre: `mi-contexto` 0.2.1 y `mi-contexto-memoria` 0.3.0 pasaron las comprobaciones del envío y están «esperando revisión».

Cómo se conecta cada panel, qué protege y la tabla de pruebas con fecha: `docs/deska-y-mcp.md`.

Cómo probarlo: en Deska, cargar la carpeta `deska/mi-contexto` y pulsar «Ver la familia de ejemplo». Pasos completos en `deska/LEEME.md`.

## Extra: acciones MCP para otros agentes (+3)

En el panel (`deska/mi-contexto-memoria/panel.json`), cinco acciones con esquema de entrada y de salida:

| Acción | Tipo | Qué hace |
|---|---|---|
| `leer_expediente` | lectura | Los hechos que escribió la familia y la lista de lo que no se menciona |
| `buscar_hecho` | lectura | Busca en el expediente; si no hay, lo dice y no inventa |
| `resumen_de_la_semana` | lectura | Siete días en hechos contados, sin texto de mensajes |
| `proponer_mensaje` | escritura | Deja un borrador para la familia; rechaza con `invalid` lo que toca algo vetado |
| `proponer_foto` | escritura | Trae una foto de la carpeta de la tarea con lo que se ve; la familia dice quién o qué sale |

En el servidor (`servidor/memoria.py`, `POST /api/mcp`), cuatro acciones de sólo lectura para cualquier cliente MCP: `buscar_hecho`, `que_no_se_menciona`, `resumen_de_la_semana` y `contexto_para`. Se entra con una llave de sólo lectura que la familia crea y quita desde el portal; todo lo que sale pasa por `memoria.py`, que quita lo vetado. El mismo expediente se entrega en JSON, en Markdown y en un paquete con un archivo por hecho.

Transporte, autenticación, criterios de seguridad y las llamadas hechas contra producción están en `docs/deska-y-mcp.md`.

Probado con un agente real de Deska en una tarea: llamó a `leer_expediente` y cuatro veces a `proponer_foto`, y el panel mostró las cuatro fotos para que la familia contestara.
