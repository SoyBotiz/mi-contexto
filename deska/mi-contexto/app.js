// Mi Contexto dentro de Deska: escribir un mensaje y ver a los agentes prepararlo,
// preguntar al expediente y seguir qué escuchó la persona. La voz se graba en el
// sitio (un panel no tiene micrófono); aquí todo va por escrito.
const API = 'https://micontexto.frontera42.com/api';
const AGENTES = ['Escucha', 'Contexto', 'Cuidado', 'Voz'];
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let llave = null;      // la sesión de este panel; vive en deska.storage
let B = null;          // la semana en hechos contados (sólo quien armó la familia)
let tema = '';         // el recuerdo elegido para escribirle hoy
let E = null;          // el estado de la familia, como lo da el servidor
let vista = 'inicio';  // inicio | escribir | cuidado
let borrador = null;   // el mensaje que se está preparando
let consulta = null;   // la última respuesta de Memoria
let error = '';
let sonando = null;
let bocina = null;
let tituloPuesto = '';
let vistos = null;     // estados ya vistos, para avisar sólo de lo nuevo

async function pedir(metodo, ruta, cuerpo, form) {
  const ctl = new AbortController();
  const reloj = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(`${API}/${ruta}`, {
      method: metodo, signal: ctl.signal,
      headers: { ...(llave ? { 'X-Llave': llave } : {}), ...(cuerpo && !form ? { 'Content-Type': 'application/json' } : {}) },
      body: form ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    if (r.status === 401) { await salir(); throw new Error('La sesión terminó. Vuelve a entrar.'); }
    const dato = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(dato.detail || 'No se pudo. Prueba otra vez.');
    return dato;
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'Tardó demasiado. Prueba otra vez.' : e.message === 'Failed to fetch' ? 'No hay conexión con Mi Contexto.' : e.message);
  } finally { clearTimeout(reloj); }
}

const fam = (id) => E.familia.find((f) => f.id === id) || { nombre: '—', lazo: '' };
const ESTADO = { respondio: ['', 'Respondió'], escuchado: ['ok', 'Escuchado'], pendiente: ['pide', 'Sin escuchar'] };

function entrada() {
  return `<h1>Mi Contexto</h1>
    <p class="tenue">No es un chat. Cada mensaje de la familia llega con su contexto: antes de oírlo, tu familiar oye quién le habla y de qué.</p>
    <div class="caja">
      <h2>Ya tengo familia en Mi Contexto</h2>
      <p class="mini tenue">En el portal, abre «Expediente» y pide un código para Deska. Dura diez minutos y sirve una vez. Aquí no se escribe ninguna contraseña.</p>
      <form id="vincular" class="fila"><input class="codigo" name="codigo" maxlength="6" autocomplete="off" aria-label="Código de seis letras" required><button class="principal">Entrar</button></form>
    </div>
    <div class="caja">
      <h2>Sólo quiero verlo</h2>
      <p class="mini tenue">Una familia de ejemplo, ficticia. Prueba lo que quieras.</p>
      <button data-a="ejemplo">Ver la familia de ejemplo</button>
    </div>
    <p class="error" role="alert">${esc(error)}</p>`;
}

