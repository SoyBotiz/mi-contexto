/* Mi Contexto — portal de la familia.
   Sin compilación ni dependencias. El estado vive en un objeto y se guarda
   en el almacén disponible: el de Deska si el portal corre como panel,
   localStorage en un navegador común, o sólo memoria si no hay ninguno.

   Aún no hay servidor: la transcripción del audio y la voz del contexto no
   están conectadas. Lo que sí es real aquí es la regla que arma el contexto
   a partir del expediente (ver armarContexto). */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => `<svg class="mc-icono" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const llano = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* ——— Almacén ——— */
  const CLAVE = 'mi-contexto-v1';
  const almacen = {
    async leer() {
      try { if (window.deska?.storage) return (await window.deska.storage.get(CLAVE)) ?? null; } catch { /* sigue */ }
      try { const t = localStorage.getItem(CLAVE); return t ? JSON.parse(t) : null; } catch { return null; }
    },
    async guardar(valor) {
      try { if (window.deska?.storage) { await window.deska.storage.set(CLAVE, valor); return; } } catch { /* sigue */ }
      try { localStorage.setItem(CLAVE, JSON.stringify(valor)); } catch { /* sólo memoria */ }
    },
  };

  let E = null; // estado
  const guardar = () => almacen.guardar(E);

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

  /* Arma la frase que la persona verá primero. Reglas de kit/LENGUAJE.md:
     primero quién y su lazo; a lo mucho dos datos; sólo datos del expediente;
     nunca se agrega contexto sobre alguien que la familia pidió no mencionar. */
  function armarContexto(deId, texto) {
    const f = fam(deId);
    const t = ` ${llano(texto)} `;
    const nombra = (x) => new RegExp(`[^a-z]${llano(x.nombre)}[^a-z]`).test(t);
    const otros = E.familia.filter((x) => x.id !== deId && nombra(x));
    const vetados = otros.filter((x) => x.vetado);
    const mencion = otros.find((x) => !x.vetado);

    let contexto = `Este mensaje te lo manda ${f.nombre}, tu ${f.lazo}.`;
    let elegido;
    if (mencion) {
      contexto += ` ${mencion.nombre} es tu ${mencion.lazo}.`;
      elegido = `${f.lazo}; ${mencion.nombre} es ${mencion.lazo}`;
    } else if (f.datos[0]) {
      contexto += ` ${f.nombre} ${f.datos[0]}.`;
      elegido = `${f.lazo}, ${f.datos[0]}`;
    } else {
      elegido = f.lazo;
    }

    const pasos = [
      texto.trim()
        ? { agente: 'Escucha', tipo: 'hecho', hecho: 'Leyó lo que escribiste. La transcripción del audio aún no está conectada.' }
        : { agente: 'Escucha', tipo: 'hecho', hecho: 'Recibió el audio. La transcripción aún no está conectada.' },
      { agente: 'Contexto', tipo: 'hecho', hecho: `Eligió del expediente: ${elegido}.` },
      vetados.length
        ? { agente: 'Cuidado', tipo: 'veto', hecho: `El mensaje nombra a ${vetados.map((v) => v.nombre).join(' y ')}, que la familia pidió no mencionar. No agregó contexto sobre eso. Revísalo antes de enviar.` }
        : { agente: 'Cuidado', tipo: 'hecho', hecho: 'No encontró a nadie que la familia pidió no mencionar.' },
      { agente: 'Voz', tipo: 'hecho', hecho: 'Dejó el contexto listo. La grabación en voz aún no está conectada.' },
    ];
    return { contexto, pasos, alerta: vetados.length > 0 };
  }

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

  const listaAgentes = (pasos, hasta = pasos.length) => `<ol class="mc-agentes">${pasos.map((p, i) => {
    const clase = i > hasta ? 'es-espera' : i === hasta ? 'es-activo' : p.tipo === 'veto' ? 'es-veto' : 'es-hecho';
    const icono = i === hasta ? 'otra' : p.tipo === 'veto' ? 'escudo' : 'listo';
    return `<li class="mc-agente ${clase}"><span class="mc-agente__punto">${ico(icono)}</span>
      <div><div class="mc-agente__nombre">${esc(p.agente)}</div><div class="mc-agente__hecho">${i > hasta ? 'En espera' : i === hasta ? 'Trabajando…' : esc(p.hecho)}</div></div></li>`;
  }).join('')}</ol>`;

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
            <button class="mc-boton mc-boton--chico mc-boton--suave" data-accion="editar-contexto" data-id="${esc(m.id)}">${ico('lapiz')}Corregir contexto</button>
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
    const opciones = E.familia.filter((f) => !f.vetado);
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
            <label for="texto">¿Qué dice el mensaje?</label>
            <textarea id="texto" name="texto" rows="3" placeholder="Hola, mami, ¿cómo estás?"></textarea>
            <span class="mc-campo__ayuda">Por ahora escríbelo: la transcripción automática aún no está conectada.</span>
          </div>
          <button class="mc-boton mc-boton--grande mc-boton--ancho">Preparar mensaje</button>
        </form>
      </div>`;
  };

  function vistaPreparando() {
    return `<div class="enviar">${pasosEnviar(2)}
      <section class="mc-tarjeta mc-tarjeta--alta mc-pila">
        <div><h1 class="mc-subtitulo">Preparando tu mensaje</h1><p class="mc-texto-2">Cada agente hace su parte. Tú no tienes que hacer nada.</p></div>
        ${listaAgentes(borrador.pasos, borrador.avance)}
      </section></div>`;
  }

  function vistaRevisar() {
    const f = fam(borrador.de);
    return `<div class="enviar">${pasosEnviar(3)}
      <form class="mc-tarjeta mc-tarjeta--alta mc-pila" data-form="confirmar">
        <div><h1 class="mc-subtitulo">Así lo verá ${esc(E.persona.nombre)}</h1><p class="mc-texto-2">Primero el contexto, luego tu mensaje.</p></div>
        ${borrador.alerta ? `<div class="mc-aviso" style="background:var(--mc-veto-fondo);color:var(--mc-veto);box-shadow:none">${ico('escudo')}<span>${esc(borrador.pasos[2].hecho)}</span></div>` : ''}
        <div class="mc-fila">${retrato(f, 'mc-retrato--anillo')}<div><div class="mc-persona__nombre">${esc(f.nombre)}</div><div class="mc-persona__lazo">${esc(borrador.archivo || 'Mensaje escrito')}</div></div></div>
        <div class="mc-campo">
          <label for="ctx">Lo que verá primero</label>
          <textarea id="ctx" name="contexto" rows="2" required>${esc(borrador.contexto)}</textarea>
          <span class="mc-campo__ayuda">Puedes corregirlo. Frases cortas y sólo datos ciertos.</span>
        </div>
        ${borrador.texto ? `<p>«${esc(borrador.texto)}»</p>` : ''}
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
        <a class="mc-boton mc-boton--chico mc-boton--suave" href="../app/" target="_blank" rel="noopener">${ico('oir')}Abrir su pantalla</a>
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

      <p class="mc-mini mc-texto-2" style="text-align:center">Familia de ejemplo. <button data-accion="restaurar" style="border:0;background:none;font:inherit;font-weight:800;color:var(--mc-coral-700);cursor:pointer;text-decoration:underline">Restaurar los datos de ejemplo</button></p>`;
  };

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
    descartar: () => { borrador = null; location.hash = '#/inicio'; },
    'oir-audio': async (b) => {
      const blob = await window.MC_AUDIOS.leer(b.dataset.id);
      if (!blob) { aviso('Ese audio no está en este navegador.'); return; }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.play().catch(() => aviso('No se pudo reproducir el audio.'));
    },
    'auto-oir': (b) => { E.ajustes.autoOir = b.checked; guardar(); aviso(b.checked ? 'Los mensajes sonarán solos al llegar.' : 'Los mensajes esperarán a que los abra.'); },
    restaurar: () => { E = window.MC_SEMILLA(); guardar(); pintar(); aviso('Datos de ejemplo restaurados.'); },
    'copiar-resumen': async () => {
      try { await navigator.clipboard.writeText(resumenTexto()); aviso('Resumen copiado.'); }
      catch { aviso('No se pudo copiar aquí. Selecciona el texto de «Lo que se copia».'); }
    },
  };

  const formularios = {
    enviar: (datos) => {
      const texto = String(datos.get('texto') || '').trim();
      const archivo = datos.get('audio');
      const nombreArchivo = archivo && archivo.name ? archivo.name : '';
      if (!texto && !nombreArchivo) { aviso('Sube una nota de voz o escribe el mensaje.'); return; }
      const armado = armarContexto(datos.get('de'), texto);
      borrador = { paso: 2, avance: 0, de: datos.get('de'), texto, archivo: nombreArchivo, blob: nombreArchivo ? archivo : null, ...armado };
      pintar();
      const avanzar = () => {
        if (!borrador || borrador.paso !== 2) return;
        borrador.avance += 1;
        if (borrador.avance >= borrador.pasos.length) borrador.paso = 3;
        pintar();
        if (borrador.paso === 2) setTimeout(avanzar, 750);
      };
      setTimeout(avanzar, 750);
    },
    confirmar: async (datos) => {
      const m = {
        id: `m${uid()}`, de: borrador.de, tipo: 'voz', seg: 0, cuando: new Date().toISOString(),
        estado: 'pendiente', veces: 0, texto: borrador.texto,
        contexto: String(datos.get('contexto')).trim(), pasos: borrador.pasos,
      };
      // El audio se guarda antes que el mensaje, para que la pantalla de la
      // persona lo encuentre en cuanto el mensaje aparezca.
      if (borrador.blob) m.audio = await window.MC_AUDIOS.guardar(m.id, borrador.blob);
      E.mensajes.push(m);
      borrador = null;
      await guardar();
      location.hash = `#/mensaje/${m.id}`;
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
    contexto: (datos, form) => {
      const m = E.mensajes.find((x) => x.id === form.dataset.id);
      m.contexto = String(datos.get('contexto')).trim();
      m.pasos = [...m.pasos, { agente: 'Familia', tipo: 'hecho', hecho: 'Corrigió el contexto a mano.' }];
      cerrarYPintar('Contexto corregido.');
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
    guardar();
    $('#dialogo').close();
    pintar();
    aviso(texto);
  }

  /* ——— Navegación y pintado ——— */
  const MENU = [
    ['inicio', 'casa', 'Inicio'],
    ['mensajes', 'sobre', 'Mensajes'],
    ['expediente', 'libro', 'Expediente'],
    ['bitacora', 'bitacora', 'Bitácora'],
  ];

  function ruta() {
    const [, nombre = 'inicio', id] = location.hash.split('/');
    return { nombre: vistas[nombre] ? nombre : 'inicio', id };
  }

  function pintar() {
    const r = ruta();
    const activa = r.nombre === 'mensaje' ? 'mensajes' : r.nombre;
    const sinOir = E.mensajes.filter((m) => m.estado === 'pendiente').length;
    const actual = (n) => (n === activa ? 'aria-current="page"' : '');

    $('#menu').innerHTML = MENU.map(([n, i, t]) => `<a href="#/${n}" ${actual(n)}>${ico(i)}${t}${n === 'mensajes' && sinOir ? `<span class="mc-chip mc-chip--pide">${sinOir}</span>` : ''}</a>`).join('')
      + `<a class="mc-boton" href="#/enviar" style="margin-top:var(--mc-4);color:#fff">${ico('mic')}Enviar un mensaje</a>`;

    const [a, b, c, d] = MENU;
    const enlace = ([n, i, t]) => `<a href="#/${n}" ${actual(n)} aria-label="${t}">${ico(i)}</a>`;
    $('#abajo').innerHTML = `${enlace(a)}${enlace(b)}<a class="mc-redondo" href="#/enviar" aria-label="Enviar un mensaje" style="color:#fff;background:var(--mc-coral-600);width:56px;height:56px">${ico('mic')}</a>${enlace(c)}${enlace(d)}`;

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

  // La pantalla de la persona escribe en el mismo almacén desde otra pestaña:
  // cuando escucha o responde, el portal se actualiza solo.
  window.addEventListener('storage', async (ev) => {
    if (ev.key !== CLAVE || borrador || $('#dialogo').open) return;
    const nuevo = await almacen.leer();
    if (nuevo) { E = nuevo; E.ajustes ??= { autoOir: false }; pintar(); }
  });

  document.addEventListener('change', (ev) => {
    const cambio = ev.target.closest('[data-accion-cambio]');
    if (cambio) { acciones[cambio.dataset.accionCambio]?.(cambio); return; }
    if (ev.target.matches('#soltar input[type="file"]')) {
      const archivo = ev.target.files[0];
      if (archivo) $('#soltar-nombre').textContent = archivo.name;
    }
  });

  window.addEventListener('hashchange', () => {
    if (ruta().nombre !== 'enviar') borrador = null;
    pintar();
    $('#vista').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });

  (async () => {
    const guardado = await almacen.leer();
    E = guardado && guardado.version === 1 ? guardado : window.MC_SEMILLA();
    E.ajustes ??= { autoOir: false };
    pintar();
  })();
})();
