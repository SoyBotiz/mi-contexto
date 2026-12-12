# AGENTS.md

Instrucciones para cualquier agente de código que trabaje en este repositorio.

## Qué es

Mi Contexto: mensajes de la familia para una persona con memoria deteriorada (demencia, traumatismo u otra causa), cada uno precedido de su contexto. No se nombra ningún diagnóstico en la interfaz. Lee `README.md` para el panorama y el estado.

## Mapa

| Carpeta | Contenido | Archivo de entrada |
|---|---|---|
| `web/` | Portal de la familia y su entrada | `index.html`, `portal.js`, `portal.css`; `entrar.html`, `entrar.js`, `entrar.css` |
| `app/` | Webapp de la persona | `index.html`, `persona.js`, `persona.css` |
| `kit/` | Estilos y reglas de lenguaje | `mc.css`, `LENGUAJE.md`, `index.html` (guía viva) |
| `servidor/` | API, llaves por persona y agentes | `app.py`, `agentes.py`, `contexto.py`, `entrevista.py` (alta por preguntas), `memoria.py` (expediente para otras IA y MCP), `semilla.py` (familia de ejemplo) |
| `comun/` | Compartido por `web/` y `app/` | `api.js` (conexión con el servidor) |
| `pruebas/` | Pruebas del servidor | `test_servidor.py` |
| `docs/` | Investigación, decisiones y entrega | `memoria-deteriorada.md`, `cruce-ui-ux.md`, `stack.md`, `criterios-deskathon.md`, `deska-y-mcp.md`, `hardware-y-modelos.md`, `bitacora-desarrollo.md`, `guion-video.md`, `entrega.md`, `pendientes.md` |
| `deska/` | Dos paneles de comunidad para Deska | `LEEME.md`, `mi-contexto/panel.json`, `mi-contexto-memoria/panel.json` |
| `video/` | Con qué se graba y se arma el video | `LEEME.md` |

## Cómo correrlo y revisarlo

```bash
.venv/bin/uvicorn servidor.app:app --port 4173
```

```bash
node --check web/portal.js && node --check web/entrar.js && node --check app/persona.js && node --check comun/api.js && .venv/bin/python -m py_compile servidor/*.py
```

Las pruebas del servidor corren con `.venv/bin/python -m unittest discover -s pruebas -t .` (sin modelo, sin voz). Todo cambio visible se revisa en el navegador: sin errores de consola, sin desborde horizontal a 375 px y a 1280 px.

## Reglas técnicas

- **Frente sin compilación ni dependencias.** HTML, CSS y JavaScript planos. No agregar frameworks, paquetes ni CDN. El servidor es Python con lo que lista `servidor/requirements.txt`; lo pesado (transcripción, voz) es opcional y va en `requirements-voz.txt`.
- **Nada se carga de internet.** Fuentes e iconos viven en el repo. El portal debe poder correr como panel de Deska, que no permite red sin declarar, ni localStorage, cookies, cámara o micrófono.
- **Estilos:** usar clases `mc-` de `kit/mc.css` y sus variables `--mc-*`. No escribir colores sueltos. Un componente nuevo que sirva en más de una pantalla va al kit y a su guía viva.
- **Texto del usuario:** todo lo que se inserta en HTML pasa por `esc()`.
- **Estado:** vive en el servidor, un documento por familia, sellado con `cifrado.py`. Todo lo que llega pasa por `saneo.py`; las consultas a la base llevan parámetros. Todo cambio pasa por `Almacen.cambiar`, que lee y escribe bajo un candado. El frente no guarda nada más que su llave.
- **Otras IA:** leen el expediente con la llave `lector` (sólo lectura) por `/api/memoria` y `/api/mcp`. Todo lo que sale pasa por `memoria.py`, que quita lo vetado.
- **Acceso:** la familia entra con cuenta (correo y contraseña cifrada con scrypt) y recibe una llave de sesión con rol `admin` o `familiar`; se registra con el código de la familia. La persona no tiene cuenta: su llave (`persona`) viaja en su enlace o QR. Un mensaje siempre es de quien entró. Cada ruta nueva declara quién puede usarla con `solo(...)`, y `vista()` decide qué ve cada rol. La persona nunca recibe el expediente.
- **Agentes:** el modelo elige por id y la plantilla escribe la frase; nunca dejar que el modelo redacte lo que la persona oye. Lo vetado se revisa además con regla fija. Todo agente tiene salida sin modelo y la dice en su paso.
- **Si cambia la forma del estado**, actualizar `servidor/semilla.py` y dar valor por omisión al leer.
- **Nombres en español**, sin acentos en identificadores. Comentarios que expliquen el porqué.
- **Honestidad en pantalla:** lo que no está conectado (transcripción, voz, servidor) se dice en la interfaz. No simular resultados de IA como si fueran reales.

## Reglas de producto (no negociables)

Vienen de `docs/memoria-deteriorada.md`. Aplican a `app/` y a todo texto que la persona vea u oiga.

1. Nunca preguntar por la memoria: nada de «¿te acuerdas?» ni «¿sabes quién es?».
2. A lo mucho dos botones por pantalla, cada uno con icono y texto. Única excepción: la cuadrícula de retratos de «Mensajes guardados» (ver `docs/cruce-ui-ux.md`).
3. El contexto: primero quién y su lazo, a lo mucho dos datos, sólo del expediente. Nunca inventar.
4. Nunca dar contexto sobre una persona o tema marcado «no se menciona».
5. Lo que se dice en voz también va escrito.
6. Sin límites de tiempo, sin gestos (sólo toque), sin cosas que se muevan solas.
7. Sin culpa en los errores. «Oír otra vez» no tiene límite.
8. Reproducción automática apagada por omisión.
9. Azul no se usa en controles importantes.
10. No prometer tratamiento, diagnóstico ni mejoría. La bitácora sólo cuenta hechos.

Si un cambio toca `app/`, actualizar `docs/cruce-ui-ux.md`. Todo paso terminado se anota en `docs/bitacora-desarrollo.md`; si cambia una pieza del stack, en `docs/stack.md`; si cambia cómo se cumple un criterio, en `docs/criterios-deskathon.md`.

## Voz y palabras

Ver `kit/LENGUAJE.md`. En corto: decimos «Carmen», «tu mamá», «la persona», «familia», «expediente», «bitácora». No decimos «paciente», «usuario», «enfermo», «reporte clínico».

## Datos

- La familia de ejemplo es ficticia. No subir fotos, voces ni datos de personas reales sin su permiso.
- No subir llaves ni credenciales. La configuración de servicios irá en variables de entorno.

## Commits

- En español, en imperativo, una parte por commit (`web:`, `app:`, `servidor:`, `kit:`, `docs:`, `comun:`).
- Sin líneas de atribución a herramientas.
- No hacer push ni publicar sin que lo pida el dueño del repo.
