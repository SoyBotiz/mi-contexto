# Bitácora de desarrollo

Qué se hizo, en orden, y qué se midió en cada paso. Una parte por commit; el detalle está en `git log`.

## Jueves 10 de diciembre de 2026

| # | Paso | Qué quedó | Medido |
|---|---|---|---|
| 1 | Base y lenguaje visual | `kit/` con estilos, reglas de lenguaje y guía viva | Sin desborde a 375 y 1280 px |
| 2 | Investigación | `docs/memoria-deteriorada.md` y su cruce con cada pantalla | — |
| 3 | Portal y pantalla de la persona | `web/` y `app/` sin compilación | Revisado en navegador |
| 4 | Alcance | De un diagnóstico a «memoria deteriorada» en todo el texto | — |
| 5 | Servidor | FastAPI y SQLite; un documento por familia; enlaces con QR | Mensaje entre dos aparatos |
| 6 | Agentes reales | Escucha, Contexto, Cuidado y Voz con modelo y con respaldo | Nota de 6 s lista en 9.5 s |
| 7 | Transcripción en tarjeta gráfica | Servicio aparte con túnel al servidor | 2 s por nota |
| 8 | Portal más simple | Una cosa que ver y una que hacer por pantalla | Sin desborde |
| 9 | Cuentas | Quien crea la familia ve todo; los demás, lo suyo; registro con código | Roles probados |
| 10 | Varias voces en un audio | «También te habla Leo, tu nieto.» | Con el modelo real |
| 11 | Cifrado y saneo | AES-256-GCM, huellas, consultas con parámetros | La base no contiene texto legible |
| 12 | Contraseña olvidada | Enlace de un solo uso, por correo o por quien creó la familia | Prueba automática |
| 13 | Temas sensibles | El mensaje se detiene y dice por qué | «ya vendimos la casa» → detenido |
| 14 | Cuidados | Medicamentos y preguntas por voz al agente Memoria | «su gato» → Clementino |
| 15 | Pruebas | `pruebas/test_servidor.py` | 35 pruebas |
| 16 | Grabar ahí mismo | La nota de voz ya no se sube como archivo | Revisado en navegador |
| 17 | Preguntas frecuentes | `web/ayuda.html` | Sin desborde |
| 18 | Memoria abierta | JSON, Markdown, paquete y servidor MCP con llave de lectura | 41 pruebas |
| 19 | Foto del recuerdo | La pantalla de la persona muestra la foto del recuerdo nombrado | «tu carro» → El Datsun rojo |
| 20 | Foto por QR | Sugerencia «mencionaste…» y página del teléfono para tomarla | 47 pruebas |
| 21 | Familia de ejemplo | Retratos y recuerdos ilustrados | — |
| 22 | Alta por entrevista | Entrevistador y Archivista | 2.1 s por respuesta; 52 pruebas |
| 23 | Ajustes de su pantalla | Letra, voz lenta, fotos y silencio de noche | 54 pruebas |
| 24 | Voz elegida | Voz clonada de una muestra autorizada, en la tarjeta gráfica | 7 a 8 s por frase; mensaje en 11 s |
| 25 | Oír antes de enviar | «Oír cómo suena» en la revisión | Reproduce en el sitio |
| 26 | Documentación | Stack, criterios y esta bitácora; «Olvidé mi contraseña» junto al campo | — |
| 27 | Entrevista como conversación | Pregunta en voz ya grabada, detecta el silencio, anota y sigue; historial y «Corregir» | Con micrófono simulado: pregunta 5.7 s, anota en 3 s, sigue sola; 57 pruebas |
| 28 | Corrector de nombres | La transcripción se corrige sólo en ortografía | «cuernabaca» → «Cuernavaca» en 2.2 s |
| 29 | Alta y correo | «Repite la contraseña» al crearla; correo con formato y texto plano | Aviso en el campo sin borrar lo escrito |
| 30 | Contraste | El botón del menú ya no se pone gris al pasar el cursor | — |
| 31 | Entrevista retomable | Se retoma cuando sea; las preguntas parten de lo que ya hay («Ya tengo a Rosa y Leo. ¿Alguien más…?») | 58 pruebas |
| 33 | Una sola voz en la entrevista | Se espera la pregunta grabada; ya no se mezcla con la voz del aparato ni con la de respaldo | — |
| 34 | Banco de preguntas | 24 preguntas que sirven para casi cualquier persona, de cinco en cinco; con familia y sin recuerdos se empieza por los recuerdos | 59 pruebas |
| 35 | Entrevista con círculo vivo | Círculo central con el espectro de la voz que suena, subtítulo de lo que se dice, botón de historial y despedida con voz grabada una sola vez | — |
| 36 | Memoria no redacta | Contesta con los hechos tal cual los escribió la familia; el modelo sólo elige cuáles | «tenía un conejo» ya no se vuelve «tiene» |
| 37 | Seguimiento en la entrevista | Si la respuesta habla en pasado de algo querido, se pregunta qué pasó y si conviene mencionarlo | 60 pruebas |
| 38 | Cuidados | Círculo con espectro, busca sola al callar, respuesta grande con sello y fuente | Sin desborde |
| 39 | Voz por frases | El contexto se graba por frases que se guardan y se reutilizan; lo que no tenía voz se graba al pedirlo | — |
| 40 | Fotos de ejemplo | La familia de ejemplo deja las ilustraciones y usa fotos de banco libre, con su origen anotado | — |
| 41 | Timbres de escucha | La entrevista y Cuidados suenan al empezar a escuchar y al terminar | — |
| 42 | Entrevista a pantalla completa | Anillo de voz que ondula con lo que se oye, la pregunta al centro, corregir ahí mismo lo recién anotado y hoja de respuestas anteriores | — |
| 32 | Guion del video | `docs/guion-video.md`, con el formato del video de referencia | — |
| 43 | Video en Remotion | Rehecho en la fábrica de videos: teléfono en 3D con los clips reales, tiempos sacados de la narración, intro y outro de Frontera42; 1:36 | — |
| 44 | Voz más viva y más limpia | Narración del video con entonación 1.05; la voz de la app usa otro extracto de la misma grabación y entonación 0.9 (`MC_VOZ_TEMPERATURA`) | — |
| 45 | Paneles de Deska | `deska/mi-contexto` (mensajes, agentes, Cuidados) y `deska/mi-contexto-memoria` (MCP con tres acciones; hoy son cinco). El servidor acepta origen opaco y vincula el panel con un código de un solo uso | 64 pruebas |
| 46 | Ajustes, logo e instalación | Pantalla de Ajustes (instalar, avisos en el aparato, pantalla de la persona, acerca de), logo propio, manifiesto para instalar; Cuidados y el inicio sin mensajes pulidos | 65 pruebas |
| 47 | Paneles de Deska con propósito | El panel de mensajes pasa a ser tablero del día y la semana en hechos contados, con un recuerdo del expediente para escribirle hoy; el MCP suma `resumen_de_la_semana`. Probados dentro de Deska 2.10.0 | 67 pruebas |
| 48 | Revisión de interfaz con ojos de memoria y funciones ejecutivas | Medidas todas las pantallas a 375 y 1280 px (toques menores a 44 px, letra menor a 14 px). La persona ve qué día es y qué parte del día, cuándo llegó el mensaje, lo dicho se queda escrito al responder y la pantalla dice cuando la respuesta va subiendo. El portal lleva palabra bajo cada icono, toques de 44 px y «Sin escuchar» deja de verse como error | 67 pruebas |
| 49 | Voces nuevas, con permiso de sus dueñas | El contexto de la app lo dice una voz nueva, 8 % más pausada; el video lleva voz de familia aparte y una intro con el problema, para quién es y que ya funciona (111 s). Se aprendió que el clon copia la entonación del extracto: tiene que ser de frases completas que cierren bajando | 67 pruebas |
| 50 | Pulido con lo que dijeron quienes lo probaron | Entrevista a pantalla completa (la pregunta y un botón, flecha a la anterior, 4 s de silencio); transcripción con modelo grande y los nombres del expediente como pista; la persona recibe la pregunta «¿Quieres decirle algo a Rosa?» en voz y por escrito; Cuidados rehecha como «Hoy con Carmen» con nombres a un toque; copy sin frases duras | 68 pruebas |

