#!/bin/bash
# render.sh  — corre en el nodo con tarjeta gráfica, dentro del estudio de Remotion.
# Cuadros por tramos, NVENC, y la mezcla: narración y voces de la app encima, música abajo.
set -e
E=~/promo/estudio2; V=~/micontexto/video; T=~/promo/tr-mc; COMP=mi-contexto
cd $E; B=$(find ~/.cache/ms-playwright/chromium_headless_shell-1255 -name chrome-headless-shell -type f | head -1)
rm -rf $T; mkdir -p $T/cuadros
TOTAL=$(python3 -c "import json;print(json.load(open('$V/audio.json'))['total'])")
N=$(awk -v t=$TOTAL 'BEGIN{printf "%d", t*30+0.0001}')
npx remotion bundle src/index.ts --out-dir=$T/paquete --public-dir=$E/public-mc </dev/null > $T/paquete.log 2>&1 || { tail -5 $T/paquete.log; exit 1; }
for ((a=${DESDE:-0}; a<${HASTA:-$N}; a+=400)); do b=$((a+399<N-1 ? a+399 : N-1))
  for intento in 1 2 3; do
    npx remotion render $T/paquete $COMP $T/cuadros --sequence --image-format=jpeg --jpeg-quality=95 --frames=$a-$b --browser-executable=$B --gl=${GL:-vulkan} --concurrency=${CONC:-8} </dev/null > $T/$a.log 2>&1 && break
    echo "reintento $a: $(grep -m1 -A1 'rror' $T/$a.log | tail -1)"; [ $intento -eq 3 ] && exit 1
  done; echo "tramo $a listo"
done
for f in $T/cuadros/element-*.jpeg; do k=${f##*element-}; k=${k%.jpeg}; mv "$f" "$(printf "%s/cuadros/c%05d.jpeg" $T $((10#$k)))"; done
[ -n "$HASTA" ] && exit 0
ffmpeg -nostdin -v error -y -framerate 30 -i "$T/cuadros/c%05d.jpeg" -c:v h264_nvenc -preset p7 -tune hq -rc vbr -cq 16 -b:v 0 -pix_fmt yuv420p $T/mudo.mp4
ffmpeg -nostdin -v error -y -i $E/public-mc/mc/intro.mp4 -vn $T/a-intro.wav; ffmpeg -nostdin -v error -y -i $E/public-mc/mc/cierre.mp4 -vn $T/a-cierre.wav
args=("$T/a-intro.wav:0" "$T/a-cierre.wav:$(python3 -c "import json;print(json.load(open('$V/audio.json'))['cierre'])")")
# Cada voz se lleva al mismo volumen (-18 LUFS) antes de mezclar: las tomas salen
# con hasta 5 dB de diferencia entre sí. Ganancia fija, sin comprimir.
nivelar() { local l; l=$(ffmpeg -nostdin -i "$1" -af ebur128 -f null - 2>&1 | grep -A1 'Integrated loudness' | grep -oE -- '-?[0-9.]+ LUFS' | cut -d' ' -f1)
  ffmpeg -nostdin -v error -y -i "$1" -af "volume=$(python3 -c "print(round(${3:--18} - ($l), 2))")dB,alimiter=limit=0.89,afade=d=0.015,areverse,afade=d=0.03,areverse" -ar 48000 "$2"; }
mkdir -p $T/voz; for f in $V/voz/*.wav; do nivelar "$f" "$T/voz/$(basename $f)"; done
# Las voces de la familia son notas grabadas con un teléfono: van un punto más bajas,
# sin los agudos de estudio y con un soplido de fondo apenas audible.
for f in $V/voz/mic-*.wav; do nivelar "$f" $T/voz/tmp.wav -19.5
  ffmpeg -nostdin -v error -y -i $T/voz/tmp.wav -filter_complex "[0:a]highpass=f=110,lowpass=f=7800[v];anoisesrc=c=pink:a=${ESTATICA:-0.012}:r=48000[n];[v][n]amix=inputs=2:duration=first:normalize=0" -ar 48000 "$T/voz/$(basename $f)"; done
nivelar $T/a-intro.wav $T/a-intro-n.wav -20; nivelar $T/a-cierre.wav $T/a-cierre-n.wav -20
args=("$T/a-intro-n.wav:0" "$T/a-cierre-n.wav:${args[1]##*:}")
while read -r f t; do args+=("$T/voz/$f.wav:$t"); done < <(python3 -c "import json;[print(v['voz'], v['t']) for v in json.load(open('$V/audio.json'))['voces']]")
~/promo/mezcla.sh $T/audio.wav ~/promo/musica/${MUSICA:-piano.wav} ${OFF:-3.2} $TOTAL "${args[@]}" >/dev/null
ffmpeg -nostdin -v error -y -i $T/mudo.mp4 -i $T/audio.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -t $TOTAL $V/mi-contexto.mp4
echo "FIN $V/mi-contexto.mp4 $(ffprobe -v error -show_entries format=duration -of csv=p=0 $V/mi-contexto.mp4)"
