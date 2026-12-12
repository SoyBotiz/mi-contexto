# El stack de Mi Contexto

Qué se usa, dónde corre y por qué se eligió. Las versiones son las que están corriendo el 11 de diciembre de 2026 en `micontexto.frontera42.com`.

## De un vistazo

```
 Teléfono de la familia            Tableta de la persona         Otra IA
 web/ (portal)                     app/ (su pantalla)            MCP / JSON / Markdown
        │  X-Llave                        │  enlace o QR               │  llave de lectura
        └───────────────┬─────────────────┴────────────────────────────┘
                        ▼
              Caddy (HTTPS, archivos, tope de tamaño)
                        ▼
              FastAPI + uvicorn  ──────  SQLite cifrada (un documento por familia)
                        │
        ┌───────────────┼──────────────────────────────┐
        ▼               ▼                              ▼
   Modelo de texto   Escucha (transcripción)      Voz (contexto hablado)
   DeepSeek          tarjeta gráfica → respaldo   tarjeta gráfica → respaldo
   por HTTPS         en el procesador             en el procesador
```

## Frente

| Pieza | Qué se usa | Por qué |
|---|---|---|
| Portal de la familia (`web/`) | HTML, CSS y JavaScript planos | Sin compilación ni dependencias: corre igual en un teléfono viejo y como panel de Deska |
| Pantalla de la persona (`app/`) | Lo mismo, una sola pantalla | A lo mucho dos botones; nada que instalar: se abre con un enlace o QR |
| Entrada, ayuda y foto (`web/entrar.html`, `ayuda.html`, `foto.html`) | Páginas sueltas | Cada una hace una sola cosa |
| Estilos (`kit/mc.css`) | Clases `mc-` y variables `--mc-*` | Un solo lenguaje visual; la guía viva está en `kit/index.html` |
| Tipografía | Nunito, guardada en `kit/fuentes/` | Nada se carga de internet |
| Conexión (`comun/api.js`) | `fetch` con la cabecera `X-Llave` | El frente no guarda más que su llave; el estado vive en el servidor |
| Micrófono | `MediaRecorder` del navegador | La nota se graba ahí mismo, sin subir archivos |
| Fotos | `canvas` para reducirlas antes de subir | Suben rápido y caben en el expediente |
| Actualización | Sondeo cada 3 s con número de versión (responde 204 si no cambió) | Simple y suficiente; sin WebSockets |

## Servidor

| Pieza | Qué se usa | Versión |
|---|---|---|
| Lenguaje | Python | 3.11 |
| API | FastAPI sobre uvicorn | 0.167 / 0.56 |
| Base de datos | SQLite, una conexión con candado | 3.53 |
| Cifrado | `cryptography` (AES-256-GCM) y `hashlib.scrypt` | 51.0 |
| Códigos QR | `segno`, en SVG | 1.6 |
| Subida de archivos | `python-multipart` | — |
| Pruebas | `unittest` con el cliente de pruebas de FastAPI | 72 pruebas |

Archivos y lo que hace cada uno:

| Archivo | Responsabilidad |
|---|---|
| `servidor/app.py` | Rutas, sesiones, roles y qué ve cada quien |
| `servidor/agentes.py` | Escucha, Contexto, Cuidado, Voz y Memoria |
| `servidor/entrevista.py` | Entrevistador y Archivista |
| `servidor/memoria.py` | El expediente para otras IA: JSON, Markdown y MCP |
| `servidor/contexto.py` | La regla fija que arma la frase sin modelo |
| `servidor/modelo.py` | Llamadas al modelo de texto, con herramienta obligada |
| `servidor/escucha.py`, `voz.py` | Transcripción y voz, cada una con su respaldo |
| `servidor/cifrado.py`, `saneo.py` | Sellar lo que se guarda y revisar lo que llega |
| `servidor/correo.py` | Enlace para cambiar la contraseña |
| `servidor/semilla.py` | La familia de ejemplo, ficticia |
| `servidor/ncc/` | Servicios para la máquina con tarjeta gráfica |

### La base de datos

SQLite en un solo archivo, `micontexto2.db`. Cada familia es un documento JSON; todo cambio pasa por `Almacen.cambiar`, que lee y escribe bajo un candado.

