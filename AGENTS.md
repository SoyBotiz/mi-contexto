# AGENTS.md

Instrucciones para cualquier agente de código que trabaje en este repositorio.

## Qué es

Mi Contexto: mensajes de la familia para una persona con memoria deteriorada (demencia, traumatismo u otra causa), cada uno precedido de su contexto. No se nombra ningún diagnóstico en la interfaz. Lee `README.md` para el panorama y el estado.

## Mapa

| Carpeta | Contenido | Archivo de entrada |
|---|---|---|
| `web/` | Portal de la familia | `index.html`, `portal.js`, `portal.css` |
| `app/` | Webapp de la persona | `index.html`, `persona.js`, `persona.css` |
| `kit/` | Estilos y reglas de lenguaje | `mc.css`, `LENGUAJE.md`, `index.html` (guía viva) |
| `comun/` | Compartido por `web/` y `app/` | `datos.js` (familia de ejemplo), `audios.js` (IndexedDB) |
| `docs/` | Investigación y decisiones | `memoria-deteriorada.md`, `cruce-ui-ux.md` |

## Cómo correrlo y revisarlo

```bash
python3 -m http.server 4173
```

```bash
node --check web/portal.js && node --check app/persona.js && node --check comun/datos.js && node --check comun/audios.js
```

No hay pruebas automáticas todavía. Todo cambio visible se revisa en el navegador: sin errores de consola, sin desborde horizontal a 375 px y a 1280 px.

## Reglas técnicas

- **Sin compilación ni dependencias.** HTML, CSS y JavaScript planos. No agregar frameworks, paquetes ni CDN.
- **Nada se carga de internet.** Fuentes e iconos viven en el repo. El portal debe poder correr como panel de Deska, que no permite red sin declarar, ni localStorage, cookies, cámara o micrófono.
- **Estilos:** usar clases `mc-` de `kit/mc.css` y sus variables `--mc-*`. No escribir colores sueltos. Un componente nuevo que sirva en más de una pantalla va al kit y a su guía viva.
- **Texto del usuario:** todo lo que se inserta en HTML pasa por `esc()`.
- **Estado:** un solo objeto guardado bajo la clave `mi-contexto-v1`. `web/` lo guarda con `almacen` (Deska si existe, si no localStorage). `app/` siempre relee antes de escribir (`cambiar`) para no pisar al portal.
- **Si cambia la forma del estado**, actualizar `comun/datos.js` y dar valor por omisión al cargar (ver `E.ajustes ??=`).
- **Nombres en español**, sin acentos en identificadores. Comentarios que expliquen el porqué.
- **Honestidad en pantalla:** lo que no está conectado (transcripción, voz, servidor) se dice en la interfaz. No simular resultados de IA como si fueran reales.

## Reglas de producto (no negociables)

Vienen de `docs/memoria-deteriorada.md`. Aplican a `app/` y a todo texto que la persona vea u oiga.

1. Nunca preguntar por la memoria: nada de «¿te acuerdas?» ni «¿sabes quién es?».
2. A lo mucho dos botones por pantalla, cada uno con icono y texto.
3. El contexto: primero quién y su lazo, a lo mucho dos datos, sólo del expediente. Nunca inventar.
4. Nunca dar contexto sobre una persona o tema marcado «no se menciona».
5. Lo que se dice en voz también va escrito.
6. Sin límites de tiempo, sin gestos (sólo toque), sin cosas que se muevan solas.
7. Sin culpa en los errores. «Oír otra vez» no tiene límite.
8. Reproducción automática apagada por omisión.
9. Azul no se usa en controles importantes.
10. No prometer tratamiento, diagnóstico ni mejoría. La bitácora sólo cuenta hechos.

Si un cambio toca `app/`, actualizar `docs/cruce-ui-ux.md`.

## Voz y palabras

Ver `kit/LENGUAJE.md`. En corto: decimos «Carmen», «tu mamá», «la persona», «familia», «expediente», «bitácora». No decimos «paciente», «usuario», «enfermo», «reporte clínico».

## Datos

- La familia de ejemplo es ficticia. No subir fotos, voces ni datos de personas reales sin su permiso.
- No subir llaves ni credenciales. La configuración de servicios irá en variables de entorno.

## Commits

- En español, en imperativo, una parte por commit (`web:`, `app:`, `kit:`, `docs:`, `comun:`).
- Sin líneas de atribución a herramientas.
- No hacer push ni publicar sin que lo pida el dueño del repo.