## Tropiezos y cómo se resolvieron

| Qué pasó | Causa | Arreglo |
|---|---|---|
| La primera nota tardó 39 s | Los modelos cargaban al primer uso | Se cargan al arrancar |
| El servidor no veía a la tarjeta gráfica | Cortafuegos del nodo | Túnel de SSH desde el nodo; no se abrió ningún puerto |
| Los retratos con color recortaban la foto | El color de fondo borraba el ajuste de la imagen | `background-color` en el kit |
| El Archivista proponía dos veces a una persona vetada | Salía como familiar y como veto | De quien no se menciona sólo se guarda nombre y lazo |
| El túnel de voz no levantaba | El puerto ya estaba ocupado en el servidor | Otro puerto |
| El servicio de voz quería salir a internet | Buscaba el modelo por nombre | Usa la carpeta ya descargada |

## Sin probar

- Micrófono, cámara y tamaños en un teléfono y una tableta reales.
- La entrevista en un cuarto con ruido; el silencio se midió con un micrófono simulado.
- Con una persona con memoria deteriorada y su familia.

## Viernes 11 de diciembre de 2026

## Paso 51 — Foto en la entrevista, copy de los paneles y README (11 de diciembre)

- **Foto en la entrevista.** Cuando una respuesta deja a una persona o un recuerdo nuevo, la entrevista pregunta por su foto antes de seguir: «Tomar foto» abre la cámara del teléfono (la de enfrente si es de quien contesta), «Elegir una» abre las fotos guardadas y «Ahora no» sigue sin volver a pedirla. A quien no se menciona no se le pide foto. Ruta `POST /api/entrevista/foto` (sólo quien creó la familia; sólo vale para lo que anotó la última respuesta). Medido en 375 y 1280 px con un recuerdo: sin desborde, la foto quedó guardada y la plática siguió. Sin probar en un teléfono real: ahí se sabrá si la cámara abre directo.
- **Paneles de Deska (0.2.1).** Pasada de copy: la entrada dice «No es un chat», «escuchados / respondidos» en vez de «escuchó / respondió», «hace 1 día» en singular, «← Inicio», y el paso de agentes explica que leen el mensaje para armar su contexto. Se volvieron a probar dentro de Deska en los pasos 55 y 56.
- **README.** Abre con «No es un chat. Es un generador de contexto humano» y una tabla que lo compara con una mensajería. Dice también lo que aún no hace: entender qué hay en una foto.
- 70 pruebas.

