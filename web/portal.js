/* Mi Contexto — portal de la familia.
   Sin compilación ni dependencias. El estado vive en el servidor y cada
   quien entra con su cuenta (web/entrar.html). Quien creó la familia ve
   todo; los demás ven sus propios mensajes y pueden mandar más.

   Los agentes corren en el servidor (servidor/agentes.py). Aquí sólo se
   muestra, paso por paso, lo que cada uno fue haciendo. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => `<svg class="mc-icono" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const uid = () => Math.random().toString(36).slice(2, 9);

  /* ——— Servidor ——— */
  const api = window.MC_API('web');
  let E = null;       // lo que el servidor le muestra a quien entró
  let invitacion = null; // código de familia y enlace de la pantalla (sólo quien la creó)
  const admin = () => E.rol === 'admin';
  const recibir = (nuevo) => { if (nuevo) E = nuevo; };

  // Guarda el expediente completo. Si falla, se dice y se recarga lo que sí
  // quedó guardado, para no mostrar algo que no existe.
  async function guardar() {
    try {
      recibir(await api.json('PUT', 'expediente', {
        persona: E.persona, familia: E.familia, anecdotas: E.anecdotas,
        vetos: E.vetos, notas: E.notas, ajustes: E.ajustes, dudas: E.dudas,
      }));
    } catch (e) {
      aviso(e.message);
      try { recibir(await api.json('GET', 'estado')); } catch { /* sin conexión */ }
    }
    pintar();
  }

  /* ——— Ayudas de dominio ——— */
  const fam = (id) => E.familia.find((f) => f.id === id);
  const inicial = (n) => esc((n || '?').trim().charAt(0).toUpperCase());
  const retrato = (f, extra = '') => `<span class="mc-retrato ${f?.tono ? `mc-retrato--${esc(f.tono)}` : ''} ${extra}" ${f?.foto ? `style="background-image:url('${esc(f.foto)}')"` : ''} aria-hidden="true">${f?.foto ? '' : inicial(f?.nombre)}</span>`;
  const durOpc = (seg) => (seg ? ` · ${dur(seg)}` : '');
  const dur =(seg) => `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;
  const mismoDia = (a, b) => a.toDateString() === b.toDateString();
  const hora = (d) => d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
  const cuando = (iso) => {
    const d = new Date(iso), hoy = new Date(), ayer = new Date();
    ayer.setDate(hoy.getDate() - 1);
    if (mismoDia(d, hoy)) return `Hoy, ${hora(d)}`;
    if (mismoDia(d, ayer)) return `Ayer, ${hora(d)}`;
    return `${d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })}, ${hora(d)}`;
  };
  const ESTADOS = {
    respondio: ['', 'Respondió'],
    escuchado: ['mc-chip--ok', 'Escuchado'],
    pendiente: ['mc-chip--espera', 'Sin escuchar'],
  };
  const chipEstado = (m) => `<span class="mc-chip ${ESTADOS[m.estado][0]}">${ESTADOS[m.estado][1]}</span>`;
  const deHoy = () => E.mensajes.filter((m) => mismoDia(new Date(m.cuando), new Date()));
  const ordenados = () => [...E.mensajes].sort((a, b) => b.cuando.localeCompare(a.cuando));

  /* ——— Grabar con el micrófono ———
     La nota de voz se graba aquí mismo; no se sube un archivo. `grabando`
     dice para qué es ('nota' o 'pregunta') mientras el micrófono está abierto. */
  let grabando = null;
  let equipo = null;
  async function grabar(para) {
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const trozos = [];
      const rec = new MediaRecorder(flujo);
      rec.ondataavailable = (ev) => { if (ev.data.size) trozos.push(ev.data); };
      equipo = { rec, flujo, trozos, inicio: Date.now() };
      rec.start();
      grabando = para;
    } catch {
      grabando = null;
      aviso('No pude usar el micrófono. Puedes escribirlo.');
    }
    pintar();
  }
  function terminarGrabacion() {
    return new Promise((ok) => {
      const { rec, flujo, trozos, inicio } = equipo;
      equipo.oido?.();
      rec.onstop = () => {
        flujo.getTracks().forEach((t) => t.stop());
        equipo = null;
        grabando = null;
        ok({ blob: new Blob(trozos, { type: rec.mimeType || 'audio/webm' }), seg: Math.max(1, Math.round((Date.now() - inicio) / 1000)) });
      };
      rec.stop();
    });
  }
  function soltarMicrofono() {
    if (!equipo) return;
    equipo.oido?.();
    equipo.rec.onstop = null;
    try { equipo.rec.stop(); } catch { /* ya estaba detenida */ }
    equipo.flujo.getTracks().forEach((t) => t.stop());
    equipo = null;
    grabando = null;
  }
  const onda = `<span class="mc-onda es-viva" aria-hidden="true">${'<i></i>'.repeat(14)}</span>`;

  /* ——— Piezas ——— */
  const filaMensaje = (m) => {
    const f = fam(m.de);
    return `<a class="mc-persona" href="#/mensaje/${esc(m.id)}">
      ${retrato(f)}
      <div class="mc-crece">
        <div class="mc-persona__nombre">${esc(f?.nombre)} <span class="mc-mini mc-texto-2" style="font-weight:600">· ${esc(cuando(m.cuando))}</span></div>
        <div class="mc-persona__texto">${esc(m.texto || 'Nota de voz')}</div>
      </div>
      ${chipEstado(m)}
    </a>`;
  };

  // A quién le toca después del último paso escrito. Cuidado puede devolver
  // el trabajo a Contexto, así que el orden no siempre es una línea recta.
  const ORDEN = ['Escucha', 'Contexto', 'Cuidado', 'Voz'];
  function leToca(pasos) {
    const ult = pasos[pasos.length - 1];
    if (!ult) return 'Escucha';
    if (ult.agente === 'Cuidado' && ult.hecho.startsWith('Devolvió')) return 'Contexto';
    return ORDEN[ORDEN.indexOf(ult.agente) + 1] || 'Voz';
  }
  const ICONO_PASO = { veto: 'escudo', aviso: 'duda' };
  const CLASE_PASO = { veto: 'es-veto', aviso: 'es-aviso' };
  const itemAgente = (clase, icono, nombre, hecho) => `<li class="mc-agente ${clase}"><span class="mc-agente__punto">${ico(icono)}</span>
      <div><div class="mc-agente__nombre">${esc(nombre)}</div><div class="mc-agente__hecho">${esc(hecho)}</div></div></li>`;
  // `enCurso`: además de lo ya hecho, muestra quién trabaja y quién espera.
  function listaAgentes(pasos, enCurso = false) {
    let html = pasos.map((p) => itemAgente(CLASE_PASO[p.tipo] || 'es-hecho', ICONO_PASO[p.tipo] || 'listo', p.agente, p.hecho)).join('');
    if (enCurso) {
      const activo = leToca(pasos);
      html += itemAgente('es-activo', 'otra', activo, 'Trabajando…');
      html += ORDEN.slice(ORDEN.indexOf(activo) + 1).map((a) => itemAgente('es-espera', 'listo', a, 'En espera')).join('');
    }
    return `<ol class="mc-agentes">${html}</ol>`;
  }

  function aviso(texto, tipo = '') {
    const caja = $('#avisos');
    const el = document.createElement('div');
    el.className = `mc-aviso ${tipo}`;
    el.innerHTML = `${ico('listo')}<span>${esc(texto)}</span>`;
    caja.append(el);
    setTimeout(() => el.remove(), 3200);
  }

  /* ——— Vistas ——— */
  const vistas = {};

  // Inicio es la lista de mensajes: una sola cosa que ver y una que hacer.
  // La guía de la familia de ejemplo se oculta sólo en esta visita: el frente no guarda nada.
  let guiaOculta = false;
  vistas.inicio = () => {
    const hoy = deHoy();
    const oyo = hoy.filter((m) => m.estado !== 'pendiente').length;
    const p = E.persona;
    const titular = hoy.length
      ? `Hoy ${esc(p.nombre)} escuchó ${oyo} de ${hoy.length} ${hoy.length === 1 ? 'mensaje' : 'mensajes'}`
      : `Hoy todavía no hay mensajes para ${esc(p.nombre)}`;
    const duda = E.dudas[0];
    const sug = admin() ? (E.sugerencias || [])[0] : null;
    const dijo = sug && (sug.de === E.yo ? 'Mencionaste' : `${esc(fam(sug.de)?.nombre || 'Tu familia')} mencionó`);
    return `
      <section class="mc-heroe saludo">
        <h1 class="mc-titulo">${titular}</h1>
        ${hoy.length ? '' : `<p class="saludo__nota">Mándale uno. Antes de oírlo, sabrá quién le habla.</p>
        <a class="mc-boton mc-boton--claro" href="#/enviar">${ico('mic')}Enviar un mensaje</a>`}
      </section>

      ${E.demo && !guiaOculta ? `<section class="mc-tarjeta mc-pila guia">
        <div>
          <h2 class="mc-encabezado">Estás en la familia de ejemplo</h2>
          <p class="mc-chico mc-texto-2">Es ficticia. Prueba lo que quieras; con «Empezar de nuevo» vuelve a como estaba.</p>
        </div>
        <ol class="guia__pasos">
          <li><a class="mc-boton mc-boton--chico" href="#/enviar">${ico('mic')}Envíale un mensaje a ${esc(p.nombre)}</a><span class="mc-chico mc-texto-2">Grábalo o escríbelo y mira cómo lo preparan los agentes.</span></li>
          <li><button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="su-pantalla">Abre la pantalla de ${esc(p.nombre)}</button><span class="mc-chico mc-texto-2">Así lo recibe: primero quién le habla, luego el mensaje.</span></li>
          ${E.cuido ? `<li><a class="mc-boton mc-boton--chico mc-boton--suave" href="#/cuidado">Pregunta algo en Cuidados</a><span class="mc-chico mc-texto-2">Por ejemplo: «¿Cómo se llamaba su gato?»</span></li>` : ''}
        </ol>
        <div class="mc-fila">
          <button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="restaurar">Empezar de nuevo</button>
          <button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="guia-ocultar">Ocultar</button>
        </div>
      </section>` : ''}

      ${duda ? `<section class="mc-tarjeta duda">
        <div class="mc-crece"><p style="font-weight:800">${esc(duda.pregunta)}</p></div>
        <div class="mc-fila">
          <button class="mc-boton mc-boton--chico" data-accion="duda-si" data-id="${esc(duda.id)}">Sí</button>
          <button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="duda-no" data-id="${esc(duda.id)}">No</button>
        </div>
      </section>` : ''}

      ${admin() && E.entrevista?.faltan && (E.familia.length < 2 || !E.anecdotas.length) ? `<section class="mc-tarjeta duda">
        <div class="mc-crece"><p style="font-weight:800">Te hago unas preguntas y armo el expediente de ${esc(p.nombre)}.</p></div>
        <a class="mc-boton mc-boton--chico" href="#/entrevista">${ico('mic')}Empezar</a>
      </section>` : ''}

      ${sug ? `<section class="mc-tarjeta duda">
        <div class="mc-crece"><p style="font-weight:800">${dijo} «${esc(sug.titulo)}». Puedes añadir una foto si quieres.</p></div>
        <div class="mc-fila">
          <button class="mc-boton mc-boton--chico" data-accion="foto-sugerida" data-id="${esc(sug.id)}">${ico('mas')}Añadir foto</button>
          <button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="sin-sugerencia" data-id="${esc(sug.id)}">Ahora no</button>
        </div>
      </section>` : ''}

      <div class="lista">${ordenados().map(filaMensaje).join('') || `<div class="mc-tarjeta vacio"><span class="vacio__marca">${ico('sello')}</span><p><b>Aquí verás cada mensaje</b></p><p class="mc-chico">Y si ${esc(p.nombre)} ya lo escuchó o respondió.</p></div>`}</div>
      <p class="solo-movil" style="text-align:center"><a class="entrada-salir" href="#/ajustes">Ajustes</a><a class="entrada-salir" href="ayuda.html">Ayuda</a><button class="entrada-salir" data-accion="salir">Salir</button></p>`;
  };

  // Lo principal a la vista: qué oyó y si respondió. Lo demás, bajo «Más».
  vistas.mensaje = (id) => {
    const m = E.mensajes.find((x) => x.id === id);
    if (!m) return `<div class="mc-tarjeta vacio">Ese mensaje ya no existe. <a href="#/inicio">Ver mensajes</a></div>`;
    const f = fam(m.de);
    const oidas = m.veces === 0 ? 'Aún no lo escucha' : m.veces === 1 ? 'Lo escuchó 1 vez' : `Lo escuchó ${m.veces} veces`;
    return `
      <a class="vista__volver" href="#/inicio">${ico('atras')}Mensajes</a>
      <section class="mc-tarjeta mc-mensaje" style="max-width:680px">
        <div class="mc-fila">
          ${retrato(f, 'mc-retrato--anillo')}
          <div class="mc-crece"><div class="mc-persona__nombre">${esc(f?.nombre)}</div><div class="mc-persona__lazo">${esc(cuando(m.cuando))} · ${oidas}</div></div>
          ${chipEstado(m)}
        </div>
        <div class="mc-contexto" id="contexto"><p>${esc(m.contexto)}</p></div>
        <p>«${esc(m.texto || 'Nota de voz')}»</p>
        ${m.respuesta ? `<div class="respuesta">
          <p class="mc-rotulo">${esc(E.persona.nombre)} respondió · ${esc(cuando(m.respuesta.cuando))}</p>
          ${m.respuesta.texto
            ? `<p style="margin-top:6px">«${esc(m.respuesta.texto)}»</p>`
            : `<button class="mc-boton" data-accion="oir-audio" data-id="r-${esc(m.id)}" style="margin-top:var(--mc-2)">${ico('oir')}Oír su respuesta</button>`}
        </div>` : ''}
        <details>
          <summary class="mc-chico" style="font-weight:800;cursor:pointer">Cómo se preparó</summary>
          <div class="mc-pila" style="margin-top:var(--mc-4)">
            ${listaAgentes(m.pasos)}
            <div class="mc-fila mc-fila--envuelve">
              ${m.audio ? `<button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="oir-audio" data-id="${esc(m.id)}">${ico('oir')}Oír la nota</button>` : ''}
              ${m.voz ? `<button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="oir-audio" data-id="c-${esc(m.id)}">${ico('oir')}Oír el contexto</button>` : ''}
              ${admin() ? `<button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="editar-contexto" data-id="${esc(m.id)}">${ico('lapiz')}Corregir</button>` : ''}
            </div>
          </div>
        </details>
      </section>`;
  };

  /* Enviar: 1 quién y qué · 2 se prepara · 3 revisar y enviar */
  let borrador = null;
  const pasosEnviar = (n) => `<div class="enviar__pasos"><ol class="mc-pasos" aria-label="Paso ${n} de 3">${[1, 2, 3].map((i) => `<li ${i === n ? 'aria-current="step"' : ''} class="${i < n ? 'es-hecho' : ''}">${i}</li>`).join('')}</ol></div>`;

  let nota = null; // { blob, seg } cuando ya hay una nota grabada
  let sonando = null; // lo que suena en la revisión, para poder callarlo
  vistas.enviar = () => {
    if (borrador?.paso === 2) return vistaPreparando();
    if (borrador?.paso === 3) return borrador.estado === 'detenido' ? vistaDetenido() : vistaRevisar();
    const cuerpo = grabando === 'nota'
      ? `${onda}<p class="mc-texto-2" style="text-align:center">Te escucho.</p>
         <button class="mc-boton mc-boton--grande mc-boton--ancho" data-accion="nota-lista">${ico('listo')}Ya terminé</button>`
      : nota
        ? `<p style="text-align:center;font-weight:800">Tu nota de voz · ${dur(nota.seg)}</p>
           <button class="mc-boton mc-boton--grande mc-boton--ancho" data-accion="nota-enviar">Preparar mensaje</button>
           <button class="mc-boton mc-boton--linea mc-boton--ancho" data-accion="nota-grabar">${ico('otra')}Grabar otra vez</button>`
        : `<button class="mc-boton mc-boton--grande mc-boton--ancho" data-accion="nota-grabar">${ico('mic')}Grabar mensaje</button>
           <details>
             <summary class="mc-chico" style="font-weight:800;cursor:pointer">Prefiero escribirlo</summary>
             <form class="mc-pila" data-form="enviar" style="margin-top:var(--mc-3)">
               <div class="mc-campo"><label for="texto" class="mc-oculto">Tu mensaje</label><textarea id="texto" name="texto" rows="3" required placeholder="Hola, mami, ¿cómo estás?"></textarea></div>
               <button class="mc-boton mc-boton--suave">Preparar mensaje</button>
             </form>
           </details>`;
    return `
      <div class="enviar">
        ${pasosEnviar(1)}
        <section class="mc-tarjeta mc-tarjeta--alta mc-pila">
          <h1 class="mc-subtitulo">Mensaje para ${esc(E.persona.nombre)}</h1>
          ${cuerpo}
        </section>
      </div>`;
  };

  // Cuidado detuvo el mensaje: no se envía y se le dice por qué a quien lo mandó.
  function vistaDetenido() {
    return `<div class="enviar">${pasosEnviar(3)}
      <section class="mc-tarjeta mc-tarjeta--alta mc-pila">
        <h1 class="mc-subtitulo">Este mensaje no se envió</h1>
        <div class="mc-aviso" style="background:var(--mc-veto-fondo);color:var(--mc-veto);box-shadow:none">${ico('escudo')}<span>${esc(borrador.motivo_alerta || 'Toca algo que la familia pidió no mencionar.')}</span></div>
        <button class="mc-boton mc-boton--grande mc-boton--ancho" data-accion="otro-mensaje">${ico('mic')}Grabar otro</button>
      </section></div>`;
  }

  function vistaPreparando() {
    return `<div class="enviar">${pasosEnviar(2)}
      <section class="mc-tarjeta mc-tarjeta--alta mc-pila">
        <h1 class="mc-subtitulo">Preparando tu mensaje</h1>
        ${listaAgentes(borrador.pasos, true)}
      </section></div>`;
  }

  function vistaRevisar() {
    return `<div class="enviar">${pasosEnviar(3)}
      <form class="mc-tarjeta mc-tarjeta--alta mc-pila" data-form="confirmar">
        <h1 class="mc-subtitulo">Así lo oirá ${esc(E.persona.nombre)}</h1>
        ${borrador.voz ? `<button type="button" class="mc-boton mc-boton--suave" data-accion="oir-todo">${ico('oir')}Oír cómo suena</button>` : ''}
        ${borrador.alerta ? `<div class="mc-aviso" style="background:var(--mc-veto-fondo);color:var(--mc-veto);box-shadow:none">${ico('escudo')}<span>${esc(borrador.motivo_alerta || 'Revisa el mensaje antes de enviarlo.')}</span></div>` : ''}
        <div class="mc-campo">
          <label for="ctx">Primero</label>
          <textarea id="ctx" name="contexto" rows="2" required>${esc(borrador.contexto)}</textarea>
        </div>
        ${borrador.audio
          ? `<div class="mc-campo"><label for="dice">Luego, tu nota de voz</label><textarea id="dice" name="texto" rows="3">${esc(borrador.texto)}</textarea></div>`
          : `<div><p class="mc-rotulo">Luego, tu mensaje</p><p style="margin-top:6px">«${esc(borrador.texto)}»</p></div>`}
        ${borrador.imagen ? `<div class="recuerdo-foto">
          <img src="${esc(borrador.imagen.foto)}" alt="">
          <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="con_foto" checked style="width:22px;height:22px;accent-color:var(--mc-coral-600)"><span><b>Mostrar esta foto</b><br><span class="mc-chico mc-texto-2">${esc(borrador.imagen.titulo)}</span></span></label>
        </div>` : ''}
        <div class="mc-fila mc-fila--envuelve">
          <button class="mc-boton mc-boton--grande mc-crece">Enviar</button>
          <button type="button" class="mc-boton mc-boton--linea" data-accion="descartar">Descartar</button>
        </div>
      </form></div>`;
  }

  // Una fila por persona: tocar el lápiz la edita, «QR» le da su entrada.
  vistas.expediente = () => {
    const p = E.persona;
    const datosDe = [p.apodo && `Le dicen ${p.apodo}`, p.nacio && `nació en ${p.nacio}`, p.vive && `vive en ${p.vive}`].filter(Boolean).join(', ');
    return `
      <header class="vista__cabeza"><h1 class="mc-titulo">Expediente</h1></header>

      <section class="mc-tarjeta ficha">
        <span class="mc-retrato mc-retrato--lila mc-retrato--grande" aria-hidden="true">${inicial(p.nombre)}</span>
        <div class="mc-crece">
          <h2 class="mc-subtitulo">${esc(p.nombre)}</h2>
          ${datosDe ? `<p class="mc-texto-2">${esc(datosDe)}.</p>` : ''}
        </div>
        <button class="mc-boton mc-boton--chico" data-accion="su-pantalla">Su pantalla</button>
        <button class="icono-boton" data-accion="editar-persona" aria-label="Editar a ${esc(p.nombre)}">${ico('lapiz')}</button>
      </section>

      <section>
        <div class="vista__cabeza" style="margin-bottom:var(--mc-3)">
          <h2 class="mc-encabezado">Familia</h2>
          <div class="mc-fila">
            <button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="nuevo-familiar">${ico('mas')}Agregar</button>
            <button class="mc-boton mc-boton--chico" data-accion="invitar">Invitar</button>
          </div>
        </div>
        <div class="lista">${E.familia.map((f) => `
          <div class="mc-persona">
            ${retrato(f)}
            <div class="mc-crece">
              <div class="mc-persona__nombre">${esc(f.nombre)}</div>
              <div class="mc-persona__lazo">${esc(f.lazo.charAt(0).toUpperCase() + f.lazo.slice(1))}${f.datos.length ? ` · ${esc(f.datos.join(' · '))}` : ''}</div>
            </div>
            ${f.vetado ? '<span class="mc-chip mc-chip--veto">No se menciona</span>' : ''}
            ${!f.vetado && (E.conCuenta || []).includes(f.id) ? '<span class="mc-chip mc-chip--ok">Ya entró</span>' : ''}
            <button class="icono-boton" data-accion="editar-familiar" data-id="${esc(f.id)}" aria-label="Editar a ${esc(f.nombre)}">${ico('lapiz')}</button>
          </div>`).join('')}</div>
      </section>

      <div class="dos">
        <section class="mc-tarjeta">
          <div class="vista__cabeza" style="margin-bottom:var(--mc-4)">
            <h2 class="mc-encabezado">Recuerdos</h2>
            <div class="mc-fila">
              ${admin() ? `<label class="mc-boton mc-boton--chico mc-boton--linea" style="cursor:pointer">Traer fotos<input type="file" accept=".json,application/json" data-accion-cambio="traer-fotos" hidden></label>` : ''}
              <button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="nueva-anecdota">${ico('mas')}Agregar</button>
            </div>
          </div>
          ${E.anecdotas.map((a) => `<article class="anecdota">
            <div class="mc-crece">
              <h3 style="font-weight:800">${esc(a.titulo)}</h3>
              <p class="mc-texto-2 mc-chico" style="margin-top:4px">${esc(a.texto)}</p>
            </div>
            ${a.foto ? `<img class="anecdota__foto" src="${esc(a.foto)}" alt="Foto de ${esc(a.titulo)}">`
              : `<button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="foto-recuerdo" data-id="${esc(a.id)}">${ico('mas')}Foto</button>`}
            <button class="icono-boton" data-accion="editar-anecdota" data-id="${esc(a.id)}" aria-label="Editar: ${esc(a.titulo)}">${ico('lapiz')}</button>
          </article>`).join('') || '<p class="mc-texto-2">Aún no hay recuerdos. Agrega uno o cuéntalo en la entrevista.</p>'}
        </section>

        <section class="mc-tarjeta mc-pila">
          <h2 class="mc-encabezado">No se menciona</h2>
          <div class="mc-pila mc-pila--junta">${E.vetos.map((v, i) => `<div class="veto-fila">${ico('escudo')}<span>${esc(v)}</span><button class="icono-boton" data-accion="editar-veto" data-i="${i}" aria-label="Editar: ${esc(v)}">${ico('lapiz')}</button><button class="icono-boton" data-accion="quitar-veto" data-i="${i}" aria-label="Quitar: ${esc(v)}">${ico('quitar')}</button></div>`).join('')}</div>
          <form class="en-linea" data-form="veto">
            <div class="mc-campo"><label for="veto" class="mc-oculto">Agregar un tema</label><input id="veto" name="veto" required placeholder="Agregar un tema"></div>
            <button class="mc-boton mc-boton--suave" aria-label="Agregar tema">${ico('mas')}</button>
          </form>
        </section>
      </div>

      <p style="text-align:center"><a class="entrada-salir" href="#/entrevista">${E.entrevista?.faltan ? `Contestar preguntas (${E.entrevista.faltan})` : E.entrevista?.hechas ? 'Retomar la entrevista' : 'Platicar para completar'}</a><button class="entrada-salir" data-accion="ia">Conectar otra IA</button><button class="entrada-salir" data-accion="deska">Abrir en Deska</button></p>

      ${E.demo ? `<p class="mc-mini mc-texto-2" style="text-align:center">Familia de ejemplo, ficticia. <button data-accion="restaurar" style="border:0;background:none;font:inherit;font-weight:800;color:var(--mc-coral-700);cursor:pointer;text-decoration:underline">Restaurar</button></p>` : ''}`;
  };

  // Un diálogo para las dos cosas que se comparten: el código de la familia
  // y la pantalla de la persona.
  /* Memoria abierta: el expediente para otra IA, con una llave que sólo lee. */
  let conexion = null; // la última conexión mostrada, para bajar el expediente con su llave de lectura
  function dialogoIA(c) {
    conexion = c;
    const fila = (rotulo, valor) => `<div class="mc-campo"><label>${rotulo}</label><input readonly value="${esc(valor)}" onfocus="this.select()"></div>`;
    abrir(`<div class="mc-pila">
      <h2 class="mc-subtitulo">Conectar otra IA</h2>
      <p class="mc-texto-2">Con esta llave, otro asistente puede leer el expediente de ${esc(E.persona.nombre)}. No puede cambiar nada ni ver mensajes. Lo que no se menciona le llega como aviso, sin detalle.</p>
      ${c.llave
        ? `${fila('Llave de lectura', c.llave)}${fila('Dirección MCP', c.mcp)}${fila('Markdown', c.markdown)}
           <div class="mc-fila" style="justify-content:space-between;flex-wrap:wrap">
             <button class="mc-boton mc-boton--linea" data-accion="ia-quitar">Quitar la llave</button>
             <button class="mc-boton mc-boton--linea" data-accion="ia-bajar">Descargar el archivo</button>
             <button class="mc-boton" data-accion="cerrar">Listo</button>
           </div>`
        : `<div class="mc-fila" style="justify-content:flex-end"><button class="mc-boton mc-boton--linea" data-accion="cerrar">Cerrar</button><button class="mc-boton" data-accion="ia-crear">Crear llave</button></div>`}
    </div>`);
  }
  const conexionIA = async (metodo) => {
    try { dialogoIA(await api.json(metodo, 'memoria/llave')); } catch (e) { aviso(e.message); }
  };

  /* Foto de un recuerdo: se abre un QR; en el teléfono se toma o se elige.
     El diálogo se cierra solo cuando la foto llega. */
  async function pedirFoto(para, titulo, llego) {
    let r;
    try { r = await api.json('POST', 'fotos/ficha', para); } catch (e) { aviso(e.message); return; }
    const qr = URL.createObjectURL(new Blob([r.qr], { type: 'image/svg+xml' }));
    abrir(`<div class="mc-pila" style="text-align:center" id="espera-foto">
      <h2 class="mc-subtitulo">Foto de «${esc(titulo)}»</h2>
      <p class="mc-texto-2">Escanea el código con tu teléfono para tomar la foto o elegirla.</p>
      <img src="${qr}" alt="Código QR" style="width:min(240px,66vw);margin:0 auto;border-radius:var(--mc-r-chico);background:#fff;padding:8px">
      <a class="mc-chico" href="${esc(r.url)}" target="_blank" rel="noopener" style="color:var(--mc-coral-700);font-weight:800">Elegirla en este aparato</a>
      <div class="mc-fila" style="justify-content:center"><button class="mc-boton mc-boton--linea" data-accion="cerrar">Cerrar</button></div>
    </div>`);
    const mirar = async () => {
      if (!$('#dialogo').open || !$('#espera-foto')) return;
      try {
        const nuevo = await api.json('GET', 'estado');
        if (llego(nuevo)) {
          recibir(nuevo);
          $('#dialogo').close();
          pintar();
          aviso('Foto guardada.');
          return;
        }
      } catch { /* se intenta otra vez */ }
      setTimeout(mirar, 2000);
    };
    setTimeout(mirar, 2000);
  }

  async function compartir(que) {
    try {
      invitacion ??= await api.json('GET', 'invitacion');
      const imagen = URL.createObjectURL(await (await api.pedir('GET', `qr/${que}`)).blob());
      const p = esc(E.persona.nombre);
      const esCodigo = que === 'codigo';
      abrir(`<div class="mc-pila" style="text-align:center">
        <h2 class="mc-subtitulo">${esCodigo ? 'Invita a tu familia' : `La pantalla de ${p}`}</h2>
        ${esCodigo ? `<p class="mc-titulo" style="letter-spacing:0.14em;margin:0">${esc(invitacion.codigo)}</p>` : `<p class="mc-texto-2">Ábrela en su tableta o teléfono y déjala ahí.</p>`}
        <img src="${imagen}" alt="Código QR" style="width:min(240px,66vw);margin:0 auto;border-radius:var(--mc-r-chico);background:#fff;padding:8px">
        ${esCodigo ? '' : `<a class="mc-chico" href="${esc(invitacion.pantalla)}" target="_blank" rel="noopener" style="color:var(--mc-coral-700);font-weight:800">Abrir en este aparato</a>`}
        <div class="mc-fila" style="justify-content:center"><button class="mc-boton mc-boton--linea" data-accion="cerrar">Cerrar</button><button class="mc-boton" data-accion="copiar-enlace" data-que="${que}">${ico('copiar')}Copiar enlace</button></div>
      </div>`);
    } catch (e) { aviso(e.message); }
  }

  /* Entrevista: una conversación. La pregunta se dice en voz (ya grabada),
     el micrófono se abre solo, y al callar la respuesta se anota y sigue la
     siguiente. Todo lo dicho queda arriba, con su botón de corregir. */
  let ent = null;
  let charla = false; // la conversación corre sola hasta que se pausa
  let fase = '';      // 'pregunta' | 'oyendo' | 'anotando'
  let corrige = null; // id de la pregunta que se está corrigiendo
  let vozPregunta = null;
  let verHistorial = false;
  // El círculo del centro dibuja el espectro de lo que suena: la pregunta o
  // la voz de quien contesta. `espectro` es el analizador de eso mismo.
  let espectro = null;
  let ctxAudio = null;
  let orbeVivo = false;
  function audioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctxAudio = ctxAudio || new Ctx();
    if (ctxAudio.state === 'suspended') ctxAudio.resume().catch(() => {});
    return ctxAudio;
  }
  // Timbre corto: sube cuando empieza a escuchar, baja cuando deja de escuchar.
  // Se hace con dos notas, sin archivos; así se sabe sin mirar la pantalla.
  function timbre(sube) {
    const ctx = audioCtx();
    if (!ctx) return;
    (sube ? [587, 880] : [880, 587]).forEach((nota, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.11;
      o.type = 'sine';
      o.frequency.value = nota;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.18);
    });
  }
  // El anillo de voz: varias líneas cerradas que ondulan con lo que se oye
  // (la pregunta o el micrófono). Sobre fondo oscuro las líneas se suman y brillan.
  let nivel = 0;
  let tinta = null;
  function animarOrbe() {
    const c = $('#orbe');
    if (!c) { orbeVivo = false; return; }
    const lado = c.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(lado * dpr)) { c.width = c.height = Math.round(lado * dpr); }
    const g = c.getContext('2d');
    if (!tinta) { const e = getComputedStyle(document.documentElement); tinta = ['--mc-coral-300', '--mc-coral-500', '--mc-coral-600'].map((k) => e.getPropertyValue(k).trim()); }
    const oscuro = c.dataset.fondo !== 'claro';
    let datos = null, fuerza = 0;
    if (espectro) {
      datos = new Uint8Array(espectro.frequencyBinCount);
      espectro.getByteFrequencyData(datos);
      for (let i = 2; i < 40; i++) fuerza += datos[i];
      fuerza /= 38 * 255;
    } else if (c.dataset.estado === 'anotando') fuerza = 0.18 + 0.12 * Math.sin(performance.now() / 260);
    nivel += (fuerza - nivel) * 0.25;
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = quieto ? 0 : performance.now() / 1000;
    const R = c.width * 0.36, alto = c.width * (0.026 + nivel * 0.12), medio = c.width / 2, LINEAS = 22;
    g.clearRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = oscuro ? 'lighter' : 'source-over';
    g.shadowColor = tinta[1];
    // El halo se pinta sólo en dos líneas gruesas: el brillo en las 22 era lo que frenaba el dibujo.
    for (let k = -2; k < LINEAS; k++) {
      const halo = k < 0, d = (halo ? (k + 2) * 11 : k) / LINEAS;
      g.lineWidth = dpr * (halo ? 7 : oscuro ? 1.2 : 1);
      g.shadowBlur = halo && oscuro ? 18 * dpr : 0;
      if (halo && !oscuro) continue;
      g.strokeStyle = tinta[oscuro ? (k % 3 === 0 ? 0 : 1) : 2];
      g.globalAlpha = halo ? 0.2 + nivel * 0.2 : oscuro ? 0.3 + nivel * 0.3 : 0.22;
      g.beginPath();
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        // La voz deforma el anillo por zonas: cada ángulo toma una frecuencia, espejeada.
        const voz = datos ? datos[3 + Math.round(Math.abs(Math.sin(a / 2 + d)) * 30)] / 255 : 0;
        const r = R + alto * (Math.sin(3 * a + t * 0.9 + d * 2.4) * 0.5 + Math.sin(5 * a - t * 0.7 + d * 4) * 0.3 + Math.sin(2 * a + t * 0.4 - d * 3) * 0.35)
          + voz * c.width * 0.05 * Math.sin(7 * a + d * 6 + t);
        const x = medio + Math.cos(a) * r, y = medio + Math.sin(a) * r;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
      g.stroke();
    }
    g.globalAlpha = 1;
    requestAnimationFrame(animarOrbe);
  }
  async function entrevistar(metodo, ruta, cuerpo) {
    try {
      const r = await api.json(metodo, ruta, cuerpo);
      if (r.estado) recibir(r.estado);
      ent = r;
    } catch (e) { aviso(e.message); charla = false; }
    fase = '';
    pintar();
    if (charla) conversar();
  }
  function callarPregunta() {
    vozPregunta?.pause();
    vozPregunta = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  function pausarCharla() {
    charla = false;
    fase = '';
    callarPregunta();
    soltarMicrofono();
  }
  async function decirPregunta(q, sigue = () => charla && ent?.pregunta?.id === q.id) {
    // Una sola voz en toda la plática: si el servidor tiene voz, se espera a
    // que la pregunta esté grabada en vez de decirla con la voz del aparato.
    let blob = null;
    for (let i = 0; q.voz && !blob && i < 30 && sigue(); i++) {
      try { blob = await (await api.pedir('GET', `entrevista/voz/${q.voz}`)).blob(); }
      catch { await new Promise((ok) => setTimeout(ok, 1000)); }
    }
    if (!sigue()) return false;
    await new Promise((ok) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        vozPregunta = new Audio(url);
        const c = audioCtx();
        if (c) {
          const an = c.createAnalyser();
          an.fftSize = 256;
          c.createMediaElementSource(vozPregunta).connect(an);
          an.connect(c.destination);
          espectro = an;
        }
        vozPregunta.onended = vozPregunta.onerror = vozPregunta.onpause = () => { URL.revokeObjectURL(url); espectro = null; ok(); };
        vozPregunta.play().catch(ok);
      } else if (!q.voz && 'speechSynthesis' in window) {
        // Sin voz en el servidor, la pregunta la dice el aparato.
        const u = new SpeechSynthesisUtterance(q.texto);
        u.lang = 'es-MX';
        u.onend = u.onerror = () => ok();
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
        setTimeout(ok, 12000); // hay navegadores que nunca avisan que terminaron
      } else ok();
    });
    vozPregunta = null;
    return sigue();
  }
  // Avisa cuando quien habla se calla: `hablo` dice si llegó a decir algo.
  function alCallar(flujo, listo) {
    const ctx = audioCtx();
    if (!ctx) return () => {};
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    const fuente = ctx.createMediaStreamSource(flujo);
    fuente.connect(an);
    const dibujo = ctx.createAnalyser(); // el del círculo, con menos detalle
    dibujo.fftSize = 256;
    fuente.connect(dibujo);
    espectro = dibujo;
    const muestra = new Float32Array(an.fftSize);
    const inicio = Date.now();
    let piso = 0.01, hablo = false, ultima = 0, sono = false;
    timbre(true);
    const parar = () => {
      clearInterval(reloj); fuente.disconnect(); if (espectro === dibujo) espectro = null;
      if (!sono) { sono = true; timbre(false); }
    };
    const reloj = setInterval(() => {
      an.getFloatTimeDomainData(muestra);
      const fuerza = Math.sqrt(muestra.reduce((t, x) => t + x * x, 0) / muestra.length);
      const ya = Date.now();
      if (ya - inicio < 500) return; // el timbre de inicio no cuenta como voz
      if (!hablo) piso = Math.min(0.05, piso * 0.9 + fuerza * 0.1); // el ruido del cuarto
      // Quien recuerda un nombre o una fecha se queda callado un rato: se esperan
      // 4 segundos de silencio, y una voz bajita también cuenta como voz.
      if (fuerza > Math.max(0.012, piso * 2.5)) { hablo = true; ultima = ya; }
      else if (hablo && ya - ultima > 4000) { parar(); listo(true); }
      else if (!hablo && ya - inicio > 20000) { parar(); listo(false); }
    }, 100);
    return parar;
  }
  async function conversar() {
    const q = ent?.pregunta;
    // Antes de seguir se pide la foto de lo recién anotado; la plática se
    // reanuda sola cuando la foto llega o se deja para después.
    if (ent?.foto && !corrige) { fase = ''; pintar(); return; }
    if (!q && !corrige && ent?.cierre) {
      // Se acabaron las preguntas: se despide con la misma voz.
      fase = 'pregunta';
      pintar();
      await decirPregunta(ent.cierre, () => charla && !ent?.pregunta);
    }
    if (!q || corrige) { pausarCharla(); pintar(); return; }
    fase = 'pregunta';
    pintar();
    if (!(await decirPregunta(q))) return;
    await grabar('entrevista');
    if (grabando !== 'entrevista') { pausarCharla(); pintar(); return; }
    fase = 'oyendo';
    pintar();
    equipo.oido = alCallar(equipo.flujo, (hablo) => {
      if (grabando !== 'entrevista') return;
      if (hablo) acciones['entrevista-lista']();
      else { pausarCharla(); pintar(); }
    });
  }
  vistas.entrevista = () => {
    if (!ent) { entrevistar('GET', 'entrevista'); return '<div class="charla"><p class="charla__estado">Un momento…</p></div>'; }
    if (!orbeVivo) { orbeVivo = true; requestAnimationFrame(animarOrbe); }
    const q = ent.pregunta;
    const oyendo = grabando === 'entrevista';
    const pf = !corrige && !verHistorial && !oyendo ? ent.foto : null;
    if (pf) {
      // La foto se pide en caliente, cuando se acaba de hablar de esa persona
      // o de ese recuerdo: la cámara del teléfono se abre con un toque.
      const mia = pf.tipo === 'familiar' && pf.id === E.yo;
      const pregunta = mia ? '¿Te tomas una foto ahora?' : pf.tipo === 'familiar' ? `¿Tienes una foto de ${pf.titulo}?` : pf.titulo ? `¿Tienes una foto de «${pf.titulo}»?` : '¿Tienes una foto de lo que me acabas de contar?';
      const nota = fase === 'anotando' ? 'Guardando la foto…'
        : pf.tipo === 'recuerdo' ? `${E.persona.nombre} la verá junto al mensaje que hable de esto.` : 'Puedes tomarla ahora o elegir una que ya tengas.';
      return `<div class="charla">
        <header class="charla__barra"><span></span><p class="mc-rotulo">Foto</p>
          <a class="charla__icono" href="#/expediente" data-accion="entrevista-salir" aria-label="Salir de la entrevista" title="Salir">${ico('quitar')}</a></header>
        <section class="charla__centro">
          <h1 class="charla__subtitulo charla__subtitulo--suelto">${esc(pregunta)}</h1>
          <p class="charla__estado" role="status">${esc(nota)}</p>
          ${fase === 'anotando' ? '' : `<div class="charla__botones">
            <label class="mc-boton mc-boton--grande charla__archivo">${ico('camara')}Tomar foto<input type="file" accept="image/*" capture="${mia ? 'user' : 'environment'}" data-accion-cambio="entrevista-foto"></label>
            <label class="mc-boton mc-boton--grande mc-boton--suave charla__archivo">${ico('fotos')}Elegir una<input type="file" accept="image/*" data-accion-cambio="entrevista-foto"></label>
          </div>
          <button class="charla__enlace charla__tenue" data-accion="entrevista-sin-foto">Ahora no</button>`}
        </section>
      </div>`;
    }
    const editor = (h) => `<form class="mc-pila charla__editor" data-form="entrevista-corregir">
        <input type="hidden" name="pregunta" value="${esc(h.pregunta.id)}">
        <div class="mc-campo"><label for="c-texto" class="mc-oculto">Tu respuesta</label><textarea id="c-texto" name="texto" rows="3" required>${esc(h.respuesta)}</textarea></div>
        <div class="mc-fila"><button class="mc-boton mc-boton--chico">Guardar</button><button type="button" class="mc-boton mc-boton--chico mc-boton--linea" data-accion="entrevista-no-corregir">Dejar como estaba</button></div>
      </form>`;
    const pasada = (h) => `<div class="charla__turno">
        <p class="charla__pregunta">${esc(h.pregunta.texto)}</p>
        ${corrige === h.pregunta.id ? editor(h)
          : `<div class="charla__respuesta">
               <p>${h.saltada ? '<span class="mc-texto-2">Sin contestar</span>' : `«${esc(h.respuesta)}»`}</p>
               ${h.anotado.map((x) => `<p class="charla__anotado">${ico('listo')}${esc(x)}</p>`).join('')}
               ${h.pasos.filter((x) => /corrigió|no encontró|no respondió|sin modelo/i.test(x)).map((x) => `<p class="mc-mini mc-texto-2">${esc(x)}</p>`).join('')}
               <button class="charla__corregir" data-accion="entrevista-corregir" data-id="${esc(h.pregunta.id)}">${h.saltada ? 'Contestar' : 'Corregir'}</button>
             </div>`}
      </div>`;
    // Pantalla completa y casi sin texto: la pregunta, un estado de dos palabras
    // y un botón. Mientras se contesta no hay nada más que leer. La flecha de
    // arriba regresa a la pregunta anterior para revisarla o corregirla.
    const ultima = ent.historial.at(-1);
    const volviendo = !!ultima && corrige === ultima.pregunta.id && !verHistorial;
    const quieta = q && !fase && !oyendo && !corrige;
    const estado = volviendo ? 'Tu respuesta anterior' : fase === 'anotando' ? 'Anotando…' : oyendo ? 'Te escucho' : '';
    return `<div class="charla ${fase || oyendo ? 'es-viva' : ''}">
      <header class="charla__barra">
        ${ultima && !volviendo && fase !== 'anotando' ? `<button class="charla__icono" data-accion="entrevista-corregir" data-id="${esc(ultima.pregunta.id)}" data-aqui="1" aria-label="Pregunta anterior" title="Pregunta anterior">${ico('atras')}</button>` : '<span></span>'}
        <p class="mc-rotulo">${!q ? '' : q.extra ? 'Repaso' : `Faltan ${ent.faltan}`}</p>
        <a class="charla__icono" href="#/expediente" data-accion="entrevista-salir" aria-label="Salir de la entrevista" title="Salir">${ico('quitar')}</a>
      </header>
      <section class="charla__centro">
        <div class="charla__anillo">
          <canvas class="orbe" id="orbe" data-estado="${fase === 'anotando' ? 'anotando' : ''}" aria-hidden="true"></canvas>
          <h1 class="charla__subtitulo">${esc(volviendo ? ultima.pregunta.texto : q ? q.texto : ent.cierre?.texto || 'Listo por ahora.')}</h1>
        </div>
        <p class="charla__estado" role="status">${estado}</p>
        ${volviendo ? editor(ultima) : `<div class="charla__botones">
          ${!q ? (fase === 'pregunta' ? '' : `<button class="mc-boton mc-boton--grande" data-accion="entrevista-retomar">${ico('mic')}Pregúntame más</button>`)
            : fase === 'anotando' || fase === 'pregunta' ? ''
            : oyendo ? `<button class="mc-boton mc-boton--grande" data-accion="entrevista-lista">${ico('listo')}Ya terminé</button>`
            : `<button class="mc-boton mc-boton--grande" data-accion="entrevista-platicar">${ico('mic')}${ent.historial.length ? 'Seguir' : 'Empezar'}</button>`}
        </div>`}
        ${q && (oyendo || fase === 'pregunta') ? '<button class="charla__enlace charla__tenue" data-accion="entrevista-pausa">Pausar</button>' : ''}
        ${quieta ? `<div class="charla__mas">
          <details class="charla__escribir">
            <summary>Escribir</summary>
            <form class="mc-pila" data-form="entrevista-texto" style="margin-top:var(--mc-3)">
              <div class="mc-campo"><label for="e-texto" class="mc-oculto">Tu respuesta</label><textarea id="e-texto" name="texto" rows="3" required></textarea></div>
              <button class="mc-boton mc-boton--suave">Anotar</button>
            </form>
          </details>
          <button class="charla__enlace charla__tenue" data-accion="entrevista-saltar">Saltar</button>
          ${ent.historial.length ? `<button class="charla__enlace charla__tenue" data-accion="entrevista-historial" aria-expanded="${verHistorial}">Respuestas (${ent.historial.length})</button>` : ''}
        </div>` : ''}
      </section>
      ${verHistorial ? `<section class="charla__historial" id="charla-historial" aria-label="Respuestas anteriores">
          <div class="mc-fila" style="justify-content:space-between"><h2 class="mc-t-medio">Respuestas anteriores</h2><button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="entrevista-historial">Cerrar</button></div>
          ${ent.historial.slice().reverse().map(pasada).join('')}</section>` : ''}
    </div>`;
  };
  function responderEntrevista(datos) {
    if (!datos.get('pregunta')) datos.append('pregunta', ent.pregunta.id);
    corrige = null;
    fase = 'anotando';
    pintar();
    entrevistar('POST', 'entrevista/respuesta', datos);
  }

  /* Cuidados: para quien cuida a la persona. Preguntas que Memoria contesta
     sólo con el expediente, y la lista de medicamentos. */
  let buscando = false;
  const SELLO = { sabe: ['ok', 'Está en el expediente'], no_sabe: ['espera', 'No está en el expediente'], vetado: ['espera', 'No se menciona'] };
  const consulta = (q, grande) => {
    const [tono, rotulo] = SELLO[q.estado] || SELLO.no_sabe;
    return `<article class="consulta ${grande ? 'consulta--grande' : ''}">
      <p class="consulta__pregunta">«${esc(q.pregunta)}»</p>
      <span class="mc-chip mc-chip--${tono}">${rotulo}</span>
      <p class="consulta__respuesta">${esc(q.respuesta)}</p>
      ${q.fuentes?.length ? `<p class="mc-mini mc-texto-2">Así lo escribió la familia en: ${esc(q.fuentes.join(', '))}</p>` : ''}
      ${grande && q.estado === 'no_sabe' && admin() ? '<a class="mc-boton mc-boton--chico mc-boton--suave" href="#/expediente">Agregarlo al expediente</a>' : ''}
    </article>`;
  };
  // Pensada para quien está a su lado con las manos ocupadas: arriba cómo va
  // el día, luego los nombres a un toque (sin tener que formular la pregunta),
  // la respuesta en grande y, al final, los medicamentos.
  vistas.cuidado = () => {
    const p = esc(E.persona.nombre);
    const consultas = [...(E.consultas || [])].reverse();
    const meds = E.medicamentos || [];
    const oyendo = grabando === 'pregunta';
    const hoy = new Date().toDateString();
    const delDia = E.mensajes.filter((m) => new Date(m.cuando).toDateString() === hoy && ESTADOS[m.estado]);
    const oidos = delDia.filter((m) => m.estado !== 'pendiente').length;
    const fecha = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
    const temas = [...E.familia.filter((f) => !f.vetado && f.id !== E.yo).map((f) => [f.nombre, `¿Quién es ${f.nombre}?`]),
      ...(E.anecdotas || []).slice(0, 4).map((a) => [a.titulo, a.titulo])];
    const zona = buscando
      ? '<p class="cuido__estado" role="status">Buscando en lo que escribió la familia…</p>'
      : oyendo
        ? `<p class="cuido__estado" role="status">Te escucho</p>
           <button class="mc-boton mc-boton--grande" data-accion="pregunta-lista">${ico('listo')}Ya terminé</button>`
        : `<div class="cuido__temas">${temas.map(([t, q]) => `<button class="cuido__tema" data-accion="pregunta-rapida" data-texto="${esc(q)}">${esc(t)}</button>`).join('')}</div>
           <form class="en-linea cuido__forma" data-form="pregunta">
             <div class="mc-campo"><label for="pregunta" class="mc-oculto">Lo que pregunta ${p}</label><input id="pregunta" name="texto" required placeholder="O escribe lo que pregunta"></div>
             <button class="mc-boton mc-boton--suave" aria-label="Buscar">${ico('listo')}</button>
           </form>
           <button class="mc-boton mc-boton--grande" data-accion="pregunta-grabar">${ico('mic')}Decirlo en voz alta</button>`;
    return `
      <header class="vista__cabeza"><div><h1 class="mc-titulo">Hoy con ${p}</h1><p class="mc-texto-2">${esc(fecha.charAt(0).toUpperCase() + fecha.slice(1))}</p></div></header>

      <div class="cuido">
        <div class="mc-pila">
          <p class="cuido__dia">${ico('sobre')}<span>${delDia.length ? `Hoy le llegaron <b>${delDia.length}</b> ${delDia.length === 1 ? 'mensaje' : 'mensajes'} y escuchó <b>${oidos}</b>.` : 'Hoy todavía no le llegan mensajes.'}</span></p>
          <section class="mc-tarjeta mc-tarjeta--alta mc-pila cuido__pregunta">
            <div><h2 class="mc-encabezado">Si ${p} pregunta por alguien o por algo</h2>
            <p class="mc-texto-2">Toca un nombre. La respuesta sale sólo de lo que escribió la familia.</p></div>
            ${zona}
          </section>
          ${consultas[0] ? consulta(consultas[0], true) : ''}
          ${consultas.length > 1 ? `<details><summary class="mc-chico" style="font-weight:800">Preguntas anteriores (${consultas.length - 1})</summary><div class="mc-pila" style="margin-top:var(--mc-3)">${consultas.slice(1, 8).map((q) => consulta(q)).join('')}</div></details>` : ''}
        </div>

        <section class="mc-tarjeta mc-pila">
          <div class="vista__cabeza">
            <h2 class="mc-encabezado">Medicamentos</h2>
            <button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="nuevo-medicamento">${ico('mas')}Agregar</button>
          </div>
          ${meds.map((m) => `<div class="medicina">
            <span class="mc-crece"><b>${esc(m.nombre)}</b>${m.dosis ? ` · ${esc(m.dosis)}` : ''}${m.cuando ? `<br><span class="mc-chico mc-texto-2">${esc(m.cuando)}${m.nota ? ` · ${esc(m.nota)}` : ''}</span>` : ''}</span>
            <button class="icono-boton" data-accion="quitar-medicamento" data-id="${esc(m.id)}" aria-label="Quitar ${esc(m.nombre)}">${ico('quitar')}</button>
          </div>`).join('') || '<p class="mc-texto-2">Aún no hay medicamentos anotados.</p>'}
          <p class="mc-mini mc-texto-2">Es la lista de la familia. No sustituye la indicación del médico.</p>
        </section>
      </div>`;
  };

  /* Ajustes: lo de este aparato (instalar, avisos) y de dónde viene Mi Contexto. */
  let instalador = null; // el navegador lo entrega cuando la página se puede instalar
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); instalador = ev; if (E && ruta().nombre === 'ajustes') pintar(); });
  window.addEventListener('appinstalled', () => { instalador = null; if (E) pintar(); });
  const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const conAvisos = () => E.avisos && 'Notification' in window && Notification.permission === 'granted';
  vistas.ajustes = () => {
    const p = esc(E.persona.nombre);
    const sinAvisos = !('Notification' in window) ? 'Este navegador no muestra avisos.'
      : Notification.permission === 'denied' ? 'Los avisos están bloqueados para este sitio. Se permiten desde los ajustes del navegador.' : '';
    return `
      <header class="vista__cabeza"><h1 class="mc-titulo">Ajustes</h1></header>
      <div class="mc-pila ajustes">
        <section class="mc-tarjeta mc-pila">
          <h2 class="mc-encabezado">${ico('bajar')} Tenerla a la mano</h2>
          ${instalada() ? '<p class="mc-texto-2">Mi Contexto ya está instalada en este aparato.</p>'
            : instalador ? `<p class="mc-texto-2">Se abre como una aplicación, con su icono, sin barra del navegador.</p>
               <button class="mc-boton" data-accion="instalar" style="align-self:flex-start">${ico('bajar')}Instalar Mi Contexto</button>`
              : '<p class="mc-texto-2">En el menú de tu navegador elige «Instalar» o «Agregar a pantalla de inicio». En iPhone: Compartir y luego «Agregar a inicio».</p>'}
        </section>

        <section class="mc-tarjeta mc-pila">
          <h2 class="mc-encabezado">${ico('campana')} Avisos</h2>
          <label class="mc-fila" style="cursor:pointer;align-items:flex-start"><input type="checkbox" data-accion-cambio="avisos" ${conAvisos() ? 'checked' : ''} ${sinAvisos ? 'disabled' : ''} style="width:22px;height:22px;flex:none;accent-color:var(--mc-coral-600)">
            <span><b>Avisarme cuando ${p} escuche o responda un mensaje</b><br><span class="mc-chico mc-texto-2">Llegan a este aparato mientras Mi Contexto esté abierta. Con la aplicación cerrada todavía no hay avisos.</span></span></label>
          ${sinAvisos ? `<p class="mc-chico mc-texto-2">${sinAvisos}</p>` : ''}
        </section>

        ${admin() ? `<section class="mc-tarjeta mc-pila">
          <h2 class="mc-encabezado">${ico('persona')} La pantalla de ${p}</h2>
          <p class="mc-texto-2">Letra grande, voz lenta, fotos y silencio de noche.</p>
          <button class="mc-boton mc-boton--suave" data-accion="editar-persona" style="align-self:flex-start">Cambiar</button>
        </section>` : ''}

        <section class="mc-tarjeta mc-pila">
          <h2 class="mc-encabezado">Tu cuenta</h2>
          <div class="mc-fila" style="flex-wrap:wrap"><a class="mc-boton mc-boton--suave" href="ayuda.html">Ayuda</a><button class="mc-boton mc-boton--linea" data-accion="salir">Salir</button></div>
        </section>

        <section class="mc-tarjeta acerca">
          <span class="acerca__logo">${ico('sello')}</span>
          <div class="mc-pila" style="gap:var(--mc-1)">
            <p><b>Mi Contexto</b></p>
            <p class="mc-chico mc-texto-2">Cada mensaje llega con su contexto.</p>
            <p class="mc-chico mc-texto-2">Hecho por <a href="https://frontera42.com" target="_blank" rel="noopener">Frontera42.com</a> · Creado en Deskathon 2026</p>
          </div>
        </section>
      </div>`;
  };

  async function preguntar(datos) {
    buscando = true;
    pintar();
    try { recibir((await api.json('POST', 'cuidado/pregunta', datos)).estado); } catch (e) { aviso(e.message); }
    buscando = false;
    pintar();
  }
  async function guardarMedicamentos(lista) {
    try { recibir(await api.json('PUT', 'cuidado/medicamentos', { medicamentos: lista })); } catch (e) { aviso(e.message); }
    pintar();
  }

  /* Bitácora: sólo hechos de los últimos 7 días, sin puntajes ni diagnósticos. */
  function semana() {
    const dias = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const delDia = E.mensajes.filter((m) => mismoDia(new Date(m.cuando), d));
      dias.push({
        d,
        hoy: i === 0,
        enviados: delDia.length,
        oidos: delDia.filter((m) => m.estado !== 'pendiente').length,
        respondidos: delDia.filter((m) => m.estado === 'respondio').length,
      });
    }
    const suma = (k) => dias.reduce((a, x) => a + x[k], 0);
    const respuestas = E.mensajes.filter((m) => m.respuesta && Date.now() - new Date(m.respuesta.cuando) < 7 * 864e5);
    const horas = respuestas.map((m) => new Date(m.respuesta.cuando).getHours());
    const manana = horas.filter((h) => h < 12).length;
    const franja = !horas.length ? '' : manana >= horas.length - manana ? 'por la mañana' : 'por la tarde';
    return { dias, enviados: suma('enviados'), oidos: suma('oidos'), respondidos: suma('respondidos'), franja };
  }

  function resumenTexto() {
    const s = semana(), p = E.persona;
    const f = (d) => d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
    const notas = E.notas.filter((n) => Date.now() - new Date(n.cuando) < 7 * 864e5);
    return [
      `Bitácora de ${p.nombre} — del ${f(s.dias[0].d)} al ${f(s.dias[6].d)}`,
      '',
      `Mensajes recibidos de su familia: ${s.enviados}`,
      `Mensajes que escuchó: ${s.oidos}`,
      `Mensajes que respondió con su voz: ${s.respondidos}`,
      s.franja ? `Respondió más ${s.franja}.` : '',
      '',
      'Notas de la familia:',
      ...(notas.length ? notas.map((n) => `- ${f(new Date(n.cuando))}: ${n.texto}`) : ['- Sin notas esta semana.']),
      '',
      'Este resumen sólo cuenta hechos registrados por la aplicación. No es una evaluación clínica.',
    ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
  }

  vistas.bitacora = () => {
    const s = semana();
    const tope = Math.max(1, ...s.dias.map((d) => d.enviados));
    return `
      <header class="vista__cabeza">
        <div><h1 class="mc-titulo">Bitácora</h1><p class="mc-texto-2">Los últimos 7 días.</p></div>
        <button class="mc-boton" data-accion="copiar-resumen">${ico('copiar')}Copiar para el médico</button>
      </header>

      <div class="mc-rejilla cifras">
        <div class="mc-tarjeta"><div class="mc-dato__numero">${s.enviados}</div><div class="mc-dato__que">mensajes recibidos</div></div>
        <div class="mc-tarjeta"><div class="mc-dato__numero">${s.oidos}</div><div class="mc-dato__que">mensajes escuchados</div></div>
        <div class="mc-tarjeta mc-tarjeta--coral"><div class="mc-dato__numero">${s.respondidos}</div><div class="mc-dato__que mc-texto-2">respuestas con su voz${s.franja ? `, más ${s.franja}` : ''}</div></div>
      </div>

      <section class="mc-tarjeta mc-pila">
        <div class="vista__cabeza"><h2 class="mc-encabezado">Día por día</h2>
          <div class="leyenda"><span><i></i>Recibidos</span><span><i class="oyo"></i>Escuchados</span></div></div>
        <div class="semana" role="img" aria-label="Mensajes recibidos y escuchados por día">${s.dias.map((d) => `
          <div class="semana__dia ${d.hoy ? 'es-hoy' : ''}" title="${d.enviados} recibidos, ${d.oidos} escuchados">
            <div class="semana__barras">
              <div class="semana__barra" style="height:${(d.enviados / tope) * 100}%"></div>
              <div class="semana__barra semana__barra--oyo" style="height:${(d.oidos / tope) * 100}%"></div>
            </div>
            <b>${d.hoy ? 'Hoy' : esc(d.d.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', ''))}</b>
          </div>`).join('')}</div>
      </section>

      <section class="mc-tarjeta mc-pila">
        <h2 class="mc-encabezado">Notas de la familia</h2>
        <form class="en-linea" data-form="nota">
          <div class="mc-campo"><label for="nota" class="mc-oculto">¿Cómo estuvo hoy?</label><input id="nota" name="nota" required placeholder="¿Cómo estuvo hoy?"></div>
          <button class="mc-boton mc-boton--suave" aria-label="Guardar nota">${ico('mas')}</button>
        </form>
        ${[...E.notas].sort((a, b) => b.cuando.localeCompare(a.cuando)).map((n) => `<div><p class="mc-rotulo">${esc(cuando(n.cuando))}</p><p>${esc(n.texto)}</p></div>`).join('')}
      </section>

      <details>
        <summary class="mc-chico" style="font-weight:800;cursor:pointer">Ver lo que se copia</summary>
        <pre class="resumen" style="margin-top:var(--mc-3)">${esc(resumenTexto())}</pre>
      </details>`;
  };

  /* ——— Diálogos ——— */
  const TONOS = [['', 'Coral'], ['mar', 'Azul'], ['hoja', 'Verde'], ['sol', 'Amarillo'], ['lila', 'Lila']];
  function abrir(html) {
    const d = $('#dialogo');
    d.innerHTML = html;
    d.showModal();
  }
  const pieDialogo = (texto) => `<div class="mc-fila" style="justify-content:flex-end"><button type="button" class="mc-boton mc-boton--linea" data-accion="cerrar">Cancelar</button><button class="mc-boton">${texto}</button></div>`;

  function dialogoFamiliar(id) {
    const f = id ? fam(id) : { nombre: '', lazo: '', datos: [], tono: '', vetado: false };
    abrir(`<form data-form="familiar" data-id="${esc(id || '')}">
      <h2 class="mc-subtitulo">${id ? `Editar a ${esc(f.nombre)}` : 'Agregar a alguien'}</h2>
      <div class="mc-campo"><label for="f-nombre">Nombre</label><input id="f-nombre" name="nombre" required value="${esc(f.nombre)}"></div>
      <div class="mc-campo"><label for="f-lazo">¿Qué es de ${esc(E.persona.nombre)}?</label><input id="f-lazo" name="lazo" required value="${esc(f.lazo)}" placeholder="hija, nieto, vecina…"></div>
      <div class="mc-campo"><label for="f-datos">Datos para dar contexto</label><textarea id="f-datos" name="datos" rows="3" placeholder="vive en Francia">${esc(f.datos.join('\n'))}</textarea><span class="mc-campo__ayuda">Uno por renglón, como se diría después del nombre: «vive en Francia».</span></div>
      <div class="mc-campo"><label for="f-foto">Foto</label><input id="f-foto" name="foto" type="file" accept="image/*"><span class="mc-campo__ayuda">Clara, de frente y sin recortar la cabeza. ${f.foto ? 'Ya tiene una; elige otra para cambiarla.' : 'Sin foto se muestra su inicial.'}</span></div>
      <div class="mc-campo"><label for="f-tono">Color del retrato</label><select id="f-tono" name="tono">${TONOS.map(([v, t]) => `<option value="${v}" ${v === (f.tono || '') ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="cuida" ${f.cuida ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--mc-coral-600)"><span><b>Cuida a ${esc(E.persona.nombre)}</b><br><span class="mc-chico mc-texto-2">Verá «Cuidados»: preguntas y medicamentos.</span></span></label>
      <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="vetado" ${f.vetado ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--mc-veto)"><span><b>No se menciona</b><br><span class="mc-chico mc-texto-2">Ningún contexto hablará de esta persona.</span></span></label>
      ${id && id !== E.yo && !E.demo && (E.conCuenta || []).includes(id) ? `<button type="button" class="entrada-salir" style="align-self:flex-start;padding-left:0" data-accion="enlace-clave" data-id="${esc(id)}">Olvidó su contraseña: copiar enlace para cambiarla</button>` : ''}
      ${pieDialogo('Guardar')}
    </form>`);
  }

  function dialogoPersona() {
    const p = E.persona;
    abrir(`<form data-form="persona">
      <h2 class="mc-subtitulo">Sobre ${esc(p.nombre)}</h2>
      <div class="mc-campo"><label for="p-nombre">Nombre</label><input id="p-nombre" name="nombre" required value="${esc(p.nombre)}"></div>
      <div class="mc-campo"><label for="p-apodo">¿Cómo le dicen en casa?</label><input id="p-apodo" name="apodo" value="${esc(p.apodo)}"></div>
      <div class="mc-campo"><label for="p-nacio">¿Dónde nació?</label><input id="p-nacio" name="nacio" value="${esc(p.nacio)}"></div>
      <div class="mc-campo"><label for="p-anio">¿En qué año?</label><input id="p-anio" name="anio" inputmode="numeric" value="${esc(p.anio)}"></div>
      <div class="mc-campo"><label for="p-vive">¿Dónde vive?</label><input id="p-vive" name="vive" value="${esc(p.vive)}"></div>
      <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="autoOir" ${E.ajustes.autoOir ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--mc-coral-600)"><span><b>Que los mensajes suenen solos al llegar</b><br><span class="mc-chico mc-texto-2">Apagado, ${esc(p.nombre)} toca «Oír mensaje». Es lo recomendado.</span></span></label>
      <h3 class="mc-encabezado" style="margin-top:var(--mc-3)">Su pantalla</h3>
      <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="letraGrande" ${E.ajustes.letraGrande ? 'checked' : ''} style="width:22px;height:22px;flex:none;accent-color:var(--mc-coral-600)"><span><b>Letra más grande</b><br><span class="mc-chico mc-texto-2">Para leer sin esfuerzo.</span></span></label>
      <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="vozLenta" ${E.ajustes.vozLenta ? 'checked' : ''} style="width:22px;height:22px;flex:none;accent-color:var(--mc-coral-600)"><span><b>Voz más despacio</b><br><span class="mc-chico mc-texto-2">El contexto se dice más lento. Tu voz no cambia.</span></span></label>
      <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="fotos" ${E.ajustes.fotos !== false ? 'checked' : ''} style="width:22px;height:22px;flex:none;accent-color:var(--mc-coral-600)"><span><b>Mostrar fotos de recuerdos</b><br><span class="mc-chico mc-texto-2">La foto del recuerdo del que habla el mensaje.</span></span></label>
      <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="silencioNoche" ${E.ajustes.silencioNoche ? 'checked' : ''} style="width:22px;height:22px;flex:none;accent-color:var(--mc-coral-600)"><span><b>De noche no suenan solos</b><br><span class="mc-chico mc-texto-2">De 9 p.m. a 8 a.m. los mensajes llegan en silencio.</span></span></label>
      ${pieDialogo('Guardar')}
    </form>`);
  }

  function dialogoAnecdota(id) {
    const a = id ? E.anecdotas.find((x) => x.id === id) : null;
    const epocas = ['Infancia', 'Juventud', 'Vida adulta', 'Reciente'];
    // Una época que anotó la entrevista con otras palabras no se pierde al editar.
    if (a?.epoca && !epocas.includes(a.epoca)) epocas.push(a.epoca);
    abrir(`<form data-form="anecdota" data-id="${esc(id || '')}">
      <h2 class="mc-subtitulo">${a ? 'Editar recuerdo' : 'Nuevo recuerdo'}</h2>
      <div class="mc-campo"><label for="a-titulo">Título</label><input id="a-titulo" name="titulo" required maxlength="80" placeholder="El taller de barro" value="${esc(a?.titulo || '')}"></div>
      <div class="mc-campo"><label for="a-epoca">Época</label><select id="a-epoca" name="epoca">${epocas.map((e) => `<option${e === a?.epoca ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></div>
      <div class="mc-campo"><label for="a-texto">Cuéntalo en dos o tres frases</label><textarea id="a-texto" name="texto" rows="4" required maxlength="600">${esc(a?.texto || '')}</textarea></div>
      ${a?.foto ? `<div class="mc-fila"><img class="anecdota__foto" src="${esc(a.foto)}" alt="Foto de ${esc(a.titulo)}"><label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="sin_foto" style="width:22px;height:22px;flex:none;accent-color:var(--mc-coral-600)"><span>Quitar esta foto</span></label></div>` : ''}
      ${a ? `<div><button type="button" class="mc-boton mc-boton--chico mc-boton--linea" data-accion="quitar-anecdota" data-id="${esc(a.id)}">${ico('quitar')}Quitar este recuerdo</button></div>` : ''}
      ${pieDialogo('Guardar')}
    </form>`);
  }

  function dialogoVeto(i) {
    abrir(`<form data-form="veto-editado" data-i="${i}">
      <h2 class="mc-subtitulo">Editar tema</h2>
      <div class="mc-campo"><label for="v-tema">Tema que no se menciona</label><input id="v-tema" name="veto" required maxlength="120" value="${esc(E.vetos[i] || '')}"><span class="mc-campo__ayuda">Ningún contexto hablará de esto, y un mensaje que lo toque se detiene.</span></div>
      ${pieDialogo('Guardar')}
    </form>`);
  }

  function dialogoContexto(id) {
    const m = E.mensajes.find((x) => x.id === id);
    abrir(`<form data-form="contexto" data-id="${esc(id)}">
      <h2 class="mc-subtitulo">Corregir contexto</h2>
      <div class="mc-campo"><label for="c-ctx">Lo que ${esc(E.persona.nombre)} ve primero</label><textarea id="c-ctx" name="contexto" rows="3" required>${esc(m.contexto)}</textarea><span class="mc-campo__ayuda">Frases cortas: primero quién le habla y qué es de ella o de él. Sólo lo que sea cierto.</span></div>
      ${pieDialogo('Guardar')}
    </form>`);
  }

  /* ——— Acciones ——— */
  const acciones = {
    cerrar: () => $('#dialogo').close(),
    'nuevo-familiar': () => dialogoFamiliar(),
    'editar-familiar': (b) => dialogoFamiliar(b.dataset.id),
    'editar-persona': () => dialogoPersona(),
    'nueva-anecdota': () => dialogoAnecdota(),
    // Fotos que un agente ordenó en Deska y la familia ya nombró ahí. Aquí sólo
    // se ponen en su lugar: el retrato de alguien o la foto de un recuerdo.
    'traer-fotos': async (entrada) => {
      const archivo = entrada.files[0];
      entrada.value = '';
      if (!archivo) return;
      let d = null;
      try { d = JSON.parse(await archivo.text()); } catch { /* se avisa abajo */ }
      if (d?.formato !== 'mi-contexto/fotos/1' || !Array.isArray(d.fotos)) { aviso('Ese archivo no trae fotos de Mi Contexto.'); return; }
      const llano = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
      const vetado = (t) => E.familia.some((x) => x.vetado && llano(t).includes(llano(x.nombre))) || E.vetos.some((v) => llano(v) === llano(t));
      let puestas = 0, fuera = 0;
      for (const f of d.fotos.slice(0, 40)) {
        const titulo = String(f.titulo ?? '').trim().slice(0, 80);
        const foto = typeof f.foto === 'string' && f.foto.length < 200000 && /^data:image\/(jpeg|png|webp);base64,/.test(f.foto) ? f.foto : null;
        const quien = f.tipo === 'familiar' ? E.familia.find((x) => !x.vetado && llano(x.nombre) === llano(titulo)) : null;
        let rec = f.tipo === 'anecdota' ? E.anecdotas.find((x) => llano(x.titulo) === llano(titulo)) : null;
        if (!foto || !titulo || vetado(titulo) || (f.tipo === 'familiar' && !quien) || !['familiar', 'anecdota'].includes(f.tipo)) { fuera += 1; continue; }
        if (f.tipo === 'anecdota' && !rec) {
          rec = { id: `a${uid()}`, titulo, epoca: '', texto: 'La familia trajo esta foto.' };
          E.anecdotas.push(rec);
        }
        (quien || rec).foto = foto;
        puestas += 1;
      }
      guardar(); pintar();
      aviso(`${puestas === 1 ? 'Se puso 1 foto' : `Se pusieron ${puestas} fotos`}.${fuera ? ` ${fuera === 1 ? '1 no entró' : `${fuera} no entraron`}: no coinciden con nadie del expediente o tocan algo que no se menciona.` : ''}`);
    },
    'editar-anecdota': (b) => dialogoAnecdota(b.dataset.id),
    'quitar-anecdota': (b) => {
      const a = E.anecdotas.find((x) => x.id === b.dataset.id);
      if (!a) return;
      E.anecdotas = E.anecdotas.filter((x) => x.id !== a.id);
      cerrarYPintar(`«${a.titulo}» ya no está en el expediente.`);
    },
    'editar-veto': (b) => dialogoVeto(Number(b.dataset.i)),
    'editar-contexto': (b) => dialogoContexto(b.dataset.id),
    'quitar-veto': (b) => { E.vetos.splice(Number(b.dataset.i), 1); guardar(); pintar(); },
    'duda-si': (b) => {
      const d = E.dudas.find((x) => x.id === b.dataset.id);
      const f = fam(d.fam);
      if (f) { f.datos.push(d.dato); delete f.falta; }
      E.dudas = E.dudas.filter((x) => x !== d);
      guardar(); pintar();
      aviso(`Listo. Lo anotamos en el expediente de ${f?.nombre ?? 'la familia'}.`);
    },
    'duda-no': (b) => {
      const d = E.dudas.find((x) => x.id === b.dataset.id);
      E.dudas = E.dudas.filter((x) => x !== d);
      const f = fam(d.fam);
      if (f) delete f.falta;
      guardar(); pintar();
      dialogoFamiliar(d.fam);
    },
    'entrevista-platicar': () => { charla = true; corrige = null; verHistorial = false; audioCtx(); conversar(); },
    'entrevista-pausa': () => { pausarCharla(); pintar(); },
    'entrevista-historial': () => { verHistorial = !verHistorial; if (verHistorial) pausarCharla(); else corrige = null; pintar(); },
    'entrevista-retomar': () => entrevistar('POST', 'entrevista/retomar'),
    'entrevista-corregir': (b) => { pausarCharla(); corrige = b.dataset.id; verHistorial = !b.dataset.aqui; pintar(); $('#c-texto')?.focus(); },
    'entrevista-salir': () => { pausarCharla(); corrige = null; verHistorial = false; location.hash = '#/expediente'; },
    'entrevista-no-corregir': () => { corrige = null; pintar(); },
    'entrevista-lista': async () => {
      if (grabando !== 'entrevista') return;
      const { blob } = await terminarGrabacion();
      const datos = new FormData();
      datos.append('audio', blob, 'respuesta');
      responderEntrevista(datos);
    },
    'entrevista-foto': async (entrada) => {
      const pf = ent?.foto, archivo = entrada.files[0];
      if (!pf || !archivo) return;
      // El retrato va cuadrado y chico; la foto de un recuerdo, entera.
      const foto = pf.tipo === 'familiar' ? await achicarFoto(archivo) : await reducirFoto(archivo);
      if (!foto) return;
      fase = 'anotando';
      pintar();
      entrevistar('POST', 'entrevista/foto', { id: pf.id, foto });
    },
    'entrevista-sin-foto': () => entrevistar('POST', 'entrevista/foto', { ids: ent.fotos_de_la_respuesta }),
    'entrevista-saltar': () => { callarPregunta(); soltarMicrofono(); entrevistar('POST', 'entrevista/saltar', { pregunta: ent.pregunta.id }); },
    'pregunta-grabar': async () => {
      audioCtx();
      await grabar('pregunta');
      if (grabando !== 'pregunta') return;
      // Igual que en la entrevista: al callar, busca sola.
      equipo.oido = alCallar(equipo.flujo, (hablo) => {
        if (grabando !== 'pregunta') return;
        if (hablo) acciones['pregunta-lista']();
        else { soltarMicrofono(); pintar(); }
      });
    },
    'pregunta-rapida': (b) => { const datos = new FormData(); datos.append('texto', b.dataset.texto); preguntar(datos); },
    'pregunta-lista': async () => {
      if (grabando !== 'pregunta') return;
      const { blob } = await terminarGrabacion();
      const datos = new FormData();
      datos.append('audio', blob, 'pregunta');
      preguntar(datos);
    },
    'nuevo-medicamento': () => abrir(`<form data-form="medicamento">
      <h2 class="mc-subtitulo">Medicamento</h2>
      <div class="mc-campo"><label for="m-nombre">Nombre</label><input id="m-nombre" name="nombre" required></div>
      <div class="mc-campo"><label for="m-dosis">Cuánto</label><input id="m-dosis" name="dosis" placeholder="1 tableta"></div>
      <div class="mc-campo"><label for="m-cuando">Cuándo</label><input id="m-cuando" name="cuando" placeholder="Después del desayuno"></div>
      <div class="mc-campo"><label for="m-nota">Nota</label><input id="m-nota" name="nota"></div>
      ${pieDialogo('Guardar')}
    </form>`),
    'quitar-medicamento': (b) => guardarMedicamentos((E.medicamentos || []).filter((m) => m.id !== b.dataset.id)),
    'enlace-clave': async (b) => {
      try {
        const r = await api.json('POST', 'clave/enlace', { quien: b.dataset.id });
        try { await navigator.clipboard.writeText(r.url); aviso(`Enlace copiado. Sirve ${r.minutos} minutos.`); }
        catch { abrir(`<div class="mc-pila"><h2 class="mc-subtitulo">Enlace para cambiar su contraseña</h2><p class="mc-chico" style="word-break:break-all">${esc(r.url)}</p><div class="mc-fila" style="justify-content:flex-end"><button class="mc-boton" data-accion="cerrar">Cerrar</button></div></div>`); }
      } catch (e) { aviso(e.message); }
    },
    'nota-grabar': () => { nota = null; grabar('nota'); },
    'nota-lista': async () => { nota = await terminarGrabacion(); pintar(); },
    'nota-enviar': () => {
      const datos = new FormData();
      datos.append('audio', nota.blob, 'nota');
      prepararMensaje(datos);
    },
    'otro-mensaje': () => {
      if (borrador?.id) api.json('DELETE', `mensajes/${borrador.id}`).catch(() => {});
      borrador = null;
      pintar();
    },
    descartar: () => {
      if (borrador?.id) api.json('DELETE', `mensajes/${borrador.id}`).catch(() => {});
      borrador = null;
      location.hash = '#/inicio';
    },
    invitar: () => compartir('codigo'),
    'su-pantalla': () => compartir('pantalla'),
    'guia-ocultar': () => { guiaOculta = true; pintar(); },
    'foto-sugerida': (b) => {
      const sug = (E.sugerencias || []).find((x) => x.id === b.dataset.id);
      if (sug) pedirFoto({ sugerencia: sug.id }, sug.titulo, (n) => !(n.sugerencias || []).some((x) => x.id === sug.id));
    },
    'sin-sugerencia': async (b) => {
      try { recibir(await api.json('DELETE', `sugerencias/${b.dataset.id}`)); } catch (e) { aviso(e.message); }
      pintar();
    },
    'foto-recuerdo': (b) => {
      const a = E.anecdotas.find((x) => x.id === b.dataset.id);
      if (a) pedirFoto({ recuerdo: a.id }, a.titulo, (n) => !!n.anecdotas.find((x) => x.id === a.id)?.foto);
    },
    'ia': () => conexionIA('GET'),
    // El panel de Deska entra con un código de un solo uso: allá no se escribe la contraseña.
    deska: async () => {
      try {
        const v = await api.json('POST', 'vinculo');
        abrir(`<div class="mc-pila">
          <h2 class="mc-subtitulo">Abrir en Deska</h2>
          <p class="mc-texto-2">Escribe este código en el panel «Mi Contexto» de Deska. Sirve una vez y dura ${v.minutos} minutos.</p>
          <p class="mc-titulo" style="text-align:center;letter-spacing:0.3em">${esc(v.codigo)}</p>
          <div class="mc-fila" style="justify-content:flex-end"><button class="mc-boton" data-accion="cerrar">Listo</button></div>
        </div>`);
      } catch (e) { aviso(e.message); }
    },
    // El mismo expediente que leen otras IA, como archivo: lo usa el panel de Deska que no toca internet.
    'ia-bajar': async () => {
      try {
        const r = await fetch(conexion.json, { headers: { 'X-Llave': conexion.llave } });
        if (!r.ok) throw new Error('No se pudo descargar.');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(await r.blob());
        a.download = 'expediente-mi-contexto.json';
        a.click();
        URL.revokeObjectURL(a.href);
      } catch (e) { aviso(e.message); }
    },
    instalar: async () => {
      if (!instalador) return;
      instalador.prompt();
      await instalador.userChoice.catch(() => null);
      instalador = null;
      pintar();
    },
    // El permiso lo da el navegador; la preferencia se guarda con la cuenta.
    avisos: async (caja) => {
      try {
        let activos = caja.checked;
        if (activos && Notification.permission !== 'granted') activos = (await Notification.requestPermission()) === 'granted';
        recibir(await api.json('PUT', 'avisos', { activos }));
        if (caja.checked && !activos) aviso('Los avisos no quedaron activados: el navegador no dio permiso.');
      } catch (e) { aviso(e.message); }
      pintar();
    },
    'ia-crear': () => conexionIA('POST'),
    'ia-quitar': () => conexionIA('DELETE'),
    'copiar-enlace': async (b) => {
      try { await navigator.clipboard.writeText(b.dataset.que === 'codigo' ? invitacion.url : invitacion.pantalla); aviso('Enlace copiado.'); }
      catch { aviso('No se pudo copiar aquí. Usa el código QR.'); }
    },
    salir: async () => { await api.salir(); location.replace('entrar.html'); },
    // En la revisión: primero el contexto con la voz generada, luego la nota.
    'oir-todo': async () => {
      if ($('#ctx') && $('#ctx').value.trim() !== borrador.contexto) { aviso('Cambiaste el contexto. La voz se graba de nuevo al enviar.'); return; }
      sonando?.pause();
      const id = borrador.id;
      for (const parte of [`c-${id}`, ...(borrador.audio ? [id] : [])]) {
        const blob = await api.audio(parte, parte === id ? '' : borrador.contexto);
        if (!borrador || borrador.id !== id) return;
        if (!blob) { aviso('No se pudo reproducir el audio.'); return; }
        const url = URL.createObjectURL(blob);
        sonando = new Audio(url);
        const termino = await new Promise((ok) => {
          sonando.onended = () => ok(true);
          sonando.onpause = () => ok(sonando.ended);
          sonando.onerror = () => ok(false);
          sonando.play().catch(() => ok(false));
        });
        URL.revokeObjectURL(url);
        if (!termino) return;
      }
    },
    'oir-audio': async (b) => {
      const blob = await api.audio(b.dataset.id, String(Date.now()));
      if (!blob) { aviso('Ese audio no está guardado.'); return; }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.play().catch(() => aviso('No se pudo reproducir el audio.'));
    },
    restaurar: async () => {
      try { recibir(await api.json('POST', 'restaurar')); pintar(); aviso('Datos de ejemplo restaurados.'); }
      catch (e) { aviso(e.message); }
    },
    'copiar-resumen': async () => {
      try { await navigator.clipboard.writeText(resumenTexto()); aviso('Resumen copiado.'); }
      catch { aviso('No se pudo copiar aquí. Abre «Ver lo que se copia» y selecciona el texto.'); }
    },
  };

  const formularios = {
    enviar: (datos) => prepararMensaje(datos),
    confirmar: async (datos) => {
      const id = borrador.id;
      try {
        recibir(await api.json('POST', `mensajes/${id}/enviar`, {
          contexto: String(datos.get('contexto')).trim(),
          texto: String(datos.get('texto') || '').trim(),
          sin_foto: !!borrador.imagen && datos.get('con_foto') !== 'on',
        }));
      } catch (e) { aviso(e.message); return; }
      borrador = null;
      location.hash = `#/mensaje/${id}`;
      aviso(`Tu mensaje ya está con ${E.persona.nombre}.`);
    },
    familiar: async (datos, form) => {
      const foto = await achicarFoto(datos.get('foto'));
      const valores = {
        ...(foto ? { foto } : {}),
        nombre: String(datos.get('nombre')).trim(),
        lazo: String(datos.get('lazo')).trim().toLowerCase(),
        datos: String(datos.get('datos') || '').split('\n').map((x) => x.trim().replace(/\.$/, '')).filter(Boolean),
        tono: String(datos.get('tono') || ''),
        vetado: datos.get('vetado') === 'on',
        cuida: datos.get('cuida') === 'on',
      };
      const f = form.dataset.id ? fam(form.dataset.id) : null;
      if (f) Object.assign(f, valores); else E.familia.push({ id: `f${uid()}`, ...valores });
      cerrarYPintar(`${valores.nombre} quedó en el expediente.`);
    },
    persona: (datos) => {
      for (const k of ['nombre', 'apodo', 'nacio', 'anio', 'vive']) E.persona[k] = String(datos.get(k) || '').trim();
      for (const k of ['autoOir', 'letraGrande', 'vozLenta', 'fotos', 'silencioNoche']) E.ajustes[k] = datos.get(k) === 'on';
      cerrarYPintar('Datos guardados.');
    },
    anecdota: (datos, form) => {
      const valores = { titulo: String(datos.get('titulo')).trim(), epoca: String(datos.get('epoca')), texto: String(datos.get('texto')).trim() };
      const a = form.dataset.id ? E.anecdotas.find((x) => x.id === form.dataset.id) : null;
      if (a) {
        Object.assign(a, valores);
        if (datos.get('sin_foto') === 'on') delete a.foto;
      } else E.anecdotas.push({ id: `a${uid()}`, ...valores });
      cerrarYPintar('Recuerdo guardado.');
    },
    'veto-editado': (datos, form) => {
      const tema = String(datos.get('veto')).trim();
      if (tema) E.vetos[Number(form.dataset.i)] = tema;
      cerrarYPintar('Tema guardado.');
    },
    contexto: async (datos, form) => {
      try { recibir(await api.json('PATCH', `mensajes/${form.dataset.id}`, { contexto: String(datos.get('contexto')).trim() })); }
      catch (e) { aviso(e.message); return; }
      $('#dialogo').close();
      pintar();
      aviso('Contexto corregido. La voz se vuelve a grabar.');
    },
    pregunta: (datos) => preguntar(datos),
    'entrevista-texto': (datos) => responderEntrevista(datos),
    'entrevista-corregir': (datos) => responderEntrevista(datos),
    medicamento: (datos) => {
      const nuevo = { id: `x${uid()}` };
      for (const k of ['nombre', 'dosis', 'cuando', 'nota']) nuevo[k] = String(datos.get(k) || '').trim();
      $('#dialogo').close();
      guardarMedicamentos([...(E.medicamentos || []), nuevo]);
    },
    veto: (datos) => { E.vetos.push(String(datos.get('veto')).trim()); guardar(); pintar(); },
    nota: (datos) => { E.notas.push({ id: `n${uid()}`, cuando: new Date().toISOString(), texto: String(datos.get('nota')).trim() }); guardar(); pintar(); aviso('Nota guardada.'); },
  };

  // La foto se recorta al centro y se reduce a 320 px para que quepa en el almacén.
  async function achicarFoto(archivo) {
    if (!archivo || !archivo.size) return null;
    try {
      const img = await createImageBitmap(archivo);
      const lado = Math.min(img.width, img.height);
      const lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = 320;
      lienzo.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 320, 320);
      return lienzo.toDataURL('image/jpeg', 0.82);
    } catch { aviso('No se pudo leer esa foto.'); return null; }
  }

  // La foto de un recuerdo se guarda entera, reducida hasta que quepa.
  async function reducirFoto(archivo) {
    try {
      const img = await createImageBitmap(archivo);
      for (const [lado, calidad] of [[640, 0.8], [520, 0.72], [400, 0.65]]) {
        const escala = Math.min(1, lado / Math.max(img.width, img.height));
        const lienzo = document.createElement('canvas');
        lienzo.width = Math.round(img.width * escala);
        lienzo.height = Math.round(img.height * escala);
        lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
        const salida = lienzo.toDataURL('image/jpeg', calidad);
        if (salida.length < 190000) return salida;
      }
    } catch { /* se avisa abajo */ }
    aviso('No se pudo leer esa foto. Prueba con otra.');
    return null;
  }

  function cerrarYPintar(texto) {
    $('#dialogo').close();
    guardar();
    aviso(texto);
  }

  async function prepararMensaje(datos) {
    let m;
    try { m = await api.json('POST', 'mensajes', datos); } catch (e) { aviso(e.message); return; }
    nota = null;
    borrador = { ...m, paso: 2 };
    pintar();
    // Los agentes trabajan en el servidor; aquí se pinta cada paso en cuanto lo escriben.
    const seguir = async () => {
      if (!borrador || borrador.id !== m.id || borrador.paso !== 2) return;
      try {
        const ahora = await api.json('GET', `mensajes/${m.id}`);
        if (!borrador || borrador.id !== m.id) return;
        const cambio = ahora.pasos.length !== borrador.pasos.length || ahora.estado !== borrador.estado;
        Object.assign(borrador, ahora);
        if (ahora.estado !== 'preparando') borrador.paso = 3;
        if (cambio) pintar();
      } catch { /* se intenta otra vez */ }
      if (borrador?.paso === 2) setTimeout(seguir, 600);
    };
    setTimeout(seguir, 400);
  }

  /* ——— Navegación y pintado ——— */
  const MENU_TODO = [
    ['inicio', 'sobre', 'Mensajes'],
    ['expediente', 'libro', 'Expediente'],
    ['cuidado', 'cora', 'Cuidados'],
    ['bitacora', 'bitacora', 'Bitácora'],
  ];
  // El expediente y la bitácora son de quien armó la familia.
  const menu = () => MENU_TODO.filter(([n]) => n === 'inicio' || (n === 'cuidado' ? E.cuido : admin()));

  function ruta() {
    const [, nombre = 'inicio', id] = location.hash.split('/');
    const permitida = vistas[nombre] && (nombre === 'cuidado' ? E.cuido : admin() || !['expediente', 'bitacora', 'entrevista'].includes(nombre));
    return { nombre: permitida ? nombre : 'inicio', id };
  }

  function pintar() {
    const MENU = menu();
    const r = ruta();
    const activa = r.nombre === 'mensaje' ? 'inicio' : r.nombre;
    const sinOir = E.mensajes.filter((m) => m.estado === 'pendiente').length;
    const actual = (n) => (n === activa ? 'aria-current="page"' : '');

    $('#menu').innerHTML = MENU.map(([n, i, t]) => `<a href="#/${n}" ${actual(n)}>${ico(i)}${t}${n === 'inicio' && sinOir ? `<span class="mc-chip mc-chip--pide">${sinOir}</span>` : ''}</a>`).join('')
      + `<a class="mc-boton" href="#/enviar" style="margin-top:var(--mc-4);color:#fff">${ico('mic')}Enviar un mensaje</a>`;

    const enlace = ([n, i, t]) => `<a href="#/${n}" ${actual(n)}>${ico(i)}<span>${t}</span></a>`;
    const mitad = Math.ceil(MENU.length / 2);
    $('#abajo').innerHTML = `${MENU.slice(0, mitad).map(enlace).join('')}<a class="mc-redondo" href="#/enviar" aria-label="Enviar un mensaje" style="color:#fff;background:var(--mc-coral-600);width:56px;height:56px">${ico('mic')}</a>${MENU.slice(mitad).map(enlace).join('')}`;

    const yo = fam(E.yo);
    $('#pie').innerHTML = yo ? `<div class="mc-persona">${retrato(yo)}<div class="mc-crece"><div class="mc-persona__nombre">${esc(yo.nombre)}</div><div class="mc-persona__lazo">${esc(yo.lazo.charAt(0).toUpperCase() + yo.lazo.slice(1))} de ${esc(E.persona.nombre)}</div></div></div>` : '';
    $('#pie').innerHTML += `<a class="entrada-salir" href="#/ajustes" ${actual('ajustes')}>Ajustes</a><a class="entrada-salir" href="ayuda.html">Ayuda</a><button class="entrada-salir" data-accion="salir">Salir</button>`;

    $('#vista').innerHTML = vistas[r.nombre](r.id);
    document.title = `Mi Contexto — ${r.nombre === 'bitacora' ? 'bitácora' : r.nombre}`;
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-accion]');
    if (!b) return;
    ev.preventDefault();
    acciones[b.dataset.accion]?.(b);
  });

  document.addEventListener('submit', (ev) => {
    const form = ev.target.closest('[data-form]');
    if (!form) return;
    ev.preventDefault();
    formularios[form.dataset.form]?.(new FormData(form), form);
  });

  // Cuando la persona escucha o responde en su aparato, el portal se entera
  // solo. No se repinta mientras alguien escribe, para no borrarle el texto.
  // Sólo hechos: quién escuchó o respondió. Nada si la pestaña está a la vista.
  function avisarCambios(antes, ahora) {
    if (!conAvisos() || document.visibilityState === 'visible') return;
    for (const m of ahora.mensajes) {
      const previo = antes.mensajes.find((x) => x.id === m.id);
      if (previo?.estado !== 'pendiente' || !['escuchado', 'respondio'].includes(m.estado)) continue;
      try { new Notification('Mi Contexto', { body: `${ahora.persona.nombre} ${m.estado === 'respondio' ? 'respondió' : 'escuchó'} el mensaje de ${fam(m.de)?.nombre || 'la familia'}.`, icon: '../kit/iconos/logo-192.png', tag: m.id }); } catch { /* hay navegadores que sólo avisan desde una app instalada */ }
    }
  }

  async function refrescar() {
    if (!E || borrador || grabando || buscando || nota || ent || $('#dialogo').open) return;
    try {
      const nuevo = await api.json('GET', `estado?v=${E.version}`);
      if (!nuevo || borrador || grabando || buscando || nota || ent || $('#dialogo').open) return;
      avisarCambios(E, nuevo);
      E = nuevo;
      if (!document.activeElement?.matches('input, textarea, select')) pintar();
    } catch { /* sin conexión: se intenta en la siguiente vuelta */ }
  }

  document.addEventListener('change', (ev) => {
    const cambio = ev.target.closest('[data-accion-cambio]');
    if (cambio) { acciones[cambio.dataset.accionCambio]?.(cambio); return; }
  });

  window.addEventListener('hashchange', () => {
    if (!E) return;
    soltarMicrofono();
    if (ruta().nombre !== 'enviar') nota = null;
    sonando?.pause();
    if (ruta().nombre !== 'entrevista') { pausarCharla(); corrige = null; verHistorial = false; ent = null; }
    if (ruta().nombre !== 'enviar' && borrador) {
      // Salió a medio preparar: el borrador no se queda guardado.
      if (borrador.id) api.json('DELETE', `mensajes/${borrador.id}`).catch(() => {});
      borrador = null;
    }
    pintar();
    $('#vista').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });

  (async () => {
    try {
      E = await api.entrar();
      if (!E) { location.replace('entrar.html'); return; }
      if (E.rol === 'persona') { location.replace('../app/'); return; }
    } catch {
      $('#vista').innerHTML = '<div class="mc-tarjeta vacio">No hay conexión. Vuelve a intentar en un momento.</div>';
      return;
    }
    pintar();
    setInterval(refrescar, 3000);
  })();
})();
