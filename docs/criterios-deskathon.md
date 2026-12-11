# Criterios del Deskathon y cómo se cumplen

Deskathon 2026. Entrega: sábado 12 de diciembre, 12:00 (UTC−6). Se entrega repositorio público, video de 2 minutos y descripción. La consigna: «No queremos otro chat».

Estado al 10 de diciembre. Lo que aún no existe se dice tal cual.

| Criterio | Puntos | Estado |
|---|---|---|
| Funciona de punta a punta | 30 | Cumplido y desplegado |
| Los agentes hacen el trabajo | 25 | Cumplido: 7 agentes |
| Para el consumidor | 20 | Cumplido; falta prueba con una familia real |
| Originalidad | 15 | Cumplido |
| Video y descripción | 10 | Pendiente |
| Extra: panel de comunidad en Deska | +7 | Hecho y probado en Deska 2.10.0; falta enviarlo a revisión |
| Extra: acciones para otros agentes | +3 | Cumplido: servidor MCP |

## 1. Funciona de punta a punta (30)

Qué pide: que el producto se pueda usar completo, no una maqueta.

Cómo se cumple:

- Está en línea en `https://micontexto.frontera42.com`, con una familia de ejemplo que se abre sin cuenta.
- El recorrido completo corre en aparatos distintos:
  1. Alguien crea la familia y platica con el Entrevistador: oye la pregunta, contesta y sigue, sin tocar nada.
  2. Comparte el código; cada familiar crea su cuenta.
  3. Un familiar graba una nota de voz.
  4. Los agentes la transcriben, eligen el contexto, revisan lo vetado y graban la voz.
  5. El familiar oye cómo quedó y envía.
  6. La persona abre su pantalla con un QR, oye el contexto y el mensaje, ve la foto del recuerdo y responde con su voz.
  7. La familia oye la respuesta y ve los hechos en la bitácora.
- Cuentas reales: contraseña cifrada, recuperación por correo, sesiones que caducan.
- 60 pruebas automáticas del servidor (`pruebas/test_servidor.py`).
- Cada pieza tiene respaldo: si falta el modelo, la tarjeta gráfica o la voz, el mensaje sale igual y la pantalla lo dice.

Dónde verlo: `servidor/app.py`, `pruebas/`, y el sitio.

Lo que falta: probar el micrófono y los tamaños en un teléfono y una tableta reales.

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

Dónde verlo: `servidor/agentes.py`, `servidor/entrevista.py`.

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

Lo que falta: probarlo con una persona con memoria deteriorada y su familia.

## 4. Originalidad (15)

Qué pide: una idea propia.

Cómo se cumple:

- No es un chat ni un recordatorio. Es **el dato que hace falta, dicho antes del mensaje**: «Este mensaje te lo manda Rosa, tu hija. Rosa vive en Francia.»
- **La lista de lo que no se menciona** como pieza central: detiene mensajes, filtra respuestas y viaja como aviso a otras IA.
- **La foto del recuerdo** llega con el mensaje que lo nombra, y se sube desde el teléfono con un QR.
- **Quien cuida pregunta en voz alta** lo que la persona le pregunta, y recibe sólo lo que consta.
- **El expediente es memoria abierta**: cualquier IA puede leerlo con permiso de la familia.
- **La voz del contexto es una voz elegida**, clonada con permiso de su dueño.

## 5. Video y descripción (10)

Pendiente.

- Video de 2 minutos: falta grabarlo. Guion propuesto: una nota de voz de punta a punta, un mensaje detenido, la foto del recuerdo y la pregunta de quien cuida.
- Descripción: sale de este documento y del `README.md`.

## Extra: panel de comunidad en Deska (+7)

Hecho y probado dentro de Deska 2.10.0 (Linux); aún no se envía a revisión. Ver `deska/LEEME.md`.

- `deska/mi-contexto`: escribir un mensaje, ver a los cuatro agentes prepararlo, oír la voz, enviarlo; ver qué escuchó la persona; preguntar al expediente. Entra con la familia de ejemplo o con un código de un solo uso; nunca pide contraseña.
- `deska/mi-contexto-memoria`: el expediente como MCP del panel (`leer_expediente`, `buscar_hecho`, `proponer_mensaje`), sin red.
- Probado con las herramientas de `deska-panel-examples` y, cargando las carpetas, dentro de Deska: flujo completo de mensajes y las tres acciones MCP desde «Probar una acción».

## Extra: acciones para otros agentes (+3)

Cumplido.

- Servidor MCP en `POST /api/mcp` con tres acciones: `buscar_hecho`, `que_no_se_menciona` y `contexto_para`.
- El mismo expediente en JSON, en Markdown y en un paquete con un archivo por hecho.
- Llave de sólo lectura que la familia crea y quita desde el portal.

Dónde verlo: `servidor/memoria.py`. Falta probarlo con un cliente MCP real; hoy está medido con llamadas directas.