## Paso 52 — Medidor de voces y video con más zoom (11 de diciembre)

- **Medidor.** `video/calificar.py` mide tono, cierre, ritmo, pausas y cortes de cada audio y dice cuáles regrabar. No detecta IA: mide lo que hace que una voz suene a máquina. Umbrales calibrados con demos calificados de oído.
- **Voces.** Ocho regrabadas (cinco tomas de cada una, se queda la que pasa el medidor y dice el texto completo). De la frase nueva hicieron falta diez tomas.
- **Video.** La cámara se acerca 1.8 veces más a cada pantalla, una frase nueva explica de dónde sale el contexto y la parte de otras IA nombra el conector MCP. Dura 116.7 s. Las tomas de pantalla se volvieron a grabar para el video final (pasos 56 y 60).

## Paso 53 — Editar recuerdos y temas que no se mencionan (11 de diciembre)

- **Recuerdos.** Cada recuerdo del expediente tiene su lápiz: se cambia título, época y texto, se le quita la foto o se quita el recuerdo entero. Antes sólo se podían agregar.
- **No se menciona.** Cada tema tiene lápiz además de quitar.
- Probado en navegador a 1280 y 375 px con la familia de ejemplo: editar, recargar y quitar; sin errores de consola ni desborde.
- **Video.** Regrabadas las voces con palabras cortadas; el medidor ahora marca audios que empiezan o terminan cortados. En la parte de quien cuida sólo habla el narrador.

## Paso 54 — El retrato de quien se menciona (11 de diciembre)

- **Pantalla de la persona.** Si el contexto presenta a alguien («Leo es tu nieto»), se ve su retrato con «Leo, tu nieto» debajo de quien manda el mensaje. El mensaje guarda a quién presentó el agente Contexto (`mencion`) y la pantalla recibe sólo nombre, lazo y retrato.
- Nunca sale alguien marcado «no se menciona», ni cuando la familia corrige el contexto y deja de nombrarlo.
- 72 pruebas. Probado en navegador a 375, 600 y 1280 px, sin desborde.

