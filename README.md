# Mi Contexto

Cada mensaje llega con su contexto.

Una persona con memoria deteriorada (por demencia, por un traumatismo o por otra causa) recibe una nota de voz de su hija y no siempre sabe quién le habla. Mi Contexto antepone a cada mensaje lo que necesita para entenderlo: «Este mensaje te lo manda Rosa, tu hija. Rosa vive en Francia.» Luego lo reproduce y le deja responder con su voz.

Proyecto de Frontera42 para Deskathon 2026. Todo el código se escribió durante el evento.

## Partes

| Carpeta | Qué es |
|---|---|
| `web/` | Portal de la familia: mensajes, expediente, bitácora |
| `app/` | Webapp de la persona: una pantalla, a lo mucho dos botones |
| `kit/` | Lenguaje visual y de voz: `mc.css`, guía viva y reglas |
| `comun/` | Datos de ejemplo y almacén de audios que comparten `web/` y `app/` |
| `docs/` | Lo estudiado sobre diseño para memoria deteriorada y su cruce con nuestro diseño |

## Probarlo

No hay compilación ni dependencias.

```bash
python3 -m http.server 4173
```

- Portal de la familia: `http://localhost:4173/web/`
- Pantalla de la persona: `http://localhost:4173/app/`
- Guía viva del kit: `http://localhost:4173/kit/`

Abre el portal y la pantalla de la persona en dos pestañas del mismo navegador. Manda un mensaje desde el portal: aparece en la otra pestaña. Cuando la persona lo escucha o responde, el portal se actualiza.

## Estado

**Funciona hoy**
- Expediente editable: persona, familia, fotos, anécdotas y temas que no se mencionan.
- Contexto armado desde el expediente con reglas fijas; nunca inventa.
- Veto: si un mensaje nombra a alguien que la familia pidió no mencionar, se avisa antes de enviar.
- Pantalla de la persona: oír, oír otra vez y responder con voz.
- Bitácora de 7 días en hechos, con resumen para copiar.

**Aún no conectado**
- Transcripción de la nota de voz (por ahora el mensaje se escribe).
- Voz definitiva del contexto (por ahora, la voz del navegador).
- Servidor: los mensajes viajan sólo dentro de un mismo navegador.
- Panel de Deska y entrevista por voz para crear el expediente.

## Límites que nos pusimos

- No se pregunta «¿te acuerdas?» ni nada que examine la memoria.
- No se inventan recuerdos ni datos.
- No se promete tratamiento, diagnóstico ni mejoría. La bitácora cuenta hechos; no es una evaluación clínica.
- La familia de ejemplo es ficticia.

## Créditos

Fuente Nunito, licencia SIL Open Font 1.1 (`kit/fuentes/OFL.txt`).
