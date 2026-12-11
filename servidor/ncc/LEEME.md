# Transcripción con tarjeta gráfica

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