## Paso 55 · Deska ordena una carpeta de fotos (11 de diciembre)

- **Para qué.** Armar el expediente es lo más pesado para la familia. Ahora un agente de Deska recorre una carpeta de fotos y la familia sólo contesta quién o qué sale.
- **Panel `mi-contexto-memoria` 0.3.0.** Acción nueva `proponer_foto`: el agente pasa la foto, dice qué se ve (sin nombres) y a qué hecho del expediente se parece. El panel pregunta a la familia «¿Es Rosa?», «¿Es del recuerdo "El gato Clementino"?» o «¿Quién o qué sale aquí?». El agente nunca pone nombres.
- **Lo que no se menciona.** Una foto descrita con algo vetado se rechaza con regla fija; un recuerdo nuevo que toca algo vetado no pasa.
- **Portal.** Expediente → Recuerdos → «Traer fotos» recibe el archivo que guarda el panel y pone cada foto en su persona o su recuerdo; lo que no coincide se queda fuera y se dice. Nada entra solo: un panel con MCP no tiene red.
- **Probado.** Deska 2.10.0 acepta el panel 0.3.0. El recorrido completo (cuatro fotos, respuestas, archivo, portal a 375 y 1280 px) se probó con un doble del SDK de Deska, no con un agente real. Con agente real se probó en el paso 56.


## Paso 56 · Un agente real ordena las fotos en Deska (11 de diciembre)

- **Probado con agente real.** Deska Harness, con un modelo que ve imágenes conectado por llave propia, leyó el expediente por `leer_expediente`, abrió las cuatro fotos de ejemplo y llamó cuatro veces a `proponer_foto`. Describió sin nombres, propuso «El Datsun rojo», «El gato Clementino» y «Leo», y en el retrato de la mujer no propuso nada para no adivinar. La familia contestó en el panel y quedó «Guardar para el portal (4)».
- **Dos ajustes en la computadora, fuera del repo.** Deska registra todo servicio propio como sólo texto: hubo que declarar en la configuración del agente que el modelo acepta imágenes, y apagar su reducción automática, que fallaba con fotos de menos de 120 KB. Sin eso el agente dice que no ve las fotos y no llama nada, que es lo correcto.
- **Video.** La toma «Otras IA» sale y entra «Dentro de Deska» (9 s), grabada en Deska: la respuesta del agente y el panel con las preguntas. La toma de quien la cuida baja de 9.3 a 6.8 s. Total 1:56.9.
- **Voces regrabadas.** La pregunta de la entrevista, en tono más calmado con la misma voz; «Tu nota la grabas como siempre», que ya no arranca fuerte; «Los agentes lo toman de lo que la familia ya contó»; y Deska: «va un paso más allá: un agente clasifica las fotos». Total 1:54.5. El guion de render contaba un cuadro de más cuando el total caía en medio cuadro.
- **Entrevista regrabada.** El video decía la pregunta vieja. La toma se grabó otra vez del sitio en línea con la vigente («Cuéntame quiénes le van a escribir a Carmen…») y el flujo actual, que tras la respuesta pide la foto de quien se nombró; `grabar.cjs` espera ahora esa pantalla. «Cuatro agentes» arrancaba 3 veces más fuerte que el resto de la frase y chocaba con el limitador: se comprimió esa toma y en la mezcla mide 1.8. Total 1:55.6.

## Paso 57 · La familia de ejemplo, lista para quien llega a probar (11 de diciembre)

- **Entrada.** «Ver la familia de ejemplo» pasa de enlace entre otros a botón propio bajo «Entrar», con su aviso: sin cuenta y ficticia.
- **Inicio de la familia de ejemplo.** Una guía dice dónde se está y propone tres cosas, en orden: enviarle un mensaje, abrir la pantalla de la persona y preguntar algo en Cuidados. «Empezar de nuevo» restaura los datos; «Ocultar» la quita sólo en esa visita, porque el frente no guarda nada.
- **Probado** a 375 y 1280 px: sin desborde ni errores de consola; los tres enlaces llevan a donde dicen.
- **Servicios.** Transcripción y voz en el nodo con tarjeta gráfica, y sus dos túneles, activos; un mensaje de voz de la familia de ejemplo quedó listo en 15.8 s por el sitio en línea.