| Tabla | Qué guarda | Cómo |
|---|---|---|
| `familias` | El documento de la familia: expediente, mensajes, medicamentos | Cifrado |
| `audios` | Notas de voz, respuestas y contextos grabados | Cifrado |
| `cuentas` | Correo y contraseña | Correo cifrado y buscado por huella; contraseña con scrypt |
| `sesiones` | Llaves de sesión | Sólo su huella; las de cuenta caducan a los 30 días |
| `codigos` | Código de la familia | Huella para buscar, valor cifrado para volver a mostrarlo |
| `repuestos` | Enlaces para cambiar contraseña | Huella; un solo uso, 30 minutos |
| `fichas` | Enlaces para subir una foto | Huella; un solo uso, 20 minutos |

Se eligió SQLite porque el servicio corre en un solo proceso y una familia genera pocos cambios por minuto. Si creciera, el documento por familia pasa tal cual a PostgreSQL con una columna JSON.

## Los agentes y sus modelos

| Agente | Motor | Dónde corre | Tiempo medido | Sin ese motor |
|---|---|---|---|---|
| Escucha | Whisper `large-v3-turbo` con faster-whisper | Tarjeta gráfica | 1.4 s por nota de 5 s | Whisper `small` en el procesador del servidor (unos 10 s) |
| Contexto | DeepSeek `deepseek-chat` | Servicio externo | 2 s | Regla fija de `contexto.py` |
| Cuidado | DeepSeek `deepseek-chat` | Servicio externo | 2 s | Regla fija: nombres y temas vetados |
| Voz | Qwen3-TTS 1.7B, voz clonada de una muestra autorizada | Tarjeta gráfica | 4.7 s por frase; 7 a 8 s las largas | Supertonic 3 en el procesador; y si falta, la voz del navegador |
| Memoria | DeepSeek `deepseek-chat` | Servicio externo | 2 s | Búsqueda por palabras |
| Entrevistador y Archivista | DeepSeek `deepseek-chat` | Servicio externo | 2 s | Guarda la respuesta tal cual |

Una nota de voz queda lista de punta a punta en 11 a 16 s con la voz elegida: 11 s si la frase que presenta a quien escribe ya estaba grabada.

Tres decisiones de diseño valen para todos:

1. **El modelo elige, la plantilla escribe.** Se le obliga a contestar con una herramienta (`elegir_contexto`, `dictamen`, `responder`, `archivar`) y sólo devuelve ids o palabras de la familia. La frase que la persona oye la arma una plantilla fija.
2. **Lo vetado se revisa dos veces.** Además del modelo, una regla fija busca nombres y temas que no se mencionan. Gana la regla.
3. **Todo agente tiene salida sin modelo**, y el paso dice cuál usó.

El modelo de texto se cambia con variables de entorno (`MC_MODELO_URL`, `MC_MODELO`, `MC_MODELO_LLAVE`): cualquier servicio compatible con el formato de OpenAI sirve.

## Dónde corre

| Máquina | Qué hace | Detalle |
|---|---|---|
| Servidor (VPS) | Sitio, API y base de datos | Ubuntu 24.04, Caddy 2.11 al frente, uvicorn como servicio de usuario de systemd |
| Nodo con tarjeta gráfica | Transcripción y voz | RTX 2060 de 12 GB, Ryzen 5 5500, 32 GB; usa 7.4 GB de memoria de video con los dos modelos. Detalle en `docs/hardware-y-modelos.md` |

Las dos máquinas se hablan por una red privada. El nodo abre túneles de SSH hacia el servidor, así no se abre ningún puerto en su cortafuegos. Si el nodo se apaga, el servidor sigue funcionando con sus respaldos.

Caddy sirve los archivos del frente, pasa `/api/*` al servidor y limita el tamaño de lo que se sube a 13 MB.

## Seguridad

| Riesgo | Qué se hizo |
|---|---|
| Robo de la base | Expedientes, audios y correos van cifrados; llaves y correos se buscan por huella |
| Contraseñas | scrypt con sal por cuenta; comparación en tiempo constante |
| Adivinar contraseñas o códigos | Tope de intentos por dirección |
| Inyección en la base | Todas las consultas llevan parámetros |
| Datos inesperados | `saneo.py` recorta, valida tipos y descarta lo que no conoce |
| Texto que se pinta | Todo pasa por `esc()` antes de insertarse en la página |
| Archivo disfrazado de audio | Sólo tipos de audio; se sirve con `nosniff` y política de contenido cerrada |
| Instrucciones escondidas en un mensaje | El texto llega al modelo entre etiquetas, como dato; lo vetado lo decide una regla fija |
| Acceso de otra IA | Llave aparte que sólo lee la memoria; no ve mensajes ni audios. Lo vetado se filtra con una regla que peca de cuidadosa. Detalle en `docs/deska-y-mcp.md` |
| Sesiones abiertas | Caducan a los 30 días; cambiar la contraseña las cierra todas |

