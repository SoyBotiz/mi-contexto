/* Mi Contexto — portal de la familia.
   Sin compilación ni dependencias. El estado vive en el servidor y cada
   quien entra con su enlace (ver comun/api.js). Quien armó la familia ve
   todo; un familiar ve sus mensajes y puede mandar más.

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
  let enlaces = null; // enlaces y QR de la familia (sólo quien la armó)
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
      enlaces = null;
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
    pendiente: ['mc-chip--pide', 'Sin escuchar'],
  };
  const chipEstado = (m) => `<span class="mc-chip ${ESTADOS[m.estado][0]}">${ESTADOS[m.estado][1]}</span>`;
  const deHoy = () => E.mensajes.filter((m) => mismoDia(new Date(m.cuando), new Date()));
  const ordenados = () => [...E.mensajes].sort((a, b) => b.cuando.localeCompare(a.cuando));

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

  vistas.inicio = () => {
    const hoy = deHoy();
    const oyo = hoy.filter((m) => m.estado !== 'pendiente').length;
    const respondio = hoy.filter((m) => m.estado === 'respondio').length;
    const sinOir = E.mensajes.filter((m) => m.estado === 'pendiente').length;
    const p = E.persona;
    const titular = hoy.length
      ? `Hoy ${esc(p.nombre)} escuchó ${oyo} de ${hoy.length} ${hoy.length === 1 ? 'mensaje' : 'mensajes'}`
      : `Hoy todavía no hay mensajes para ${esc(p.nombre)}`;
    const duda = E.dudas[0];
    return `
      <section class="mc-heroe saludo">
        <div>
          <p class="mc-rotulo">Familia de ${esc(p.nombre)}</p>
          <h1 class="mc-titulo">${titular}</h1>
          <div class="saludo__datos">
            <div><div class="mc-dato__numero">${respondio}</div><div class="mc-dato__que">${respondio === 1 ? 'respuesta hoy' : 'respuestas hoy'}</div></div>
            <div><div class="mc-dato__numero">${sinOir}</div><div class="mc-dato__que">sin escuchar</div></div>
            <div><div class="mc-dato__numero">${E.familia.filter((f) => !f.vetado).length}</div><div class="mc-dato__que">personas en el expediente</div></div>
          </div>
        </div>
        <a class="mc-boton mc-boton--claro mc-boton--grande" href="#/enviar">${ico('mic')}Enviar un mensaje</a>
      </section>

      ${duda ? `<section class="mc-tarjeta duda">
        <span class="duda__icono">${ico('duda')}</span>
        <div class="mc-crece">
          <span class="mc-chip mc-chip--espera">Falta un dato</span>
          <p style="margin-top:6px;font-weight:800">${esc(duda.pregunta)}</p>
        </div>
        <div class="mc-fila">
          <button class="mc-boton mc-boton--chico" data-accion="duda-si" data-id="${esc(duda.id)}">Sí</button>
          <button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="duda-no" data-id="${esc(duda.id)}">No, lo corrijo</button>
        </div>
      </section>` : ''}

      <section>
        <div class="vista__cabeza" style="margin-bottom:var(--mc-3)">
          <h2 class="mc-encabezado">Lo más reciente</h2>
          <a class="vista__volver" href="#/mensajes">Ver todos</a>
        </div>
        <div class="lista">${ordenados().slice(0, 4).map(filaMensaje).join('')}</div>
      </section>`;
  };

  vistas.mensajes = () => `
    <header class="vista__cabeza">
      <div><h1 class="mc-titulo">Mensajes</h1><p class="mc-texto-2">Todo lo que la familia le ha mandado a ${esc(E.persona.nombre)}.</p></div>
      <a class="mc-boton" href="#/enviar">${ico('mic')}Enviar un mensaje</a>
    </header>
    <div class="lista">${ordenados().map(filaMensaje).join('') || '<div class="mc-tarjeta vacio">Aún no hay mensajes.</div>'}</div>`;

  vistas.mensaje = (id) => {
    const m = E.mensajes.find((x) => x.id === id);
    if (!m) return `<div class="mc-tarjeta vacio">Ese mensaje ya no existe. <a href="#/mensajes">Ver mensajes</a></div>`;
    const f = fam(m.de);
    const oidas = m.veces === 0 ? 'Aún no lo escucha' : m.veces === 1 ? 'Lo escuchó 1 vez' : `Lo escuchó ${m.veces} veces`;
    return `
      <a class="vista__volver" href="#/mensajes">${ico('atras')}Mensajes</a>
      <div class="dos">
        <section class="mc-tarjeta mc-mensaje">
          <div class="mc-fila">
            ${retrato(f, 'mc-retrato--anillo')}
            <div class="mc-crece"><div class="mc-persona__nombre">${esc(f?.nombre)}</div><div class="mc-persona__lazo">${esc(cuando(m.cuando))}${durOpc(m.seg)}</div></div>
            ${chipEstado(m)}
          </div>
          <p>«${esc(m.texto || 'Nota de voz sin transcribir')}»</p>
          ${m.audio ? `<button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="oir-audio" data-id="${esc(m.id)}" style="align-self:flex-start">${ico('oir')}Oír la nota de voz</button>` : ''}
          <div class="mc-contexto" id="contexto">
            <div class="mc-contexto__rotulo">Lo que ${esc(E.persona.nombre)} ve primero</div>
            <p>${esc(m.contexto)}</p>
          </div>
          <div class="mc-fila mc-fila--envuelve">
            ${admin() ? `<button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="editar-contexto" data-id="${esc(m.id)}">${ico('lapiz')}Corregir contexto</button>` : ''}
            ${m.voz ? `<button class="mc-boton mc-boton--chico mc-boton--linea" data-accion="oir-audio" data-id="c-${esc(m.id)}">${ico('oir')}Oír el contexto</button>` : ''}
            <span class="mc-chico mc-texto-2">${oidas}</span>
          </div>
          ${m.respuesta ? `<div class="respuesta">
            <p class="mc-rotulo">Respuesta de ${esc(E.persona.nombre)} · ${esc(cuando(m.respuesta.cuando))} · ${dur(m.respuesta.seg)}</p>
            ${m.respuesta.texto
              ? `<p style="margin-top:6px">«${esc(m.respuesta.texto)}»</p>`
              : `<button class="mc-boton mc-boton--chico" data-accion="oir-audio" data-id="r-${esc(m.id)}" style="margin-top:var(--mc-2)">${ico('oir')}Oír su respuesta</button>`}
          </div>` : ''}
        </section>
        <section class="mc-tarjeta">
          <p class="mc-rotulo" style="margin-bottom:var(--mc-4)">Así se preparó</p>
          ${listaAgentes(m.pasos)}
        </section>
      </div>`;
  };

  /* Enviar: 1 quién y qué · 2 se prepara · 3 revisar y enviar */
  let borrador = null;
  const pasosEnviar = (n) => `<div class="enviar__pasos"><ol class="mc-pasos" aria-label="Paso ${n} de 3">${[1, 2, 3].map((i) => `<li ${i === n ? 'aria-current="step"' : ''} class="${i < n ? 'es-hecho' : ''}">${i}</li>`).join('')}</ol></div>`;

  vistas.enviar = () => {
    if (borrador?.paso === 2) return vistaPreparando();
    if (borrador?.paso === 3) return vistaRevisar();
    // Quien armó la familia puede mandar a nombre de cualquiera (por ejemplo,
    // la nota de voz que el nieto le pasó). Un familiar sólo a su nombre.
    const opciones = E.familia.filter((f) => !f.vetado && (admin() || f.id === E.yo));
    return `
      <div class="enviar">
        ${pasosEnviar(1)}
        <form class="mc-tarjeta mc-tarjeta--alta mc-pila" data-form="enviar">
          <div><h1 class="mc-subtitulo">Mensaje para ${esc(E.persona.nombre)}</h1><p class="mc-texto-2">Sube tu nota de voz. Nosotros preparamos el contexto.</p></div>
          <fieldset style="border:0;padding:0;margin:0">
            <legend class="mc-rotulo" style="margin-bottom:var(--mc-2)">¿Quién lo manda?</legend>
            <div class="quien">${opciones.map((f) => `<label><input type="radio" name="de" value="${esc(f.id)}" ${f.id === E.yo ? 'checked' : ''} required><span class="opcion">${retrato(f, 'mc-retrato--chico')}${esc(f.nombre)}</span></label>`).join('')}</div>
          </fieldset>
          <label class="mc-soltar" id="soltar">
            <input type="file" name="audio" accept="audio/*,video/*">
            ${ico('subir')}
            <b style="color:var(--mc-tinta)" id="soltar-nombre">Elige o suelta aquí tu nota de voz</b>
            <span class="mc-chico">Audio o video corto.</span>
          </label>
          <div class="mc-campo">
            <label for="texto">O escríbelo</label>
            <textarea id="texto" name="texto" rows="3" placeholder="Hola, mami, ¿cómo estás?"></textarea>
            <span class="mc-campo__ayuda">Si subes una nota de voz no hace falta: el agente Escucha la transcribe.</span>
          </div>
          <button class="mc-boton mc-boton--grande mc-boton--ancho">Preparar mensaje</button>
        </form>
      </div>`;
  };

  function vistaPreparando() {
    return `<div class="enviar">${pasosEnviar(2)}
      <section class="mc-tarjeta mc-tarjeta--alta mc-pila">
        <div><h1 class="mc-subtitulo">Preparando tu mensaje</h1><p class="mc-texto-2">Cada agente hace su parte. Tú no tienes que hacer nada.</p></div>
        ${listaAgentes(borrador.pasos, true)}
      </section></div>`;
  }

  function vistaRevisar() {
    const f = fam(borrador.de);
    return `<div class="enviar">${pasosEnviar(3)}
      <form class="mc-tarjeta mc-tarjeta--alta mc-pila" data-form="confirmar">
        <div><h1 class="mc-subtitulo">Así lo verá ${esc(E.persona.nombre)}</h1><p class="mc-texto-2">Primero el contexto, luego tu mensaje.</p></div>
        ${borrador.alerta ? `<div class="mc-aviso" style="background:var(--mc-veto-fondo);color:var(--mc-veto);box-shadow:none">${ico('escudo')}<span>${esc(borrador.motivo_alerta || 'Revisa el mensaje antes de enviarlo.')}</span></div>` : ''}
        <div class="mc-fila">${retrato(f, 'mc-retrato--anillo')}<div><div class="mc-persona__nombre">${esc(f.nombre)}</div><div class="mc-persona__lazo">${esc(borrador.archivo || 'Mensaje escrito')}</div></div></div>
        <div class="mc-campo">
          <label for="ctx">Lo que verá primero</label>
          <textarea id="ctx" name="contexto" rows="2" required>${esc(borrador.contexto)}</textarea>
          <span class="mc-campo__ayuda">Puedes corregirlo. Frases cortas y sólo datos ciertos.</span>
        </div>
        ${borrador.audio
          ? `<div class="mc-campo"><label for="dice">Lo que dice tu nota de voz</label><textarea id="dice" name="texto" rows="3">${esc(borrador.texto)}</textarea><span class="mc-campo__ayuda">Lo escribió el agente Escucha. Corrígelo si oyó mal: ${esc(E.persona.nombre)} también lo verá escrito.</span></div>`
          : `<p>«${esc(borrador.texto)}»</p>`}
        <details><summary class="mc-chico" style="font-weight:800;cursor:pointer">Ver cómo se preparó</summary><div style="margin-top:var(--mc-4)">${listaAgentes(borrador.pasos)}</div></details>
        <div class="mc-fila mc-fila--envuelve">
          <button class="mc-boton mc-boton--grande mc-crece">Enviar a ${esc(E.persona.nombre)}</button>
          <button type="button" class="mc-boton mc-boton--linea" data-accion="descartar">Descartar</button>
        </div>
      </form></div>`;
  }

  vistas.expediente = () => {
    const p = E.persona;
    return `
      <header class="vista__cabeza"><div><h1 class="mc-titulo">Expediente</h1><p class="mc-texto-2">Lo que sabemos de ${esc(p.nombre)} y de su gente. De aquí sale cada contexto.</p></div></header>

      <section class="mc-tarjeta ficha">
        <span class="mc-retrato mc-retrato--lila mc-retrato--grande" aria-hidden="true">${inicial(p.nombre)}</span>
        <div class="mc-crece">
          <h2 class="mc-subtitulo">${esc(p.nombre)}</h2>
          <p class="mc-texto-2">En casa le dicen ${esc(p.apodo)}. Nació en ${esc(p.nacio)} en ${esc(p.anio)}. Vive en ${esc(p.vive)}.</p>
        </div>
        <button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="editar-persona">${ico('lapiz')}Editar</button>
      </section>

      <section class="mc-tarjeta mc-tarjeta--plana ficha">
        <div class="mc-crece">
          <h2 class="mc-encabezado">La pantalla de ${esc(p.nombre)}</h2>
          <label class="mc-fila" style="cursor:pointer;margin-top:var(--mc-2)">
            <input type="checkbox" data-accion-cambio="auto-oir" ${E.ajustes.autoOir ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--mc-coral-600)">
            <span><b>Que los mensajes suenen solos al llegar</b><br><span class="mc-chico mc-texto-2">Apagado, ${esc(p.nombre)} toca «Oír mensaje». Es lo que recomiendan las guías.</span></span>
          </label>
        </div>
        ${enlaceDe('persona') ? `<a class="mc-boton mc-boton--chico mc-boton--suave" href="${esc(enlaceDe('persona').url)}" target="_blank" rel="noopener">${ico('oir')}Abrir su pantalla</a>` : ''}
      </section>

      <section class="mc-tarjeta mc-pila">
        <div><h2 class="mc-encabezado">Enlaces de la familia</h2><p class="mc-chico mc-texto-2">Cada quien entra con su enlace o su código QR, sin cuenta ni contraseña. Quien lo tenga puede entrar: compártelo sólo con esa persona.</p></div>
        <div class="lista">${(enlaces || []).filter((x) => x.rol !== 'admin').map((x) => `
          <div class="mc-persona">
            ${x.rol === 'persona' ? `<span class="mc-retrato mc-retrato--lila" aria-hidden="true">${inicial(x.nombre)}</span>` : retrato(fam(x.quien))}
            <div class="mc-crece">
              <div class="mc-persona__nombre">${esc(x.nombre)}</div>
              <div class="mc-persona__lazo">${x.rol === 'persona' ? 'Su pantalla: aquí oye los mensajes y responde' : 'Manda mensajes y ve las respuestas'}</div>
            </div>
            <button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="ver-qr" data-llave="${esc(x.llave)}">Ver QR</button>
            <button class="icono-boton" data-accion="copiar-enlace" data-llave="${esc(x.llave)}" aria-label="Copiar el enlace de ${esc(x.nombre)}">${ico('copiar')}</button>
          </div>`).join('') || '<p class="mc-texto-2">Cargando enlaces…</p>'}</div>
      </section>

      <section>
        <div class="vista__cabeza" style="margin-bottom:var(--mc-3)">
          <h2 class="mc-encabezado">Quién es quién</h2>
          <button class="mc-boton mc-boton--chico" data-accion="nuevo-familiar">${ico('mas')}Agregar</button>
        </div>
        <div class="lista">${E.familia.map((f) => `
          <div class="mc-persona">
            ${retrato(f)}
            <div class="mc-crece">
              <div class="mc-persona__nombre">${esc(f.nombre)}</div>
              <div class="mc-persona__lazo">${esc(f.lazo.charAt(0).toUpperCase() + f.lazo.slice(1))} de ${esc(p.nombre)}${f.datos.length ? ` · ${esc(f.datos.join(' · '))}` : ''}</div>
            </div>
            ${f.vetado ? '<span class="mc-chip mc-chip--veto">No se menciona</span>' : f.falta ? '<span class="mc-chip mc-chip--espera">Falta un dato</span>' : ''}
            <button class="icono-boton" data-accion="editar-familiar" data-id="${esc(f.id)}" aria-label="Editar a ${esc(f.nombre)}">${ico('lapiz')}</button>
          </div>`).join('')}</div>
      </section>

      <div class="dos">
        <section class="mc-tarjeta">
          <div class="vista__cabeza" style="margin-bottom:var(--mc-4)">
            <h2 class="mc-encabezado">Anécdotas</h2>
            <button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="nueva-anecdota">${ico('mas')}Agregar</button>
          </div>
          ${E.anecdotas.map((a) => `<article class="anecdota">
            <div class="mc-fila mc-fila--entre"><h3 style="font-weight:800">${esc(a.titulo)}</h3><span class="mc-chip mc-chip--neutro">${esc(a.epoca)}</span></div>
            <p class="mc-texto-2 mc-chico" style="margin-top:4px">${esc(a.texto)}</p>
          </article>`).join('') || '<p class="mc-texto-2">Aún no hay anécdotas.</p>'}
        </section>

        <section class="mc-tarjeta mc-pila">
          <div><h2 class="mc-encabezado">No se menciona</h2><p class="mc-chico mc-texto-2">Temas que ningún contexto va a tocar.</p></div>
          <div class="mc-pila mc-pila--junta">${E.vetos.map((v, i) => `<div class="veto-fila">${ico('escudo')}<span>${esc(v)}</span><button class="icono-boton" data-accion="quitar-veto" data-i="${i}" aria-label="Quitar: ${esc(v)}">${ico('quitar')}</button></div>`).join('')}</div>
          <form class="en-linea" data-form="veto">
            <div class="mc-campo"><label for="veto">Agregar un tema</label><input id="veto" name="veto" required placeholder="Por ejemplo: su operación"></div>
            <button class="mc-boton mc-boton--suave" aria-label="Agregar tema">${ico('mas')}</button>
          </form>
        </section>
      </div>

      ${E.demo ? `<p class="mc-mini mc-texto-2" style="text-align:center">Familia de ejemplo, ficticia y abierta a quien visite el sitio. <button data-accion="restaurar" style="border:0;background:none;font:inherit;font-weight:800;color:var(--mc-coral-700);cursor:pointer;text-decoration:underline">Restaurar los datos de ejemplo</button></p>` : ''}`;
  };

  const enlaceDe = (llaveORol) => (enlaces || []).find((x) => x.llave === llaveORol || x.rol === llaveORol);
  async function cargarEnlaces() {
    if (enlaces || !admin()) return;
    try { enlaces = await api.json('GET', 'enlaces'); } catch { return; }
    if (ruta().nombre === 'expediente' && !$('#dialogo').open) pintar();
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
        <div><h1 class="mc-titulo">Bitácora</h1><p class="mc-texto-2">Los últimos 7 días, en hechos. Para llevarla a la consulta.</p></div>
        <button class="mc-boton" data-accion="copiar-resumen">${ico('copiar')}Copiar para el médico</button>
      </header>

      <div class="mc-rejilla">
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

      <div class="dos">
        <section class="mc-tarjeta mc-pila">
          <h2 class="mc-encabezado">Notas de la familia</h2>
          <form class="en-linea" data-form="nota">
            <div class="mc-campo"><label for="nota">¿Cómo estuvo hoy?</label><input id="nota" name="nota" required placeholder="Por ejemplo: comió bien y salió al patio"></div>
            <button class="mc-boton mc-boton--suave" aria-label="Guardar nota">${ico('mas')}</button>
          </form>
          ${[...E.notas].sort((a, b) => b.cuando.localeCompare(a.cuando)).map((n) => `<div><p class="mc-rotulo">${esc(cuando(n.cuando))}</p><p>${esc(n.texto)}</p></div>`).join('')}
        </section>
        <section class="mc-tarjeta mc-tarjeta--plana mc-pila">
          <h2 class="mc-encabezado">Lo que se copia</h2>
          <pre class="resumen">${esc(resumenTexto())}</pre>
        </section>
      </div>`;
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
      <label class="mc-fila" style="cursor:pointer"><input type="checkbox" name="vetado" ${f.vetado ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--mc-veto)"><span><b>No se menciona</b><br><span class="mc-chico mc-texto-2">Ningún contexto hablará de esta persona.</span></span></label>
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
      ${pieDialogo('Guardar')}
    </form>`);
  }

  function dialogoAnecdota() {
    abrir(`<form data-form="anecdota">
      <h2 class="mc-subtitulo">Nueva anécdota</h2>
      <div class="mc-campo"><label for="a-titulo">Título</label><input id="a-titulo" name="titulo" required placeholder="El taller de barro"></div>
      <div class="mc-campo"><label for="a-epoca">Época</label><select id="a-epoca" name="epoca"><option>Infancia</option><option>Juventud</option><option>Vida adulta</option><option>Reciente</option></select></div>
      <div class="mc-campo"><label for="a-texto">Cuéntala en dos o tres frases</label><textarea id="a-texto" name="texto" rows="4" required></textarea></div>
      ${pieDialogo('Guardar')}
    </form>`);
  }

  function dialogoContexto(id) {
    const m = E.mensajes.find((x) => x.id === id);
    abrir(`<form data-form="contexto" data-id="${esc(id)}">
      <h2 class="mc-subtitulo">Corregir contexto</h2>
      <div class="mc-campo"><label for="c-ctx">Lo que ${esc(E.persona.nombre)} ve primero</label><textarea id="c-ctx" name="contexto" rows="3" required>${esc(m.contexto)}</textarea><span class="mc-campo__ayuda">Frases cortas. Primero quién, luego su lazo. Sólo datos ciertos.</span></div>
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
    descartar: () => {
      if (borrador?.id) api.json('DELETE', `mensajes/${borrador.id}`).catch(() => {});
      borrador = null;
      location.hash = '#/inicio';
    },
    'ver-qr': async (b) => {
      const x = enlaceDe(b.dataset.llave);
      if (!x) return;
      // El QR se pide con la llave de quien armó la familia y se muestra como imagen.
      let imagen = '';
      try { imagen = URL.createObjectURL(await (await fetchQR(x.llave)).blob()); } catch { aviso('No se pudo generar el código.'); return; }
      abrir(`<div class="mc-pila" style="text-align:center">
        <h2 class="mc-subtitulo">${x.rol === 'persona' ? `La pantalla de ${esc(x.nombre)}` : `Enlace de ${esc(x.nombre)}`}</h2>
        <p class="mc-texto-2">${x.rol === 'persona' ? 'Ábrelo en su tableta o teléfono y déjalo ahí.' : `Que ${esc(x.nombre)} lo escanee con su teléfono.`}</p>
        <img src="${imagen}" alt="Código QR del enlace de ${esc(x.nombre)}" style="width:min(260px,70vw);margin:0 auto;border-radius:var(--mc-radio-2,16px);background:#fff;padding:8px">
        <p class="mc-mini mc-texto-2" style="word-break:break-all">${esc(x.url)}</p>
        <div class="mc-fila" style="justify-content:center"><button class="mc-boton mc-boton--linea" data-accion="cerrar">Cerrar</button><button class="mc-boton" data-accion="copiar-enlace" data-llave="${esc(x.llave)}">${ico('copiar')}Copiar enlace</button></div>
      </div>`);
    },
    'copiar-enlace': async (b) => {
      const x = enlaceDe(b.dataset.llave);
      try { await navigator.clipboard.writeText(x.url); aviso(`Enlace de ${x.nombre} copiado.`); }
      catch { aviso('No se pudo copiar aquí. Abre el QR y copia la dirección.'); }
    },
    'oir-audio': async (b) => {
      const blob = await api.audio(b.dataset.id, String(Date.now()));
      if (!blob) { aviso('Ese audio no está guardado.'); return; }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.play().catch(() => aviso('No se pudo reproducir el audio.'));
    },
    'auto-oir': (b) => { E.ajustes.autoOir = b.checked; guardar(); aviso(b.checked ? 'Los mensajes sonarán solos al llegar.' : 'Los mensajes esperarán a que los abra.'); },
    restaurar: async () => {
      try { recibir(await api.json('POST', 'restaurar')); enlaces = null; pintar(); aviso('Datos de ejemplo restaurados.'); }
      catch (e) { aviso(e.message); }
    },
    'copiar-resumen': async () => {
      try { await navigator.clipboard.writeText(resumenTexto()); aviso('Resumen copiado.'); }
      catch { aviso('No se pudo copiar aquí. Selecciona el texto de «Lo que se copia».'); }
    },
  };

  const formularios = {
    enviar: async (datos) => {
      const texto = String(datos.get('texto') || '').trim();
      const archivo = datos.get('audio');
      const nombreArchivo = archivo && archivo.name ? archivo.name : '';
      if (!texto && !nombreArchivo) { aviso('Sube una nota de voz o escribe el mensaje.'); return; }
      if (!nombreArchivo) datos.delete('audio');
      let m;
      try { m = await api.json('POST', 'mensajes', datos); } catch (e) { aviso(e.message); return; }
      borrador = { ...m, paso: 2, archivo: nombreArchivo };
      pintar();
      // Los agentes trabajan en el servidor; aquí se pinta cada paso en
      // cuanto lo escriben.
      const seguir = async () => {
        if (!borrador || borrador.id !== m.id || borrador.paso !== 2) return;
        try {
          const ahora = await api.json('GET', `mensajes/${m.id}`);
          if (!borrador || borrador.id !== m.id) return;
          const cambio = ahora.pasos.length !== borrador.pasos.length || ahora.estado !== borrador.estado;
          Object.assign(borrador, ahora);
          if (ahora.estado === 'borrador') borrador.paso = 3;
          if (cambio) pintar();
        } catch { /* se intenta otra vez */ }
        if (borrador?.paso === 2) setTimeout(seguir, 600);
      };
      setTimeout(seguir, 400);
    },
    confirmar: async (datos) => {
      const id = borrador.id;
      try {
        recibir(await api.json('POST', `mensajes/${id}/enviar`, {
          contexto: String(datos.get('contexto')).trim(),
          texto: String(datos.get('texto') || '').trim(),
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
      };
      const f = form.dataset.id ? fam(form.dataset.id) : null;
      if (f) Object.assign(f, valores); else E.familia.push({ id: `f${uid()}`, ...valores });
      cerrarYPintar(`${valores.nombre} quedó en el expediente.`);
    },
    persona: (datos) => {
      for (const k of ['nombre', 'apodo', 'nacio', 'anio', 'vive']) E.persona[k] = String(datos.get(k) || '').trim();
      cerrarYPintar('Datos guardados.');
    },
    anecdota: (datos) => {
      E.anecdotas.push({ id: `a${uid()}`, titulo: String(datos.get('titulo')).trim(), epoca: String(datos.get('epoca')), texto: String(datos.get('texto')).trim() });
      cerrarYPintar('Anécdota guardada.');
    },
    contexto: async (datos, form) => {
      try { recibir(await api.json('PATCH', `mensajes/${form.dataset.id}`, { contexto: String(datos.get('contexto')).trim() })); }
      catch (e) { aviso(e.message); return; }
      $('#dialogo').close();
      pintar();
      aviso('Contexto corregido. La voz se vuelve a grabar.');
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

  function cerrarYPintar(texto) {
    $('#dialogo').close();
    guardar();
    aviso(texto);
  }

  const fetchQR = (llave) => api.pedir('GET', `qr/${encodeURIComponent(llave)}`);

  /* ——— Navegación y pintado ——— */
  const MENU_TODO = [
    ['inicio', 'casa', 'Inicio'],
    ['mensajes', 'sobre', 'Mensajes'],
    ['expediente', 'libro', 'Expediente'],
    ['bitacora', 'bitacora', 'Bitácora'],
  ];
  // El expediente y la bitácora son de quien armó la familia.
  const menu = () => (admin() ? MENU_TODO : MENU_TODO.slice(0, 2));

  function ruta() {
    const [, nombre = 'inicio', id] = location.hash.split('/');
    const permitida = vistas[nombre] && (admin() || !['expediente', 'bitacora'].includes(nombre));
    return { nombre: permitida ? nombre : 'inicio', id };
  }

  function pintar() {
    const MENU = menu();
    const r = ruta();
    if (r.nombre === 'expediente') cargarEnlaces();
    const activa = r.nombre === 'mensaje' ? 'mensajes' : r.nombre;
    const sinOir = E.mensajes.filter((m) => m.estado === 'pendiente').length;
    const actual = (n) => (n === activa ? 'aria-current="page"' : '');

    $('#menu').innerHTML = MENU.map(([n, i, t]) => `<a href="#/${n}" ${actual(n)}>${ico(i)}${t}${n === 'mensajes' && sinOir ? `<span class="mc-chip mc-chip--pide">${sinOir}</span>` : ''}</a>`).join('')
      + `<a class="mc-boton" href="#/enviar" style="margin-top:var(--mc-4);color:#fff">${ico('mic')}Enviar un mensaje</a>`;

    const enlace = ([n, i, t]) => `<a href="#/${n}" ${actual(n)} aria-label="${t}">${ico(i)}</a>`;
    const mitad = Math.ceil(MENU.length / 2);
    $('#abajo').innerHTML = `${MENU.slice(0, mitad).map(enlace).join('')}<a class="mc-redondo" href="#/enviar" aria-label="Enviar un mensaje" style="color:#fff;background:var(--mc-coral-600);width:56px;height:56px">${ico('mic')}</a>${MENU.slice(mitad).map(enlace).join('')}`;

    const yo = fam(E.yo);
    $('#pie').innerHTML = yo ? `<div class="mc-persona">${retrato(yo)}<div class="mc-crece"><div class="mc-persona__nombre">${esc(yo.nombre)}</div><div class="mc-persona__lazo">${esc(yo.lazo.charAt(0).toUpperCase() + yo.lazo.slice(1))} de ${esc(E.persona.nombre)}</div></div></div>` : '';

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
  async function refrescar() {
    if (!E || borrador || $('#dialogo').open) return;
    try {
      const nuevo = await api.json('GET', `estado?v=${E.version}`);
      if (!nuevo || borrador || $('#dialogo').open) return;
      E = nuevo;
      if (!document.activeElement?.matches('input, textarea, select')) pintar();
    } catch { /* sin conexión: se intenta en la siguiente vuelta */ }
  }

  document.addEventListener('change', (ev) => {
    const cambio = ev.target.closest('[data-accion-cambio]');
    if (cambio) { acciones[cambio.dataset.accionCambio]?.(cambio); return; }
    if (ev.target.matches('#soltar input[type="file"]')) {
      const archivo = ev.target.files[0];
      if (archivo) $('#soltar-nombre').textContent = archivo.name;
    }
  });

  window.addEventListener('hashchange', () => {
    if (!E) return;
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
      E = await api.entrar(true);
      if (E.rol === 'persona') { location.replace('../app/'); return; }
    } catch {
      $('#vista').innerHTML = '<div class="mc-tarjeta vacio">No hay conexión con el servidor. Recarga la página en un momento.</div>';
      return;
    }
    pintar();
    setInterval(refrescar, 3000);
  })();
})();
