# Video de la entrega

El video final está en <https://youtu.be/l4KkAaZpzGk> (1:54). Todas las pantallas son grabaciones del producto real; nada se dibujó aparte.

| Archivo | Qué hace |
|---|---|
| `grabar.cjs` | Graba cada flujo sobre el sitio en línea con la familia de ejemplo: abre el navegador, usa un micrófono con voz grabada y guarda el flujo como clip. Necesita `playwright-core` y `CHROMIUM` con la ruta del navegador |
| `armar.py` | Calcula los tiempos de cada toma a partir de la duración de la narración y escribe `remotion/mcTiempos.ts` y la lista de audios |
| `remotion/MiContexto.tsx` | La composición: clips, rótulos y acercamientos |
| `render.sh` | Renderiza la imagen y mezcla narración, voces de la app y música |
| `nivel.py` | Iguala el volumen de una voz antes de mezclarla |
| `calificar.py` | Mide tono, cierre, ritmo y pausas de cada voz generada, para regrabar las que suenan planas |

El guion, con los tiempos del video final, está en `docs/guion-video.md`. La toma de Deska se grabó de una tarea real con un agente (ver `docs/deska-y-mcp.md`).

Los clips, las voces y el video no se suben al repositorio: las voces son de personas que dieron permiso para usarlas, no para publicarlas.