## Variables de entorno

| Variable | Para qué |
|---|---|
| `MC_DATOS` | Carpeta de la base de datos |
| `MC_LLAVE_DATOS` | Llave de cifrado (32 bytes en base64) |
| `MC_BASE` | Dirección pública, para enlaces y QR |
| `DEEPSEEK_API_KEY` o `MC_MODELO_LLAVE`, `MC_MODELO_URL`, `MC_MODELO` | Modelo de texto |
| `MC_ESCUCHA_URL` | Transcripción en la tarjeta gráfica |
| `MC_VOZ_URL`, `MC_VOZ`, `MC_VOZ_VELOCIDAD` | Voz elegida y voz de respaldo |
| `MC_VOZ_MUESTRA`, `MC_VOZ_TEMPERATURA`, `MC_VOZ_RITMO`, `MC_VOZ_OTRAS` | En el nodo con tarjeta gráfica: la muestra de la voz, su entonación, su ritmo y voces adicionales |
| `MC_HUSO` | Huso horario para decir «hoy en la mañana» o «ayer» |
| `MC_CORREO_HOST`, `_PUERTO`, `_USUARIO`, `_CLAVE`, `_REMITENTE` | Correo para cambiar la contraseña |
| `MC_TOPE_INTENTOS` | Intentos permitidos por dirección cada 5 minutos |

Ninguna llave ni contraseña vive en el repositorio.

## Tamaño

Unas 6 300 líneas entre el servidor, el JavaScript del frente y las pruebas; unas 8 000 contando estilos, páginas y los paneles de Deska. Sin frameworks de frente, sin paso de compilación y con cinco dependencias en el servidor.

## Con qué se construyó

El código se escribió con Claude Code como agente de programación, dirigido por una sola persona. Cada cambio visible se revisó en el navegador y el servidor tiene 72 pruebas automáticas. Las reglas que siguió el agente están en `AGENTS.md` y cada paso, en `docs/bitacora-desarrollo.md`.

## Video, Deska, instalación y avisos

| Pieza | Qué se usa | Por qué |
|---|---|---|
| Video de entrega | Remotion 4 en la tarjeta gráfica, clips grabados de la app real con Playwright, mezcla con ffmpeg | Tiempos exactos sacados de la narración; `video/armar.py` falla si pasa de 2:00 |
| Paneles de Deska | HTML, CSS y JS planos con el SDK de Deska; uno con red declarada, otro con MCP y sin red | Deska no permite MCP y red en el mismo panel |
| Vínculo del panel | Código de seis letras, un solo uso, diez minutos (`/api/vinculo`) | En un panel no se escribe la contraseña |
| Instalación | `web/manifest.json` e iconos en `kit/iconos/`, sin service worker | Basta para «Instalar»; los avisos con la app cerrada no están conectados y la pantalla lo dice |
| Avisos | `Notification` del navegador mientras el portal está abierto; la preferencia va por cuenta en el servidor | Sin servicio de push de terceros |

## Voz y transcripción, como corren hoy

- **Voz del contexto:** muestra nueva (`MC_VOZ_MUESTRA`), temperatura 1.2 y `MC_VOZ_RITMO=0.92`, que la deja más pausada sin cambiar el tono (ffmpeg `atempo`). Las frases y las preguntas de la entrevista cambiaron de llave para regenerarse.
- **Muestras de voz:** extracto de unos 22 s cortado entre pausas, de frases completas, con su texto exacto y puntuado. Un extracto cortado a media frase deja todas las frases con final suspendido. Las muestras no viven en el repo.
- **Transcripción:** en el nodo corre `large-v3-turbo` (antes `small`): con audio ruidoso de teléfono acierta nombres que el chico fallaba, en 0.4 s. El servidor le pasa los nombres propios del expediente en la cabecera `X-Pista`; no arrastra texto anterior y recorta silencios largos. El micrófono se pide con cancelación de ruido y eco.
