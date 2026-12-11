// Video de Mi Contexto: pantallas reales grabadas del sitio, dentro de un teléfono que la cámara
// recorre; a un lado, el capítulo y los agentes que trabajan en ese momento. Los tiempos salen
// de la narración (mcTiempos.ts lo genera armar.py): cada toma dura lo que dura su frase.
import React from 'react';
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate, spring, Easing } from 'remotion';
import { ESCENAS, Escena } from './mcTiempos';

const FPS = 30, W = 1920, H = 1080;
const NOCHE = '#101935', TINTA = '#171c2b', CORAL = '#f2484b', CORAL6 = '#d6363b', CORAL3 = '#f8a5a3', PAPEL = '#ffffff';
const s = (seg: number) => Math.round(seg * FPS);
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const sale = Easing.bezier(0.16, 1, 0.3, 1), suave = Easing.bezier(0.65, 0, 0.35, 1);
const F = 'Nunito';

const Fuentes: React.FC = () => (
  <style>{`@font-face { font-family: 'Nunito'; src: url('${staticFile('mc/Nunito.ttf')}'); font-weight: 200 1000; }`}</style>
);

// El anillo de voz de la app, como motivo: líneas cerradas que ondulan.
const Anillo: React.FC<{ f: number; r: number; fuerza?: number; o?: number }> = ({ f, r, fuerza = 1, o = 1 }) => {
  const t = f / FPS;
  const linea = (k: number) => {
    const d = k / 16; let p = '';
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      const rr = r + r * 0.07 * fuerza * (Math.sin(3 * a + t * 0.9 + d * 2.4) * 0.5 + Math.sin(5 * a - t * 0.7 + d * 4) * 0.3 + Math.sin(2 * a + t * 0.4 - d * 3) * 0.35);
      p += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`;
    }
    return p + 'Z';
  };
  return (
    <svg width={r * 2.6} height={r * 2.6} viewBox={`${-r * 1.3} ${-r * 1.3} ${r * 2.6} ${r * 2.6}`} style={{ opacity: o, overflow: 'visible', mixBlendMode: 'screen' }}>
      <defs><filter id="halo" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9" /></filter></defs>
      <g filter="url(#halo)">{[0, 5, 10].map((k) => <path key={k} d={linea(k)} fill="none" stroke={CORAL} strokeWidth={7} opacity={0.5} />)}</g>
      {Array.from({ length: 16 }, (_, k) => <path key={k} d={linea(k)} fill="none" stroke={k % 3 ? CORAL : CORAL3} strokeWidth={1.4} opacity={0.42} />)}
    </svg>
  );
};

const Fondo: React.FC<{ f: number }> = ({ f }) => {
  const t = f / FPS;
  return (
    <AbsoluteFill style={{ background: NOCHE }}>
      <div style={{ position: 'absolute', width: 1300, height: 1300, left: 900 + Math.sin(t * 0.13) * 160, top: -250 + Math.cos(t * 0.11) * 90, borderRadius: '50%', background: `radial-gradient(closest-side, ${CORAL6}66, transparent)`, filter: 'blur(40px)' }} />
      <div style={{ position: 'absolute', width: 1000, height: 1000, left: -300 + Math.cos(t * 0.09) * 120, top: 420 + Math.sin(t * 0.12) * 80, borderRadius: '50%', background: 'radial-gradient(closest-side, #3b3f8f55, transparent)', filter: 'blur(40px)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(5,8,20,.55))' }} />
    </AbsoluteFill>
  );
};

// Palabras que entran una por una; `acento` pinta de coral las que se indiquen.
const Palabras: React.FC<{ t: string; f: number; tam: number; peso?: number; color?: string; acento?: string[]; paso?: number; ancho?: number }> = ({ t, f, tam, peso = 900, color = PAPEL, acento = [], paso = 2.2, ancho }) => (
  <div style={{ fontFamily: F, fontWeight: peso, fontSize: tam, lineHeight: 1.12, letterSpacing: '-0.025em', color, maxWidth: ancho, display: 'flex', flexWrap: 'wrap', gap: `0 ${tam * 0.26}px` }}>
    {t.split(' ').map((p, i) => {
      const e = spring({ frame: f - i * paso, fps: FPS, config: { damping: 18, stiffness: 140 } });
      return <span key={i} style={{ display: 'inline-block', opacity: e, transform: `translateY(${(1 - e) * tam * 0.45}px)`, color: acento.includes(p.replace(/[.,]/g, '')) ? CORAL : undefined }}>{p}</span>;
    })}
  </div>
);

const camDe = (cam: number[][] | undefined, seg: number) => {
  if (!cam || !cam.length) return { z: 1, fy: 0.5 };
  const ts = cam.map((c) => c[0]);
  if (ts.length === 1) return { z: cam[0][1], fy: cam[0][2] };
  return { z: interpolate(seg, ts, cam.map((c) => c[1]), { ...cl, easing: suave }), fy: interpolate(seg, ts, cam.map((c) => c[2]), { ...cl, easing: suave }) };
};

// El teléfono con la grabación real. `tramos` = [inicio, fin, velocidad] del clip, uno tras otro.
const Telefono: React.FC<{ e: Escena; f: number; dur: number }> = ({ e, f, dur }) => {
  const seg = f / FPS, alto = 900, asp = (e.ancho || 390) / 844, ancho = alto * asp;
  const { z, fy } = camDe(e.cam, seg);
  const entra = spring({ frame: f, fps: FPS, config: { damping: 20, stiffness: 90 } });
  const sal = interpolate(f, [dur - 9, dur], [1, 0], cl);
  const der = e.lado !== 'izq', cx = e.lado === 'centro' ? W / 2 : der ? 1400 : 520;
  const giro = (der ? -11 : 11) * (1 - Math.min(1, (z - 1) / 0.35)) * (e.lado === 'centro' ? 0 : 1);
  const flota = Math.sin(seg * 0.9) * 7;
  let ini = 0;
  return (
    <div style={{ position: 'absolute', left: cx - ancho / 2, top: (H - alto) / 2, width: ancho, height: alto, perspective: 2400, opacity: entra * sal,
      transform: `translateY(${(1 - entra) * 140 + flota + (0.5 - fy) * alto * (z - 1)}px) scale(${z * (0.96 + 0.04 * sal)})` }}>
      <div style={{ width: '100%', height: '100%', transform: `rotateY(${giro}deg) rotateX(${giro ? 3 : 0}deg)`, borderRadius: 54, padding: 12, background: '#0a0d18', boxSizing: 'border-box',
        boxShadow: `0 50px 120px rgba(0,0,0,.55), 0 0 0 2px rgba(255,255,255,.08), 0 0 90px ${CORAL6}33` }}>
        <div style={{ width: '100%', height: '100%', borderRadius: 43, overflow: 'hidden', position: 'relative', background: '#fff' }}>
          {(e.tramos || []).map(([a, b, v], i) => {
            const d = Math.max(1, Math.round(((b - a) / v) * FPS)); const desde = ini; ini += d;
            const ultimo = i === (e.tramos || []).length - 1;
            return (
              <Sequence key={i} from={desde} durationInFrames={ultimo ? dur : d} layout="none">
                <OffthreadVideo src={staticFile(`mc/${e.clip}.mp4`)} startFrom={Math.round(a * FPS)} playbackRate={v} muted
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
              </Sequence>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const AGENTES = ['Escucha', 'Contexto', 'Cuidado', 'Voz'];
const Fichas: React.FC<{ chips: number[][]; seg: number; f: number }> = ({ chips, seg, f }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 34 }}>
    {AGENTES.map((a, i) => {
      const t0 = chips[i]?.[0] ?? 999, hecho = seg > (chips[i + 1]?.[0] ?? chips[i]?.[1] ?? 999), activo = seg >= t0 && !hecho;
      const e = spring({ frame: f - 8 - i * 4, fps: FPS, config: { damping: 18 } });
      return (
        <div key={a} style={{ display: 'flex', alignItems: 'center', gap: 18, opacity: e * (activo || hecho ? 1 : 0.45), transform: `translateX(${(1 - e) * -40}px)` }}>
          <div style={{ width: 46, height: 46, borderRadius: 23, background: activo ? CORAL : hecho ? '#157a52' : 'rgba(255,255,255,.14)', boxShadow: activo ? `0 0 34px ${CORAL}` : 'none', display: 'grid', placeItems: 'center', color: PAPEL, fontFamily: F, fontWeight: 900, fontSize: 24 }}>{hecho ? '✓' : i + 1}</div>
          <div style={{ fontFamily: F, fontWeight: 800, fontSize: 38, color: PAPEL }}>{a}</div>
          <div style={{ fontFamily: F, fontWeight: 600, fontSize: 28, color: 'rgba(255,255,255,.62)' }}>{chips[i]?.[2] as unknown as string}</div>
        </div>
      );
    })}
  </div>
);

const Capitulo: React.FC<{ e: Escena; f: number; dur: number }> = ({ e, f, dur }) => {
  const [n, titulo, sub] = e.cap!; const der = e.lado !== 'izq';
  const sal = interpolate(f, [dur - 9, dur], [1, 0], cl), en = interpolate(f, [0, 10], [0, 1], cl);
  return (
    <div style={{ position: 'absolute', left: der ? 140 : 1020, top: 0, bottom: 0, width: 800, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: sal }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, opacity: en, marginBottom: 22 }}>
        <span style={{ width: 54, height: 5, borderRadius: 3, background: CORAL }} />
        <span style={{ fontFamily: F, fontWeight: 800, fontSize: 26, letterSpacing: '0.14em', color: CORAL3 }}>{n}</span>
      </div>
      <Palabras t={titulo} f={f - 4} tam={76} ancho={780} />
      <div style={{ height: 18 }} />
      <Palabras t={sub} f={f - 14} tam={36} peso={600} color="rgba(255,255,255,.74)" paso={1.4} ancho={720} />
      {e.chips && <Fichas chips={e.chips} seg={f / FPS} f={f} />}
    </div>
  );
};

// «Tu mamá recibió un mensaje» → «entendió»: la palabra se tacha y la nueva cae en su lugar.
const Gancho: React.FC<{ e: Escena; f: number; dur: number }> = ({ e, f, dur }) => {
  const c = s(e.cambio || 4), k = spring({ frame: f - c, fps: FPS, config: { damping: 16, stiffness: 120 } });
  const raya = interpolate(f, [c - 10, c], [0, 1], { ...cl, easing: sale }), sal = interpolate(f, [dur - 9, dur], [1, 0], cl);
  const T = { fontFamily: F, fontWeight: 900, fontSize: 104, letterSpacing: '-0.03em', color: PAPEL, lineHeight: 1.1 } as const;
  return (
    <div style={{ position: 'absolute', left: 140, top: 0, bottom: 0, width: 900, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: sal }}>
      <Palabras t="Tu mamá" f={f - 6} tam={104} />
      <div style={{ position: 'relative', height: 122 }}>
        <span style={{ ...T, position: 'absolute', opacity: 1 - k * 0.72, transform: `translateY(${k * -8}px)` }}>
          <span style={{ opacity: interpolate(f, [12, 20], [0, 1], cl) }}>recibió</span>
          <span style={{ position: 'absolute', left: 0, top: '56%', height: 9, width: `${raya * 100}%`, background: CORAL, borderRadius: 5 }} />
        </span>
        <span style={{ ...T, position: 'absolute', left: 430, color: CORAL, opacity: k, transform: `translateY(${(1 - k) * 46}px) rotate(${(1 - k) * -4}deg)` }}>entendió</span>
      </div>
      <Palabras t="un mensaje." f={f - 16} tam={104} />
    </div>
  );
};

const Titulo: React.FC<{ e: Escena; f: number; dur: number }> = ({ e, f, dur }) => {
  const en = spring({ frame: f, fps: FPS, config: { damping: 20, stiffness: 80 } }), sal = interpolate(f, [dur - 8, dur], [1, 0], cl);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: sal }}>
      <div style={{ position: 'absolute', transform: `scale(${0.8 + en * 0.2})`, opacity: en }}><Anillo f={f * 2} r={330} fuerza={1.5} /></div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}><Palabras t={e.grande || 'Mi Contexto'} f={f - 4} tam={e.grande ? 104 : 150} /></div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 22 }}><Palabras t={e.sub || ''} f={f - 16} tam={40} peso={600} color="rgba(255,255,255,.8)" paso={1.5} /></div>
        {e.pie && <div style={{ fontFamily: F, fontWeight: 800, fontSize: 34, color: CORAL3, marginTop: 34, opacity: interpolate(f, [26, 38], [0, 1], cl) }}>{e.pie}</div>}
      </div>
    </AbsoluteFill>
  );
};

const SIETE = [['Entrevistador', 'pregunta'], ['Archivista', 'anota'], ['Escucha', 'transcribe'], ['Contexto', 'elige el dato'], ['Cuidado', 'revisa'], ['Voz', 'lo dice'], ['Memoria', 'contesta']];
const Agentes: React.FC<{ e: Escena; f: number; dur: number }> = ({ e, f, dur }) => {
  const sal = interpolate(f, [dur - 9, dur], [1, 0], cl);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: sal }}>
      <div style={{ display: 'flex', gap: 18, marginBottom: 70 }}>
        {SIETE.map(([a, que], i) => {
          const k = spring({ frame: f - 4 - i * 5, fps: FPS, config: { damping: 15, stiffness: 150 } });
          return (
            <div key={a} style={{ width: 228, padding: '22px 0', borderRadius: 26, textAlign: 'center', background: 'rgba(255,255,255,.08)', border: `2px solid ${CORAL}${k > 0.9 ? 'cc' : '33'}`, opacity: k, transform: `translateY(${(1 - k) * 50}px)`, boxShadow: `0 0 ${k * 40}px ${CORAL6}55` }}>
              <div style={{ fontFamily: F, fontWeight: 900, fontSize: 32, color: PAPEL }}>{a}</div>
              <div style={{ fontFamily: F, fontWeight: 600, fontSize: 24, color: CORAL3, marginTop: 4 }}>{que}</div>
            </div>
          );
        })}
      </div>
      <Palabras t="Siete agentes. Ninguno inventa." f={f - s(e.cambio || 0.2)} tam={104} acento={['Ninguno', 'inventa']} />
      <div style={{ marginTop: 26 }}><Palabras t="Lo que ella oye, lo escribió su familia." f={f - s((e.cambio || 0.2) + 2.2)} tam={46} peso={600} color="rgba(255,255,255,.8)" paso={1.6} /></div>
    </AbsoluteFill>
  );
};

// El subtítulo va en la columna del texto, nunca sobre el teléfono.
const Subtitulo: React.FC<{ subs: (number | string)[][]; seg: number; lado?: string }> = ({ subs, seg, lado }) => {
  const a = subs.find((x) => seg >= (x[0] as number) && seg < (x[1] as number));
  if (!a) return null;
  const o = Math.min(interpolate(seg, [a[0] as number, (a[0] as number) + 0.18], [0, 1], cl), interpolate(seg, [(a[1] as number) - 0.18, a[1] as number], [1, 0], cl));
  const centro = lado === 'centro';
  return (
    <div style={{ position: 'absolute', left: centro ? 335 : lado === 'izq' ? 1020 : 140, width: centro ? 1250 : 780, bottom: 84, textAlign: centro ? 'center' : 'left',
      fontFamily: F, fontWeight: a[3] ? 800 : 600, fontSize: 34, lineHeight: 1.32, color: a[3] ? '#ffd9d7' : 'rgba(255,255,255,.92)', opacity: o, textShadow: '0 2px 14px rgba(0,0,0,.8)' }}>
      {a[3] ? <div style={{ fontSize: 20, letterSpacing: '0.14em', color: CORAL3, marginBottom: 6 }}>SE OYE EN LA APP</div> : null}{a[2]}
    </div>
  );
};

const Toma: React.FC<{ e: Escena }> = ({ e }) => {
  const f = useCurrentFrame(), dur = s(e.dur);
  if (e.tipo === 'video') return <OffthreadVideo src={staticFile(`mc/${e.clip}.mp4`)} muted style={{ width: W, height: H, objectFit: 'cover', background: '#000' }} />;
  return (
    <AbsoluteFill>
      {e.tipo === 'titulo' && <Titulo e={e} f={f} dur={dur} />}
      {e.tipo === 'agentes' && <Agentes e={e} f={f} dur={dur} />}
      {e.clip && e.lado !== 'centro' && <div style={{ position: 'absolute', left: (e.lado === 'izq' ? 520 : 1400) - 430, top: H / 2 - 430, opacity: 0.5 }}><Anillo f={f} r={330} /></div>}
      {e.clip && <Telefono e={e} f={f} dur={dur} />}
      {e.tipo === 'gancho' && <Gancho e={e} f={f} dur={dur} />}
      {e.cap && <Capitulo e={e} f={f} dur={dur} />}
      {e.subs && <Subtitulo subs={e.subs} seg={f / FPS} lado={e.clip ? e.lado || 'der' : 'centro'} />}
    </AbsoluteFill>
  );
};

export const DUR_MC = s(ESCENAS.reduce((t, e) => t + e.dur, 0));
export const MiContexto: React.FC = () => {
  const f = useCurrentFrame(); let ini = 0;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Fuentes />
      <Fondo f={f} />
      {ESCENAS.map((e) => { const desde = ini; ini += s(e.dur); return <Sequence key={e.id} from={desde} durationInFrames={s(e.dur)}><Toma e={e} /></Sequence>; })}
    </AbsoluteFill>
  );
};