// El tablero: cómo va su día y su semana, en hechos contados. Escribirle queda a un toque.
const DIAS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
function semana() {
  if (!B) return '';
  const tope = Math.max(1, ...B.dias.map((d) => d.recibidos));
  const barras = B.dias.map((d) => { const dia = new Date(d.dia + 'T12:00:00');
    return `<div class="dia" title="${d.recibidos} recibidos, ${d.escuchados} escuchados, ${d.respondidos} respondidos">
      <div class="dia__barra"><span class="dia__recibidos" style="height:${Math.round(d.recibidos / tope * 100)}%"><span class="dia__oidos" style="height:${d.recibidos ? Math.round(d.escuchados / d.recibidos * 100) : 0}%"></span></span></div>
      <span class="mini ${d.dia === B.hasta ? 'hoy' : 'tenue'}">${DIAS[dia.getDay()]}</span></div>`; }).join('');
  const callados = B.sin_escribir.map((x) => `<li><strong>${esc(x.nombre)}</strong> <span class="tenue">${x.dias === null ? 'aún no le escribe' : `hace ${x.dias} ${x.dias === 1 ? 'día' : 'días'}`}</span></li>`).join('');
  const q = B.preguntas;
  return `<div class="caja"><h2>Su semana</h2>
      <div class="semana" role="img" aria-label="Mensajes de los últimos siete días">${barras}</div>
      <p class="mini"><span class="punto"></span>${B.recibidos} recibidos · <span class="punto ok"></span>${B.escuchados} escuchados · ${B.respondidos} respondidos</p>
      ${B.oyo_otra_vez ? `<p class="mini tenue">Volvió a oír ${B.oyo_otra_vez} ${B.oyo_otra_vez === 1 ? 'mensaje' : 'mensajes'}.${B.responde_mas ? ` Responde más ${esc(B.responde_mas)}.` : ''}</p>` : ''}</div>
    <div class="caja"><h2>Quién no le ha escrito</h2>${callados ? `<ul class="lista">${callados}</ul>` : '<p class="mini tenue">Todos le escribieron en los últimos dos días.</p>'}</div>
    <div class="caja"><h2>Lo que se preguntó en Cuidados</h2>${q.total ? `${q.temas.length ? `<ul class="lista">${q.temas.map((t) => `<li><strong>${esc(t.tema)}</strong> <span class="tenue">${t.veces} ${t.veces === 1 ? 'vez' : 'veces'}</span></li>`).join('')}</ul>` : ''}
      ${q.sin_respuesta ? `<p class="mini">${q.sin_respuesta} ${q.sin_respuesta === 1 ? 'pregunta no estaba' : 'preguntas no estaban'} en el expediente.</p>` : ''}` : '<p class="mini tenue">Esta semana no hubo preguntas.</p>'}</div>`;
}
// Un recuerdo del expediente por día, por turno: para no quedarse sin saber qué contarle.
function recuerdoDeHoy() {
  const vetados = E.familia.filter((f) => f.vetado).map((f) => f.nombre.toLowerCase());
  const temas = (E.vetos || []).map((v) => v.toLowerCase());
  const libres = (E.anecdotas || []).filter((a) => { const t = `${a.titulo} ${a.texto}`.toLowerCase(); return !vetados.some((n) => t.includes(n)) && !temas.some((v) => t.includes(v)); });
  return libres.length ? libres[Math.floor(Date.now() / 864e5) % libres.length] : null;
}
function inicio() {
  const hoy = new Date().toDateString();
  const delDia = E.mensajes.filter((m) => new Date(m.cuando).toDateString() === hoy && ESTADO[m.estado]);
  const oidos = delDia.filter((m) => m.estado !== 'pendiente').length;
  const mio = delDia.some((m) => m.de === E.yo);
  const lista = [...E.mensajes].filter((m) => ESTADO[m.estado]).sort((a, b) => b.cuando.localeCompare(a.cuando)).slice(0, 6);
  const r = recuerdoDeHoy();
  return `<div class="fila entre"><h1>${delDia.length ? `Hoy ${esc(E.persona.nombre)} escuchó ${oidos} de ${delDia.length} ${delDia.length === 1 ? 'mensaje' : 'mensajes'}` : `Hoy ${esc(E.persona.nombre)} no ha recibido mensajes`}</h1><button class="enlace mini" data-a="salir">Salir</button></div>
    <p class="${mio ? 'tenue' : 'pendiente'}">${mio ? 'Ya le escribiste hoy.' : 'Hoy todavía no le escribes.'}</p>
    ${r && !mio ? `<div class="caja hoy"><p class="mini tenue">Para hoy, del expediente</p><p><strong>Cuéntale de «${esc(r.titulo)}»</strong></p><button class="principal" data-a="escribir" data-tema="${esc(r.titulo)}">Escribirle sobre esto</button></div>` : ''}
    <div class="fila"><button ${r && !mio ? '' : 'class="principal"'} data-a="escribir">Escribirle un mensaje</button><button data-a="cuidado">Preguntar al expediente</button></div>
    ${semana()}
    <details class="caja"><summary><strong>Últimos mensajes</strong></summary>${lista.map((m) => { const f = fam(m.de); return `<div class="mensaje">
        ${f.foto ? `<img src="${esc(f.foto)}" alt="">` : `<span class="inicial">${esc(f.nombre[0])}</span>`}
        <div><strong>${esc(f.nombre)}</strong><p class="mini tenue">${esc(m.texto)}</p>${m.respuesta ? `<p class="mini">↩ ${esc(m.respuesta.texto)}</p>` : ''}</div>
        <span class="chip ${ESTADO[m.estado][0]}">${ESTADO[m.estado][1]}</span></div>`; }).join('') || '<p class="tenue">Aún no hay mensajes.</p>'}</details>
    ${B ? `<p class="mini tenue">${esc(B.nota)}</p>` : ''}
    <button class="enlace mini" data-a="sitio">Abrir el sitio para grabar con voz</button>
    <p class="error" role="alert">${esc(error)}</p>`;
}

