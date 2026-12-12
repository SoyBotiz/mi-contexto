# Entrega al Deskathon

Lo que se escribió en el formulario de entrega, para tenerlo a la mano.

| Campo | Valor |
|---|---|
| Repositorio | `https://github.com/SoyBotiz/mi-contexto` |
| Video | `https://youtu.be/l4KkAaZpzGk` (1:54, no listado) |
| Demo | `https://micontexto.frontera42.com` |

**Qué problema resuelve y para quién.** Ventana de contexto humana: una persona con memoria deteriorada (enfermedad, golpe, edad) recibe la nota de voz de su hija y no siempre sabe quién le habla ni de qué. Mi Contexto es para ella: antes de cada mensaje oye quién lo manda, qué es de ella y el dato que ayuda a entenderlo, tomado de lo que la familia contó. Ella solo toca un botón y puede contestar con su voz. La familia solo habla.

**Cómo se usa.** Abre micontexto.frontera42.com y pulsa «Ver la familia de ejemplo» (sin cuenta) o crea la tuya. En la de ejemplo, la guía propone 3 pasos: mandarle un mensaje a Carmen y ver a los agentes prepararlo, abrir la pantalla de Carmen para oírlo y preguntar algo en Cuidados. El video muestra ese flujo real: entrevista por voz 0:39, cuatro agentes 0:55, mensaje detenido 1:13, su pantalla 1:20, Deska 1:37.

**Cómo usaron agentes de IA.** En el producto, 7 agentes: Entrevistador y Archivista arman el expediente platicando; Escucha transcribe; Contexto elige el dato; Cuidado revisa lo vetado y puede devolver el trabajo o detener el mensaje; Voz lo dice; Memoria contesta a quien cuida. El modelo elige y una plantilla escribe: ninguno inventa. Voz y transcripción son modelos locales en GPU propia. Lo construimos con agentes de código.

**Qué lo hace distinto.** Ya resolvimos la ventana de contexto de la IA. ¿Y la de los humanos? No es un chat: es el dato que falta, dicho antes del mensaje. Lo que la familia marca «no se menciona» detiene mensajes, filtra respuestas y fotos, y avisa a otras IA. La IA elige el dato, no escribe la frase: no puede inventar. Voz y transcripción locales, en GPU propia: los audios no van a terceros. En producción; 72 pruebas.

**Qué falta.** Lo siguiente: desarrollo de módulos para especialistas que permitan llevar un monitoreo médico del estado cognitivo, permitiendo que el sistema pueda distribuirse en clínicas y núcleos médicos. Todo lo que se ve en el video y en el sitio ya funciona hoy.

**¿Lo integraron a Deska como community panel?** Sí, dos paneles (carpeta deska/; instalación en deska/LEEME.md; conexión y seguridad en docs/deska-y-mcp.md), probados en Deska 2.10.0. Uno muestra el día y la semana de la persona y deja escribirle con los cuatro agentes. El otro, sin red, da el expediente a tus agentes con 5 acciones MCP: 3 de lectura y 2 que solo proponen; lo vetado se rechaza con invalid. Un agente real de Deska leyó el expediente y clasificó 4 fotos; la familia solo confirmó quién sale.
