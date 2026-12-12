# Criterios del Deskathon y dónde se comprueba cada uno

Deskathon 2026, tema «Agentes para todos»: alguien que no programa pide algo y recibe el resultado terminado. «No queremos otro chat». Equipo Frontera42. Todo el código se escribió durante el evento.

Este documento es para quien evalúa, sea una persona o una IA: cada criterio trae lo que se pide, cómo se cumple y el archivo o la dirección donde se comprueba.

## Resumen

| Criterio | Puntos | Se cumple | Dónde se comprueba |
|---|---|---|---|
| Funciona de punta a punta | 30 | Sí. En línea, con familia de ejemplo que se abre sin cuenta | `https://micontexto.frontera42.com`, `servidor/app.py`, `pruebas/test_servidor.py` (72 pruebas) |
| Los agentes hacen el trabajo | 25 | Sí. Siete agentes dentro del producto, coordinados, y un agente de Deska que clasifica fotos | `servidor/agentes.py`, `servidor/entrevista.py`, `deska/mi-contexto-memoria/` |
| Para el consumidor | 20 | Sí. La familia sólo habla; la persona sólo toca un botón | `app/`, `web/`, `docs/memoria-deteriorada.md`, `docs/cruce-ui-ux.md` |
| Originalidad | 15 | Sí. El contexto antes del mensaje y la lista de lo que no se menciona | `README.md`, `servidor/contexto.py` |
| Video y descripción | 10 | Sí. Video de menos de 2 minutos grabado sobre el producto real | `video/`, `README.md` |
| Extra: panel de comunidad en Deska | +7 | Sí. Dos paneles que corren dentro de Deska 2.10.0, con capturas y manifiesto válidos | `deska/mi-contexto/`, `deska/mi-contexto-memoria/`, `deska/LEEME.md` |
| Extra: acciones para otros agentes (MCP) | +3 | Sí. Cinco acciones MCP en el panel y tres en el servidor | `deska/mi-contexto-memoria/panel.json`, `servidor/memoria.py` |

## 1. Funciona de punta a punta (30)

Qué pide: un producto que se use completo, no una maqueta.

Cómo se cumple:

- Está en línea en `https://micontexto.frontera42.com`. La familia de ejemplo se abre sin cuenta desde la entrada.
- El recorrido completo corre en aparatos distintos:
  1. Alguien crea la familia y platica con el Entrevistador: oye la pregunta, contesta en voz y sigue.
  2. Comparte el código; cada familiar crea su cuenta.
  3. Un familiar graba una nota de voz.
  4. Los agentes la transcriben, eligen el contexto, revisan lo vetado y graban la voz.
  5. El familiar oye cómo quedó y envía.
  6. La persona abre su pantalla con un QR, oye el contexto y el mensaje, ve la foto del recuerdo y responde con su voz.
  7. La familia oye la respuesta y ve los hechos en la bitácora.
- Cuentas reales: contraseña cifrada con scrypt, recuperación por correo, sesiones que caducan, roles.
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

**Un agente de Deska va un paso más allá.** Con el panel `mi-contexto-memoria`, un agente de Deska recorre una carpeta de fotos del equipo de la familia, lee el expediente por MCP, mira cada foto y la propone con lo que se ve; la familia sólo contesta «¿Es Rosa?» o «¿Quién sale aquí?». Probado el 11 de diciembre con un agente real (Deska Harness): leyó el expediente, clasificó cuatro fotos, y en el retrato que no podía identificar no adivinó. Está en el video.

Agentes también para construirlo: el repositorio se escribió con agentes de código siguiendo `AGENTS.md`; el registro está en `docs/bitacora-desarrollo.md`.

## 3. Para el consumidor (20)

Qué pide: que sirva a personas comunes, no a técnicos.

Cómo se cumple:

- **Para quién:** familias de una persona con memoria deteriorada, por demencia, traumatismo u otra causa. No se nombra ningún diagnóstico en la interfaz.
- **La persona no aprende nada:** sin cuenta, sin contraseña, a lo mucho dos botones con icono y texto, sin gestos ni tiempos límite.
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
- **El expediente es de la familia y es abierto:** otras IA lo leen con permiso, en JSON, Markdown o MCP.
- **Armar el expediente platicando y con fotos clasificadas por un agente**, en vez de llenar un formulario.

## 5. Video y descripción (10)

- Video de menos de 2 minutos. Todas las pantallas son grabaciones del producto real: el sitio en línea con la familia de ejemplo y Deska con un agente real. Se arma con `video/grabar.cjs`, `video/armar.py` y `video/render.sh`; los tiempos salen de la narración.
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

En el servidor (`servidor/memoria.py`, `POST /api/mcp`), tres acciones para cualquier cliente MCP: `buscar_hecho`, `que_no_se_menciona` y `contexto_para`. Se entra con una llave de sólo lectura que la familia crea y quita desde el portal; todo lo que sale pasa por `memoria.py`, que quita lo vetado. El mismo expediente se entrega en JSON, en Markdown y en un paquete con un archivo por hecho.

Probado con un agente real de Deska en una tarea: llamó a `leer_expediente` y cuatro veces a `proponer_foto`, y el panel mostró las cuatro fotos para que la familia contestara.