function escribir() {
  const volver = '<button class="enlace mini" data-a="inicio">← Inicio</button>';
  if (!borrador) return `${volver}<h1>Mensaje para ${esc(E.persona.nombre)}</h1>
    ${tema ? `<p class="tenue">Sobre «${esc(tema)}». Con tus palabras.</p>` : ''}
    <form id="mensaje" class="caja"><textarea name="texto" rows="4" maxlength="2000" required placeholder="Escríbelo como se lo dirías."></textarea>
      <p class="mini tenue">Cuatro agentes leen tu mensaje y le arman su contexto: quién le habla y de qué, sólo con datos del expediente. Revisan que no toque lo que la familia pidió no mencionar y lo dicen en voz.</p>
      <button class="principal">Preparar mensaje</button></form><p class="error" role="alert">${esc(error)}</p>`;
  const hechos = borrador.pasos || [], listo = borrador.estado !== 'preparando';
  const pasos = `<div class="caja pasos">${AGENTES.map((a, i) => { const p = hechos.find((x) => x.agente === a);
    return `<div class="paso ${p ? '' : i === hechos.length && !listo ? 'ahora' : 'espera'}"><i>${p ? '✓' : i + 1}</i><div><strong>${a}</strong><p class="mini tenue">${esc(p ? p.hecho : i === hechos.length && !listo ? 'Trabajando…' : '')}</p></div></div>`; }).join('')}</div>`;
  if (!listo) return `${volver}<h1>Preparando tu mensaje</h1>${pasos}`;
  if (borrador.estado === 'detenido') return `${volver}<h1>Este mensaje no se envió</h1>
    <p class="aviso">${esc(borrador.motivo_alerta || 'Toca algo que la familia pidió no mencionar.')}</p>${pasos}
    <button class="principal" data-a="otro">Escribir otro</button>`;
  if (borrador.estado !== 'borrador') return `${volver}<h1>Enviado</h1><p>${esc(E.persona.nombre)} lo oirá cuando abra su pantalla. Aquí verás cuando lo escuche.</p>
    <div class="fila"><button class="principal" data-a="inicio">Volver al inicio</button><button data-a="otro">Escribir otro</button></div>`;
  return `${volver}<h1>Así lo oirá ${esc(E.persona.nombre)}</h1>
    <div class="caja"><p class="mini tenue">Primero, el contexto${borrador.voz ? ', en voz' : ''}:</p><p class="contexto">${esc(borrador.contexto)}</p>
      <p class="mini tenue">Después, tu mensaje:</p><p>«${esc(borrador.texto)}»</p>
      ${borrador.voz ? `<button data-a="oir">${sonando ? 'Detener' : 'Oír cómo suena el contexto'}</button>` : '<p class="mini tenue">La voz no está conectada: el contexto irá escrito.</p>'}</div>
    ${pasos}
    <div class="fila"><button class="principal" data-a="enviar">Enviar</button><button data-a="descartar">Descartar</button></div><p class="error" role="alert">${esc(error)}</p>`;
}

const SELLO = { sabe: ['ok', 'Está en el expediente'], no_sabe: ['pide', 'No está en el expediente'], vetado: ['veto', 'No se menciona'] };
function cuidado() {
  return `<button class="enlace mini" data-a="inicio">← Inicio</button><h1>¿Qué te está preguntando ${esc(E.persona.nombre)}?</h1>
    <form id="pregunta" class="caja"><input name="texto" maxlength="400" required placeholder="Me pregunta por su gato"><button class="principal">Preguntar</button>
      <p class="mini tenue">Memoria contesta sólo con lo que la familia escribió. Si no está, lo dice.</p></form>
    ${consulta ? `<div class="caja"><p class="tenue">«${esc(consulta.pregunta)}»</p><span class="chip ${(SELLO[consulta.estado] || SELLO.no_sabe)[0]}" style="align-self:flex-start">${(SELLO[consulta.estado] || SELLO.no_sabe)[1]}</span>
      <p class="contexto">${esc(consulta.respuesta)}</p>${(consulta.fuentes || []).length ? `<p class="mini tenue">Así lo escribió la familia en: ${esc(consulta.fuentes.join(', '))}</p>` : ''}</div>` : ''}
    <p class="error" role="alert">${esc(error)}</p>`;
}

function pintar() {
  $('#vista').innerHTML = !llave || !E ? entrada() : vista === 'escribir' ? escribir() : vista === 'cuidado' ? cuidado() : inicio();
  const sin = E ? E.mensajes.filter((m) => m.estado === 'pendiente').length : 0;
  const titulo = E ? (sin ? `${sin} sin escuchar` : `${E.persona.nombre} está al día`) : 'Mi Contexto';
  if (titulo !== tituloPuesto) { tituloPuesto = titulo; deska.setTitle(titulo).catch(() => {}); }
}