## Paso 58 · Mensajes guardados en la pantalla de la persona (11 de diciembre)

- **Mensajes guardados.** Desde el inicio, la persona ve los mensajes que ya oyó, ordenados por quien los mandó, con su foto. Una persona a la vez y un mensaje a la vez; nunca más de dos botones.
- **«Oír otra vez» dice de quién.** Sin mensajes nuevos, el inicio muestra el retrato de quien mandó el último que oyó y el botón lo nombra. El servidor anota cuándo se oyó cada mensaje (`oido`), y ése es el que se repite.
- **Probado** a 375×667, 375×812 y 1280×800: sin desborde, sin errores, botones dentro de la pantalla. 72 pruebas pasan.

## Paso 59 · «Mensajes guardados» en cuadrícula de retratos (11 de diciembre)

- **Cuadrícula.** En vez de pasar una persona a la vez, se ven los retratos juntos, con nombre, lazo y número de mensajes. Orden fijo; a lo mucho seis por hoja; marca «Nuevo» sobre el retrato de quien tiene mensaje sin oír.
- **Excepción documentada** a la regla de dos botones, sólo en esa pantalla: `docs/cruce-ui-ux.md`.
- **Probado** a 375×667, 375×812 y 1280×800 con las cuatro personas de la familia de ejemplo: sin desborde ni errores.

## Paso 60 · Evidencia para quien evalúa, hardware y entrega (11 de diciembre)

- **Criterios con evidencia.** `docs/criterios-deskathon.md` dice cómo comprobar desde fuera que el producto corre, qué prueba respalda cada afirmación y por qué cabe en dos días.
- **Hardware y modelos.** `docs/hardware-y-modelos.md`: RTX 2060 de 12 GB, Whisper `large-v3-turbo` (2.2 GB) y Qwen3-TTS 1.7B (5.2 GB); 1.4 s por transcripción, 4.7 s por frase de voz, 15.8 s una nota de voz de punta a punta.
- **Video final** de 1:54 en <https://youtu.be/l4KkAaZpzGk>: la toma de la foto dura más y el cierre va directo al de Frontera42. **Entrega:** textos del formulario en `docs/entrega.md`.

## Paso 61 · Deska y MCP, documentados y con una regla más estricta (11 de diciembre)

- **`docs/deska-y-mcp.md`:** qué hace cada panel, las dos conexiones MCP (transporte, autenticación, acciones y datos), los criterios de seguridad con su prueba, y la tabla de lo probado en Deska 2.10.0 con fecha.
- **Hallazgo al probar en producción:** el MCP del servidor contestaba hechos a «la venta de la casa», porque la regla fija exige todas las palabras del tema. Ahora, para otras IA, un tema se da por tocado con dos tercios de sus palabras de peso, igual que en el panel. Con prueba.
- **Corregido en los documentos:** el servidor expone cuatro acciones MCP, no tres.

## Paso 62 · Documentos al día, pruebas desde cero y licencia (11 de diciembre)

- **Documentos revisados contra lo que corre.** Guion con los minutos del video final, `docs/pendientes.md` sólo con lo que sigue, stack y cruce de diseño con los modelos, tiempos y pantallas de hoy.
- **Instalación desde cero.** Una copia limpia del repositorio instala con los comandos del README, arranca y pasa las 72 pruebas.
- **Licencia MIT** para el código; las fotos de ejemplo y la fuente conservan la suya.
- **Frase de apertura:** «Ya resolvimos la ventana de contexto de la IA. ¿Y la de los humanos?»

## Paso 63 · Paneles enviados a la revisión de Deska (11 de diciembre)

- `mi-contexto` 0.2.1 y `mi-contexto-memoria` 0.3.0 se enviaron desde Deska 2.10.0, en «Crear un panel → Enviar…», cada uno con su nota de versión. Deska comprobó capturas y paquete y los dejó «esperando revisión».
- El repositorio es público y tiene licencia MIT.
