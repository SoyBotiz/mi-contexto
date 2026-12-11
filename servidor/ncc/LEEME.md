# Servicios con tarjeta gráfica

## Transcripción

`escucha_gpu.py` corre en una máquina con tarjeta gráfica y contesta en
décimas de segundo. Es opcional: sin él, el servidor transcribe en su propio
procesador (unos 10 s por nota de voz).

Necesita `faster-whisper` y las bibliotecas de CUDA a la vista:

```bash
MC_ESCUCHA_IP=127.0.0.1 MC_ESCUCHA_PUERTO=8791 python escucha_gpu.py
```

El servidor lo usa si se le da la dirección:

```bash
MC_ESCUCHA_URL=http://127.0.0.1:8791/transcribir
```

Si las dos máquinas no se ven de frente, un túnel de SSH desde la de la
tarjeta gráfica hacia el servidor lleva el puerto sin abrir nada en el
cortafuegos:

```bash
ssh -NT -R 127.0.0.1:8791:127.0.0.1:8791 usuario@servidor
```

No tiene contraseña: sólo debe escuchar en la red privada o en el túnel.

## Voz elegida

`voz_gpu.py` dice el contexto con una voz clonada de una muestra corta
(`ref.wav`, de 10 a 15 segundos, y `ref.txt` con lo que dice). Tarda de 7 a
8 segundos por frase; alcanza porque se graba mientras la familia revisa el
mensaje. Si no contesta, el servidor usa su voz de respaldo.

```bash
MC_VOZ_IP=127.0.0.1 MC_VOZ_PUERTO=8792 MC_VOZ_MUESTRA=/ruta/a/la/muestra python voz_gpu.py
```

```bash
MC_VOZ_URL=http://127.0.0.1:8792/decir
```

Necesita `qwen-tts` y unos 5 GB de memoria de video. La muestra es la voz de
una persona: sólo se usa con su permiso y nunca se sube al repositorio.

El servidor graba el contexto por frases y guarda cada una: «Este mensaje te
lo manda Rosa, tu hija.» se genera una vez por persona y después sólo se
genera lo nuevo. Para tener más voces en el mismo servicio (cada una con su
permiso), `MC_VOZ_TEMPERATURA` (entonación por omisión de la voz principal; en uso 0.9), `MC_VOZ_OTRAS="nombre=/carpeta"` y el pedido lleva `"voz": "nombre"`.
