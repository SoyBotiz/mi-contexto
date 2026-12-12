# Hardware y modelos: con qué se generan la voz y la transcripción

Para quien evalúa y se pregunte de dónde salen las voces: no vienen de un servicio de voz de terceros. La transcripción y la voz corren en **modelos abiertos, en una computadora propia con una tarjeta gráfica de consumo**. Este documento dice qué equipo es, qué modelos corren, cuánto tardan y cómo comprobarlo.

## Qué corre dónde

| Trabajo | Agente | Modelo | Dónde corre |
|---|---|---|---|
| Transcribir la nota de voz | Escucha | Whisper `large-v3-turbo` con `faster-whisper`, en `float16` | Computadora propia, en la tarjeta gráfica |
| Decir el contexto en voz | Voz | `Qwen/Qwen3-TTS-12Hz-1.7B-Base`, voz clonada de una muestra corta dada con permiso | Computadora propia, en la tarjeta gráfica |
| Elegir el dato, revisar lo vetado, archivar, contestar | Contexto, Cuidado, Archivista, Entrevistador, Memoria | Modelo de texto por API compatible con «chat completions» (en producción, DeepSeek) | Servicio externo; se cambia por uno local con tres variables |
| Respaldo de transcripción | Escucha | Whisper `small` en `int8` | Procesador del servidor |
| Respaldo de voz | Voz | Motor de voz en el procesador, o la voz del aparato | Servidor o teléfono |

Lo que viaja y lo que no:

- **Los audios de la familia no salen a ningún servicio de terceros.** La nota de voz va del servidor a la computadora propia por un túnel privado, se transcribe ahí y regresa el texto.
- **La voz que oye la persona se genera en la misma computadora.** El modelo se carga del disco; el servicio de voz no sale a internet (`servidor/ncc/voz_gpu.py`).
- **Al modelo de texto sólo llega texto**: la transcripción y los hechos del expediente que no están vetados. Nunca redacta lo que la persona oye: elige por id y la plantilla escribe.

## El equipo

| Pieza | Computadora propia (voz y transcripción) | Servidor (sitio, API y base) |
|---|---|---|
| Tarjeta gráfica | NVIDIA GeForce RTX 2060 con 12 GB de memoria de video | No tiene |
| Procesador | AMD Ryzen 5 5500, 6 núcleos y 12 hilos | 6 núcleos virtuales |
| Memoria | 32 GB | 12 GB |
| Sistema | Linux (CachyOS) | Ubuntu 24.04, Caddy al frente |

Es una tarjeta de 2019 de gama media, no un centro de datos. Las dos máquinas se hablan por una red privada; la computadora propia abre túneles de SSH hacia el servidor y no expone ningún puerto.

Memoria de video en uso con los dos modelos cargados, medida el 11 de diciembre de 2026:

| Servicio | Memoria de video |
|---|---|
| Transcripción (Whisper `large-v3-turbo`) | 2.2 GB |
| Voz (Qwen3-TTS 1.7B) | 5.2 GB |
| Los dos juntos | 7.4 GB de 12 GB |

## Tiempos medidos

Medidos el 11 de diciembre de 2026 sobre el sitio en producción, desde el servidor hasta la computadora propia y de regreso.

| Qué | Tiempo |
|---|---|
| Transcribir una nota de voz de 5.2 s | 1.4 s |
| Generar una frase de contexto en voz | 4.7 s (de 7 a 8 s las frases largas) |
| Una nota de voz de punta a punta: Escucha, Contexto, Cuidado y Voz, hasta quedar lista para enviar | 15.8 s |
| El mismo mensaje cuando la frase «Este mensaje te lo manda Rosa, tu hija.» ya estaba grabada | Unos 11 s |
| Transcribir en el procesador del servidor, si la tarjeta gráfica no contesta | Unos 10 s por nota |

El contexto se graba por frases y cada frase se guarda: la que presenta a cada familiar se genera una vez y después sólo se genera el dato nuevo. La voz se graba mientras la familia revisa cómo quedó su mensaje, así que no espera de más.

## Por qué modelos locales

- **Privacidad de la familia.** Son las voces de una mamá, de una hija, de un nieto. No se mandan a una empresa de voz ni se quedan en sus servidores.
- **Costo.** Transcribir y generar voz no cuesta por mensaje. Una familia puede mandar los mensajes que quiera sin que eso se vuelva una cuenta.
- **Control.** La voz es una voz elegida, clonada de una muestra corta que su dueña dio con permiso; la muestra nunca se sube al repositorio. El volumen, la entonación y el ritmo se ajustan en casa.
- **No depende de que todo esté encendido.** Si la computadora propia se apaga, el servidor transcribe en su procesador y usa su voz de respaldo, y el paso lo dice en pantalla.
- **El modelo de texto también es intercambiable.** `MC_MODELO_URL`, `MC_MODELO` y `MC_MODELO_LLAVE` apuntan a cualquier servicio compatible, incluido uno local.

## Cómo comprobarlo

| Qué | Cómo |
|---|---|
| Que transcripción y voz están conectadas ahora | `curl https://micontexto.frontera42.com/api/salud` → `"escucha":true,"voz":true` |
| Que cada mensaje dice con qué se hizo | En la familia de ejemplo, manda un mensaje de voz y abre «Cómo se preparó»: Escucha dice con qué motor transcribió y Voz con qué voz grabó |
| El código de los dos servicios | `servidor/ncc/escucha_gpu.py` y `servidor/ncc/voz_gpu.py`; cómo levantarlos, en `servidor/ncc/LEEME.md` |
| Los respaldos sin tarjeta gráfica | `servidor/escucha.py` y `servidor/voz.py` |
| Las voces del video | La narración y la voz de la app se generaron en el mismo equipo, con voces dadas con permiso; no se sube ninguna muestra |