// Avisa cuando la persona escucha o responde un mensaje: es lo que la familia espera saber.
function avisar(nuevo) {
  const ahora = Object.fromEntries(nuevo.mensajes.map((m) => [m.id, m.estado]));
  if (vistos) for (const m of nuevo.mensajes) {
    if (vistos[m.id] === 'pendiente' && m.estado !== 'pendiente' && ESTADO[m.estado]) {
      deska.notify({ title: 'Mi Contexto', body: `${nuevo.persona.nombre} ${m.estado === 'respondio' ? 'respondió' : 'escuchó'} el mensaje de ${(nuevo.familia.find((f) => f.id === m.de) || {}).nombre || 'la familia'}.` }).catch(() => {});
    }
  }
  vistos = ahora;
}
async function cargar() {
  const nuevo = await pedir('GET', 'estado');
  avisar(nuevo); E = nuevo;
  B = nuevo.rol === 'admin' ? await pedir('GET', 'bitacora').catch(() => null) : null;
}
async function salir() { llave = null; E = null; B = null; vistos = null; borrador = null; await deska.storage.set('llave', null).catch(() => {}); }
async function entrar(nueva) { llave = nueva; await deska.storage.set('llave', nueva).catch(() => {}); await cargar(); vista = 'inicio'; }

async function seguir(id) {
  // El servidor va anotando el paso de cada agente; se consulta hasta que terminan.
  for (let i = 0; i < 90 && borrador?.id === id; i++) {
    await new Promise((r) => setTimeout(r, 900));
    try { borrador = await pedir('GET', `mensajes/${id}`); } catch (e) { error = e.message; break; }
    pintar();
    if (borrador.estado !== 'preparando') break;
  }
}

const acciones = {
  ejemplo: async () => entrar((await pedir('GET', 'demo')).llave),
  salir: async () => { await pedir('POST', 'salir').catch(() => {}); await salir(); },
  inicio: async () => { vista = 'inicio'; borrador = null; await cargar(); },
  escribir: (b) => { vista = 'escribir'; borrador = null; tema = b?.dataset.tema || ''; },
  otro: () => { borrador = null; },
  cuidado: () => { vista = 'cuidado'; },
  sitio: () => deska.openUrl('https://micontexto.frontera42.com/web/'),
  descartar: async () => { await pedir('DELETE', `mensajes/${borrador.id}`); borrador = null; },
  enviar: async () => { await pedir('POST', `mensajes/${borrador.id}/enviar`, { contexto: borrador.contexto, texto: borrador.texto }); borrador = { ...borrador, estado: 'pendiente' }; await cargar(); },
  oir: async () => {
    if (sonando) { sonando.stop(); sonando = null; return; }
    // El audio pide llave, así que se baja con fetch y se toca desde memoria (sin dirección que cargar).
    const r = await fetch(`${API}/audios/c-${borrador.id}`, { headers: { 'X-Llave': llave } });
    if (!r.ok) throw new Error('La voz aún no está lista.');
    bocina = bocina || new AudioContext();
    const fuente = bocina.createBufferSource();
    fuente.buffer = await bocina.decodeAudioData(await r.arrayBuffer());
    fuente.connect(bocina.destination);
    fuente.onended = () => { if (sonando === fuente) { sonando = null; pintar(); } };
    fuente.start(); sonando = fuente;
  },
};
const formularios = {
  vincular: async (d) => entrar((await pedir('POST', 'vinculo/entrar', { codigo: d.get('codigo') })).llave),
  mensaje: async (d) => { const f = new FormData(); f.append('texto', d.get('texto')); borrador = await pedir('POST', 'mensajes', f, true); seguir(borrador.id); },
  pregunta: async (d) => { const f = new FormData(); f.append('texto', d.get('texto')); consulta = (await pedir('POST', 'cuidado/pregunta', f, true)).consulta; },
};

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  error = ''; b.disabled = true;
  try { await acciones[b.dataset.a](b); } catch (e) { error = e.message; }
  pintar();
});
document.addEventListener('submit', async (ev) => {
  ev.preventDefault(); // en un panel los formularios no navegan
  const f = ev.target; error = '';
  f.querySelector('button').disabled = true;
  try { await formularios[f.id](new FormData(f)); } catch (e) { error = e.message; }
  pintar();
});

await deska.ready();
llave = (await deska.storage.get('llave').catch(() => null)) || null;
if (llave) { try { await cargar(); } catch (e) { error = e.message; } }
pintar();
// Se refresca sólo mientras alguien ve el panel.
let reloj = null;
const latir = () => { clearInterval(reloj); if (deska.visible) reloj = setInterval(async () => { if (llave && E && vista === 'inicio') { try { await cargar(); pintar(); } catch { /* se reintenta */ } } }, 20000); };
deska.on('visibility', latir); latir();
