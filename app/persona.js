/* Mi Contexto — pantalla de la persona.
   Una cosa a la vez: llega un mensaje, se dice quién lo manda, se oye,
   y se ofrecen dos acciones. Reglas en docs/memoria-deteriorada.md.

   Se abre con el enlace o QR que la familia genera en el portal. Los
   mensajes llegan del servidor. El contexto suena con la voz que grabó el
   agente Voz; si no la hay, con la voz del aparato. */
(() => {
  'use strict';

  const api = window.MC_API('app');
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => `<svg class="mc-icono" aria-hidden="true"><use href="#i-${n}"/></svg>`;

  let E = null;        // lo que el servidor le muestra a la persona
  let fase = 'inicio'; // inicio · guardados · guardado · oyendo · listo · grabando · enviando · enviada · fallo
  let gQuien = '';     // en «guardado»: de quién son los mensajes
  let gHoja = 0;       // en «guardados»: qué hoja de retratos (seis por hoja)
  let gCual = 0;       // en «guardado»: cuál de sus mensajes
  let porque = '';     // por qué falló: 'oir' (micrófono) o 'mandar' (conexión)
  let actual = null;   // id del mensaje en curso
  let dicho = false;   // ya terminó el contexto y suena el mensaje
  let turno = 0;       // invalida audio pendiente al cambiar de pantalla
  let grabadora = null;
  let sonando = null;

  const fam = (id) => E.familia.find((f) => f.id === id);
  const mensaje = () => E.mensajes.find((m) => m.id === actual);
  const pendientes = () => E.mensajes.filter((m) => m.estado === 'pendiente').sort((a, b) => a.cuando.localeCompare(b.cuando));
  const oidos = () => E.mensajes.filter((m) => m.estado !== 'pendiente');
  // El último que oyó de verdad, no el más nuevo por fecha de envío: «otra vez» repite ése.
  const cuandoOyo = (m) => m.oido || m.cuando;
  const ultimoOido = () => oidos().sort((a, b) => cuandoOyo(b).localeCompare(cuandoOyo(a)))[0];
  // Mensajes guardados: una cara por persona, siempre en el orden en que la familia está anotada.
  // Las caras no cambian de lugar según quién escribió último: se reconoce por posición, no hay que buscar.
  const suyos = (id) => E.mensajes.filter((m) => m.de === id).sort((a, b) => b.cuando.localeCompare(a.cuando));
  const guardados = () => E.familia.map((f) => ({ f, suyos: suyos(f.id) })).filter((g) => g.suyos.length);
  const POR_HOJA = 6;
  const quien = (f) => `${f.nombre}, tu ${f.lazo}`;
  // En voz se dice el contexto completo. En pantalla el título ya dice quién
  // manda el mensaje, así que sólo se escribe lo que sigue: el dato.
  const enPantalla = (m) => {
    const resto = m.contexto.replace(/^Este mensaje te lo manda [^.]*\.\s*/, '');
    return resto === m.contexto ? m.contexto : resto;
  };

  // Orientación sin preguntar: qué día es y qué parte del día, siempre a la vista.
  // Sirve igual a quien perdió la cuenta de los días por una enfermedad, un golpe o una temporada difícil.
  const parte = (h) => (h < 12 ? 'la mañana' : h < 19 ? 'la tarde' : 'la noche');
  function hoyEs() {
    const d = new Date();
    const dia = d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
    return [`${dia.charAt(0).toUpperCase()}${dia.slice(1)}`, `Es de ${parte(d.getHours()).replace('la ', '')}`];
  }
  // Cuándo llegó el mensaje, dicho como se dice en casa.
  function llego(iso) {
    const t = new Date(iso), hoy = new Date();
    const dias = Math.round((new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
    if (dias === 0) return `hoy en ${parte(t.getHours())}`;
    if (dias === 1) return 'ayer';
    if (dias < 7) return `el ${t.toLocaleDateString('es-MX', { weekday: 'long' })}`;
    return 'hace unos días';
  }

  /* ——— Sonido ——— */
  let ctxAudio;
  function tic() {
    try {
      ctxAudio ??= new (window.AudioContext || window.webkitAudioContext)();
      const o = ctxAudio.createOscillator(), g = ctxAudio.createGain();
      o.frequency.value = 620;
      g.gain.setValueAtTime(0.06, ctxAudio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctxAudio.currentTime + 0.12);
      o.connect(g).connect(ctxAudio.destination);
      o.start();
      o.stop(ctxAudio.currentTime + 0.13);
    } catch { /* sin sonido */ }
  }

  function callar() {
    turno += 1;
    try { window.speechSynthesis?.cancel(); } catch { /* nada */ }
    if (sonando) { sonando.pause(); sonando = null; }
  }

  // Voz del navegador, provisional. Nunca deja la pantalla esperando:
  // si la voz no avisa que terminó, se sigue después de un tiempo acorde al texto.
  function decir(texto) {
    return new Promise((ok) => {
      let fin = false;
      const cerrar = () => { if (!fin) { fin = true; ok(); } };
      const tope = setTimeout(cerrar, 1500 + texto.length * 95);
      try {
        const u = new SpeechSynthesisUtterance(texto);
        u.lang = 'es-MX';
        u.rate = E?.ajustes?.vozLenta ? 0.75 : 0.92;
        const voz = speechSynthesis.getVoices().find((v) => v.lang.startsWith('es'));
        if (voz) u.voice = voz;
        u.onend = () => { clearTimeout(tope); cerrar(); };
        u.onerror = () => { /* se espera el tope: el texto sigue en pantalla */ };
        speechSynthesis.speak(u);
      } catch { /* se espera el tope */ }
    });
  }

  // `lenta` sólo se usa con el contexto: la voz de la familia no se toca.
  function tocar(blob, lenta = false) {
    return new Promise((ok) => {
      const url = URL.createObjectURL(blob);
      sonando = new Audio(url);
      if (lenta) { sonando.preservesPitch = true; sonando.playbackRate = 0.82; }
      const cerrar = () => { URL.revokeObjectURL(url); ok(); };
      sonando.onended = cerrar;
      sonando.onerror = cerrar;
      sonando.play().catch(cerrar);
    });
  }

  // De 9 de la noche a 8 de la mañana los mensajes llegan, pero no suenan solos.
  const deNoche = () => !!E.ajustes?.silencioNoche && (new Date().getHours() >= 21 || new Date().getHours() < 8);

  /* ——— Acciones ——— */
  async function oir(id) {
    callar();
    const mio = turno;
    actual = id;
    fase = 'oyendo';
    dicho = false;
    const m = mensaje();
    if (m.estado === 'pendiente') m.estado = 'escuchado';
    pintar();
    // Se avisa al servidor sin detener nada: oír no depende de la conexión.
    api.json('POST', `mensajes/${id}/oido`).then(recibir).catch(() => {});
    const voz = m.voz ? await api.audio(`c-${id}`, m.contexto) : null;
    if (mio !== turno) return;
    if (voz) await tocar(voz, !!E.ajustes?.vozLenta); else await decir(m.contexto);
    if (mio !== turno) return;
    dicho = true;
    pintar();
    const audio = m.audio ? await api.audio(id) : null;
    if (mio !== turno) return;
    if (audio) await tocar(audio); else if (m.texto) await decir(m.texto);
    if (mio !== turno) return;
    fase = 'listo';
    pintar();
    // En vez de dejar sólo un botón, se le pregunta: en voz y por escrito.
    const invita = m.voz ? await api.audio(`p-${id}`) : null;
    if (mio !== turno || fase !== 'listo') return;
    if (invita) await tocar(invita, !!E.ajustes?.vozLenta);
  }

  async function grabar() {
    callar();
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const trozos = [];
      const inicio = Date.now();
      grabadora = new MediaRecorder(flujo);
      grabadora.ondataavailable = (ev) => { if (ev.data.size) trozos.push(ev.data); };
      grabadora.onstop = async () => {
        flujo.getTracks().forEach((t) => t.stop());
        const id = actual;
        const seg = Math.max(1, Math.round((Date.now() - inicio) / 1000));
        const tipo = grabadora.mimeType || 'audio/webm';
        grabadora = null;
        const datos = new FormData();
        datos.append('seg', String(seg));
        datos.append('audio', new Blob(trozos, { type: tipo }), 'respuesta');
        // Mientras sube, la pantalla lo dice: sin esto parece que el botón no hizo nada.
        fase = 'enviando';
        pintar();
        try {
          recibir(await api.json('POST', `mensajes/${id}/respuesta`, datos));
          fase = 'enviada';
        } catch {
          fase = 'fallo'; porque = 'mandar';
        }
        pintar();
      };
      grabadora.start();
      fase = 'grabando';
    } catch {
      fase = 'fallo'; porque = 'oir';
    }
    pintar();
  }

  const acciones = {
    inicio: () => { callar(); if (grabadora) { grabadora.onstop = null; try { grabadora.stop(); } catch { /* nada */ } grabadora = null; } fase = 'inicio'; actual = null; pintar(); },
    oir: (b) => oir(b.dataset.id || actual),
    // Guardados: una persona a la vez y un mensaje a la vez; siempre con un toque.
    guardados: () => { callar(); fase = 'guardados'; gHoja = 0; actual = null; pintar(); },
    'mas-personas': () => { gHoja += 1; pintar(); },
    'sus-mensajes': (b) => { fase = 'guardado'; gQuien = b.dataset.id; gCual = 0; pintar(); },
    'otro-mensaje': () => { gCual += 1; pintar(); },
    grabar,
    terminar: () => { try { grabadora?.stop(); } catch { fase = 'fallo'; pintar(); } },
  };

  /* ——— Pintado ——— */
  function retrato(f, chico = false) {
    const foto = f?.foto ? `style="background-image:url('${esc(f.foto)}')"` : '';
    return `<span class="mc-retrato ${f?.tono ? `mc-retrato--${esc(f.tono)}` : ''} p__retrato ${chico === 'par' ? 'p__retrato--par' : chico ? 'p__retrato--chico' : ''}" ${foto} role="img" aria-label="${esc(f?.nombre)}">${f?.foto ? '' : esc((f?.nombre || '?').charAt(0).toUpperCase())}</span>`;
  }
  const onda = (viva) => `<span class="mc-onda p__onda ${viva ? 'es-viva' : ''}" aria-hidden="true">${'<i></i>'.repeat(14)}</span>`;
  const boton = (accion, icono, texto, segundo = false, id = '') =>
    `<button class="mc-boton p__boton ${segundo ? 'p__boton--segundo' : ''}" data-accion="${accion}" ${id ? `data-id="${esc(id)}"` : ''}>${ico(icono)}${esc(texto)}</button>`;
  const dato = (m) => (enPantalla(m) ? frase(enPantalla(m)) : '');
  const frase = (t) => `<p class="p__frase ${t.length > 80 ? 'p__frase--larga' : ''}">${esc(t)}</p>`;

  function pantalla() {
    if (!E) {
      return { sinInicio: true, centro: `<h1 class="p__quien">Mi Contexto</h1>${frase('Esta pantalla se abre con el enlace que te dio tu familia.')}`, botones: '' };
    }
    const p = E.persona;
    const nombre = p.apodo || p.nombre;

    if (fase === 'inicio') {
      const sig = pendientes()[0];
      if (sig) {
        const f = fam(sig.de);
        return { centro: `${retrato(f)}<h1 class="p__quien">${esc(quien(f))}</h1>${frase(`Te mandó un mensaje ${llego(sig.cuando)}.`)}`,
          botones: boton('oir', 'oir', 'Oír mensaje', false, sig.id) + (oidos().length ? boton('guardados', 'guardados', 'Mensajes guardados', true) : '') };
      }
      // Sin mensajes nuevos: se dice de quién es el último que oyó, y ése es el que se repite.
      const ult = ultimoOido();
      const fu = ult && fam(ult.de);
      return {
        sinInicio: true,
        centro: `<h1 class="p__quien">Hola, ${esc(nombre)}</h1>${frase('Ahorita no hay mensajes nuevos.')}${fu ? `<div class="p__ultimo">${retrato(fu, true)}<p>El último que oíste es de <b>${esc(quien(fu))}</b>. Te lo mandó ${esc(llego(ult.cuando))}.</p></div>` : ''}`,
        botones: fu ? boton('oir', 'otra', `Oír otra vez el de ${fu.nombre}`, false, ult.id) + boton('guardados', 'guardados', 'Mensajes guardados', true) : '',
      };
    }

    if (fase === 'guardados' || fase === 'guardado') {
      const todos = guardados();
      if (!todos.length) return { centro: `<h1 class="p__quien">Mensajes guardados</h1>${frase('Aquí se guardan los mensajes que ya oíste.')}`, botones: boton('inicio', 'casa', 'Volver al inicio') };
      if (fase === 'guardados') {
        // Excepción a «dos botones por pantalla»: aquí cada retrato se toca. Son caras, no opciones que leer,
        // van en orden fijo y a lo mucho seis por hoja. Ver docs/cruce-ui-ux.md.
        const hojas = Math.ceil(todos.length / POR_HOJA);
        const hoja = gHoja % hojas;
        const caras = todos.slice(hoja * POR_HOJA, (hoja + 1) * POR_HOJA).map((g) => {
          const n = g.suyos.length;
          const nuevo = g.suyos.some((m) => m.estado === 'pendiente');
          return `<button class="p__cara" data-accion="sus-mensajes" data-id="${esc(g.f.id)}">${retrato(g.f, true)}${nuevo ? '<span class="p__nuevo">Nuevo</span>' : ''}<b>${esc(g.f.nombre)}</b><span>tu ${esc(g.f.lazo)}</span><span class="p__cuantos">${n === 1 ? '1 mensaje' : `${n} mensajes`}</span></button>`;
        }).join('');
        return { centro: `<p class="p__rotulo">Mensajes guardados</p>${frase('Toca a quien quieras oír.')}<div class="p__caras ${todos.length > 4 ? 'p__caras--muchas' : ''}">${caras}</div>`,
          botones: hojas > 1 ? boton('mas-personas', 'sigue', 'Ver más personas', true) : '' };
      }
      const g = todos.find((x) => x.f.id === gQuien) || todos[0];
      const i = Math.min(gCual, g.suyos.length - 1);
      const m = g.suyos[i];
      const hayMas = i < g.suyos.length - 1;
      const cuando = m.estado === 'pendiente' ? `Es nuevo. Te lo mandó ${llego(m.cuando)}.` : `Te lo mandó ${llego(m.cuando)}.`;
      return { centro: `<p class="p__rotulo">Mensaje ${i + 1} de ${g.suyos.length} de ${esc(g.f.nombre)}</p>${retrato(g.f, true)}<h1 class="p__quien">${esc(quien(g.f))}</h1>${frase(cuando)}${m.texto && m.estado !== 'pendiente' ? `<p class="p__dicho p__dicho--corto">«${esc(m.texto)}»</p>` : ''}`,
        botones: boton('oir', 'oir', 'Oír este mensaje', false, m.id) + (hayMas ? boton('otro-mensaje', 'sigue', `Ver otro de ${g.f.nombre}`, true) : boton('guardados', 'guardados', 'Ver a otra persona', true)) };
    }

    const m = mensaje();
    const f = fam(m.de);
    // La foto del recuerdo del que habla el mensaje: quieta y con su nombre escrito.
    const recuerdo = m.imagen && ['oyendo', 'listo'].includes(fase)
      ? `<figure class="p__recuerdo"><img src="${esc(m.imagen.foto)}" alt=""><figcaption>${esc(m.imagen.titulo)}</figcaption></figure>` : '';
    // De quién le hablan: su retrato con nombre y lazo, junto a quien manda el mensaje.
    // Una sola imagen extra a la vez: si hay foto de un recuerdo, va esa.
    const n = m.nombrado;
    // Sólo mientras oye: al responder, la pantalla es para lo dicho y los botones,
    // que en un teléfono chico no cabrían con otro retrato (y aquí no se desliza).
    const par = 'par';
    const otro = n && !recuerdo && fase === 'oyendo'
      ? `<figure class="p__nombrado">${retrato(n, par)}<figcaption>${esc(n.nombre)}, tu ${esc(n.lazo)}</figcaption></figure>` : '';
    // Dos retratos juntos van del mismo tamaño, más grandes que junto a una foto.
    const cabeza = `${retrato(f, otro ? par : !!recuerdo)}<h1 class="p__quien">${esc(quien(f))}</h1>`;

    if (fase === 'oyendo') {
      return { centro: `${cabeza}${dato(m)}${recuerdo}${otro}${dicho && m.texto ? `<p class="p__dicho">«${esc(m.texto)}»</p>` : ''}${onda(true)}`, botones: '' };
    }
    // Lo que dijo se queda escrito: para responder no hace falta acordarse.
    if (fase === 'listo') {
      return { centro: `${cabeza}${recuerdo}${m.texto ? `<p class="p__dicho">«${esc(m.texto)}»</p>` : ''}${frase(`¿Quieres decirle algo a ${f.nombre}?`)}`, botones: boton('grabar', 'mic', 'Sí, decirle algo') + boton('oir', 'otra', 'Oír otra vez', true) };
    }
    if (fase === 'grabando') {
      return { centro: `${cabeza}${frase(`Te escucho. Dile algo a ${f.nombre}.`)}${onda(true)}`, botones: boton('terminar', 'listo', 'Ya terminé') };
    }
    if (fase === 'enviando') {
      return { centro: `${cabeza}${frase(`Estoy mandando tu respuesta a ${f.nombre}.`)}`, botones: '' };
    }
    if (fase === 'enviada') {
      const sig = pendientes()[0];
      return {
        centro: `${cabeza}${frase(`Tu respuesta ya va con ${f.nombre}.`)}`,
        botones: sig ? boton('oir', 'oir', `Oír a ${fam(sig.de)?.nombre}`, false, sig.id) : boton('inicio', 'casa', 'Volver al inicio'),
      };
    }
    // fallo: sin culpa y con salida
    return { centro: `${cabeza}${frase(porque === 'mandar' ? 'Tu respuesta no salió. Vamos a intentarlo otra vez.' : 'No pude escucharte. Vamos a intentarlo otra vez.')}`, botones: boton('grabar', 'mic', 'Intentar otra vez') + boton('oir', 'otra', 'Oír el mensaje', true) };
  }

  function pintar() {
    const v = pantalla();
    $('#p').classList.toggle('p--grande', !!E?.ajustes?.letraGrande);
    $('#p').innerHTML = `
      <div class="p__arriba">${v.sinInicio ? '' : `<button class="p__inicio" data-accion="inicio">${ico('casa')}Inicio</button>`}${E ? `<p class="p__hoy">${hoyEs().map((t) => `<span>${esc(t)}</span>`).join('')}</p>` : ''}</div>
      <main class="p__centro" aria-live="polite">${v.centro}</main>
      <div class="p__botones">${v.botones}</div>`;
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-accion]');
    if (!b) return;
    tic();
    acciones[b.dataset.accion]?.(b);
  });

  // Lo que llega del servidor nunca interrumpe: si la persona está oyendo o
  // diciendo algo, la pantalla se queda como está.
  function recibir(nuevo) {
    if (!nuevo) return;
    E = nuevo;
    if (actual && !mensaje()) { callar(); fase = 'inicio'; actual = null; pintar(); }
  }

  async function refrescar() {
    if (!E) return;
    try {
      const nuevo = await api.json('GET', `estado?v=${E.version}`);
      if (!nuevo) return;
      const antes = pendientes()[0]?.id;
      recibir(nuevo);
      if (fase !== 'inicio') return;
      pintar();
      const sig = pendientes()[0];
      // Para que el contexto suene en cuanto toque «Oír mensaje».
      if (sig?.voz) api.audio(`c-${sig.id}`, sig.contexto);
      if (sig && sig.id !== antes && E.ajustes?.autoOir && !deNoche()) oir(sig.id);
    } catch { /* sin conexión: se intenta en la siguiente vuelta */ }
  }

  (async () => {
    try { E = await api.entrar(false); } catch { E = null; }
    if (E && E.rol !== 'persona') E = null; // un enlace de familiar no abre esta pantalla
    pintar();
    const sig = E && pendientes()[0];
    if (sig?.voz) api.audio(`c-${sig.id}`, sig.contexto);
    setInterval(refrescar, 3000);
  })();
})();
