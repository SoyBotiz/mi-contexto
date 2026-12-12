# Entrega al Deskathon

Lo que se escribió en el formulario de entrega, para tenerlo a la mano.

| Campo | Valor |
|---|---|
| Repositorio | `https://github.com/SoyBotiz/mi-contexto` |
| Video | `https://youtu.be/l4KkAaZpzGk` (1:54, no listado) |
| Demo | `https://micontexto.frontera42.com` |

**Qué problema resuelve y para quién.** Una persona con memoria deteriorada (demencia, un golpe, la edad) recibe la nota de voz de su hija y no siempre sabe quién le habla ni de qué. Mi Contexto es para ella y su familia: antes de cada mensaje oye quién lo manda, qué es de ella y el dato que ayuda a entenderlo, tomado de lo que la familia contó. Ella solo toca un botón y puede contestar con su voz. La familia solo habla.

**Cómo se usa.** Abre micontexto.frontera42.com y pulsa «Ver la familia de ejemplo» (sin cuenta). La guía propone 3 pasos: mandarle un mensaje a Carmen y ver a los agentes prepararlo, abrir la pantalla de Carmen para oírlo, y preguntar algo en Cuidados. El video muestra ese flujo real: entrevista por voz 0:39, cuatro agentes 0:55, mensaje detenido 1:13, su pantalla 1:20, Deska 1:37.

**Cómo usaron agentes de IA.** En el producto, 7 agentes: Entrevistador y Archivista arman el expediente platicando; Escucha transcribe; Contexto elige el dato; Cuidado revisa lo vetado y puede devolver el trabajo o detener el mensaje; Voz lo dice; Memoria contesta a quien cuida. El modelo elige y una plantilla escribe: ninguno inventa. Voz y transcripción son modelos locales en GPU propia. Lo construimos con agentes de código.

**Qué lo hace distinto.** No es un chat: es el dato que hace falta, dicho antes del mensaje. La familia marca lo que «no se menciona» y eso detiene mensajes, filtra respuestas y fotos, y viaja como aviso a otras IA. Ningún modelo redacta lo que la persona oye. Voz y transcripción corren en modelos locales con GPU propia: los audios de la familia no van a servicios de terceros. En producción, con 72 pruebas.

**Qué falta.** Lo siguiente: probarlo con familias reales acompañadas de especialistas, avisos con la aplicación cerrada y transcribir también la respuesta de la persona. Todo lo que se ve en el video y en el sitio ya funciona hoy.

**¿Lo integraron a Deska como community panel?** Sí, dos paneles (carpeta deska/ del repo; cómo instalarlos en deska/LEEME.md), probados en Deska 2.10.0. Uno muestra el día y la semana de la persona y deja escribirle con los cuatro agentes sin salir de Deska. El otro da el expediente a tus agentes con 5 acciones MCP: leer_expediente, buscar_hecho, resumen_de_la_semana, proponer_mensaje y proponer_foto. Un agente real de Deska leyó el expediente y clasificó una carpeta de fotos; la familia solo confirmó quién sale.
