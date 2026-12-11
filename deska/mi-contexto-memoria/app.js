// El expediente de Mi Contexto para los agentes de Deska. Este panel no toca
// internet (un panel con acciones para agentes no puede): la familia trae aquí
// su expediente como archivo, y los agentes lo leen, buscan en él y proponen
// mensajes. Lo que no se menciona se revisa con regla fija, sin modelo.
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const llano = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const palabras = (t) => llano(t).split(/[^a-z0-9ñ]+/).filter((p) => p.length >= 4);
const corta = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

let M = null;        // el expediente traído
let borradores = []; // lo que propusieron los agentes
let aviso = '';
let mcpApagado = false;

// Aquí no hay modelo que entienda «vendió» por «venta», así que la regla peca de
// cuidadosa: un tema se da por tocado si aparecen dos tercios de sus palabras de
// peso (comparadas por su raíz). Una persona, con sólo su nombre.
const raiz = (p) => p.slice(0, 5);
function vetoTocado(texto) {
  const dichas = new Set(palabras(texto).map(raiz));
  return (M?.no_se_menciona || []).find((v) => {
    const p = palabras(v.texto).map(raiz);
    return p.length && p.filter((x) => dichas.has(x)).length >= Math.ceil(p.length * 2 / 3);
  });
}
function buscar(consulta) {
  const q = palabras(consulta);
  return (M?.hechos || []).map((h) => ({ h, n: q.filter((p) => llano(`${h.titulo} ${h.texto}`).includes(p)).length }))
    .filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 5).map((x) => ({ titulo: corta(x.h.titulo, 120), texto: corta(x.h.texto, 700) }));
}

// De la bitácora se guardan sólo números y nombres, recortados.
const entero = (v) => Math.max(0, Math.min(100000, Math.round(Number(v) || 0)));
function bitacoraLimpia(b) {
  if (!b || !Array.isArray(b.dias)) return null;
  return { desde: corta(b.desde, 10), hasta: corta(b.hasta, 10), recibidos: entero(b.recibidos), escuchados: entero(b.escuchados), respondidos: entero(b.respondidos),
    oyo_otra_vez: entero(b.oyo_otra_vez), responde_mas: corta(b.responde_mas, 40),
    sin_escribir: (b.sin_escribir || []).slice(0, 8).map((x) => ({ nombre: corta(x.nombre, 60), dias: x.dias === null ? -1 : entero(x.dias) })),
    temas: ((b.preguntas || {}).temas || []).slice(0, 5).map((t) => ({ tema: corta(t.tema, 120), veces: entero(t.veces) })),
    nota: corta(b.nota, 160) };
}

async function accion(nombre, input) {
  if (!M) return nombre === 'proponer_mensaje' ? { ok: false, error: 'not_found' }
    : nombre === 'buscar_hecho' ? { esta: false, vetado: false, hechos: [] }
    : nombre === 'resumen_de_la_semana' ? { hay: false, nota: 'Aún no hay expediente en este panel.' }
    : { persona: '', instrucciones: 'Aún no hay expediente en este panel. La familia tiene que traerlo.', hechos: [], no_se_menciona: [] };
  if (nombre === 'leer_expediente') return {
    persona: corta(M.persona, 80), instrucciones: corta(M.instrucciones, 600),
    hechos: M.hechos.slice(0, 100).map((h) => ({ titulo: corta(h.titulo, 120), texto: corta(h.texto, 700) })),
    no_se_menciona: M.no_se_menciona.slice(0, 50).map((v) => corta(v.texto, 160)),
  };
  if (nombre === 'resumen_de_la_semana') {
    const b = M.bitacora;
    if (!b) return { hay: false, nota: 'El archivo que trajo la familia no incluye la bitácora. Hay que descargarlo de nuevo.' };
    return { hay: true, desde: b.desde, hasta: b.hasta, recibidos: b.recibidos, escuchados: b.escuchados, respondidos: b.respondidos,
      oyo_otra_vez: b.oyo_otra_vez, responde_mas: b.responde_mas, sin_escribir: b.sin_escribir, temas_preguntados: b.temas, nota: b.nota };
  }
  if (nombre === 'buscar_hecho') {
    if (vetoTocado(input.consulta)) return { esta: false, vetado: true, hechos: [] };
    const hechos = buscar(input.consulta);
    return { esta: hechos.length > 0, vetado: false, hechos };
  }
  if (vetoTocado(input.texto)) return { ok: false, error: 'invalid' };
  borradores = [...borradores, { id: Date.now().toString(36), de: corta(input.de, 60), texto: corta(input.texto, 600), cuando: new Date().toISOString() }].slice(-30);
  await deska.storage.set('borradores', borradores);
  if (deska.place !== 'connector') pintar();
  return { ok: true, revision: String(borradores.length) };
}

// Se escucha antes de ready(): la página pudo abrirse escondida para contestar una llamada.
deska.on('agent.action', async ({ callId, action, input }) => {
  const r = await accion(action, input).catch(() => (action === 'proponer_mensaje' ? { ok: false, error: 'failed' } : null));
  if (r) await deska.agent.respond(callId, r).catch((e) => console.warn(action, e.code));
});
deska.on('agent.connected', ({ tasks }) => { mcpApagado = !tasks; if (deska.place !== 'connector') pintar(); });

function pintar() {
  $('#vista').innerHTML = `<h1>Memoria${M ? ` de ${esc(M.persona)}` : ''}</h1>
    ${mcpApagado ? '<p class="aviso">Tus agentes no pueden usar este panel: la conexión con agentes (MCP) está apagada en Deska.</p>' : ''}
    ${M ? `<div class="caja"><p><strong>${M.hechos.length}</strong> hechos que escribió la familia · <strong>${M.no_se_menciona.length}</strong> temas que no se mencionan</p>
        ${M.bitacora ? `<p>Su semana: <strong>${M.bitacora.recibidos}</strong> mensajes recibidos · <strong>${M.bitacora.escuchados}</strong> escuchados · <strong>${M.bitacora.respondidos}</strong> respondidos</p>` : ''}
        <p class="mini tenue">Tus agentes pueden leerlos, buscar en ellos y proponer mensajes. No pueden cambiar el expediente.</p>
        <div class="fila"><button data-a="traer">Traer otro archivo</button><button class="enlace mini" data-a="quitar">Quitar el expediente</button></div></div>`
      : `<div class="caja"><p>Trae aquí el expediente para que tus agentes lo usen.</p>
        <p class="mini tenue">En el portal de Mi Contexto: Expediente → Conectar otra IA → Descargar el archivo. Este panel no se conecta a internet: el archivo se queda en esta computadora.</p>
        <button class="principal" data-a="traer">Traer el archivo</button></div>`}
    <input type="file" id="archivo" accept=".json,application/json" hidden>
    <p class="error" role="alert">${esc(aviso)}</p>
    <h2>Mensajes propuestos por tus agentes</h2>
    <div class="caja">${borradores.length ? borradores.slice().reverse().map((b) => `<div class="mensaje" style="grid-template-columns:1fr auto">
        <div><strong>${esc(b.de)}</strong><p>${esc(b.texto)}</p></div>
        <div class="fila"><button data-a="copiar" data-id="${esc(b.id)}">Copiar</button><button class="enlace mini" data-a="borrar" data-id="${esc(b.id)}">Quitar</button></div></div>`).join('')
      : '<p class="tenue mini">Pídele a un agente: «¿cómo estuvo la semana de Carmen?» o «propón el mensaje de hoy de Rosa». Aparecerá aquí para que lo revises; nada se envía solo.</p>'}</div>`;
}

const acciones = {
  traer: () => $('#archivo').click(),
  quitar: async () => { M = null; await deska.storage.set('memoria', null); },
  borrar: async (b) => { borradores = borradores.filter((x) => x.id !== b.dataset.id); await deska.storage.set('borradores', borradores); },
  copiar: async (b) => { await deska.clipboard.write(borradores.find((x) => x.id === b.dataset.id).texto); aviso = 'Copiado. Pégalo en el panel Mi Contexto para enviarlo.'; },
};
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  aviso = '';
  try { await acciones[b.dataset.a](b); } catch (e) { aviso = e.code === 'permission_denied' ? 'Deska no dio permiso para copiar.' : 'No se pudo. Prueba otra vez.'; }
  if (b.dataset.a !== 'traer') pintar();
});
document.addEventListener('change', async (ev) => {
  if (ev.target.id !== 'archivo' || !ev.target.files[0]) return;
  try {
    const d = JSON.parse(await ev.target.files[0].text());
    if (d.formato !== 'mi-contexto/memoria/1' || !Array.isArray(d.hechos)) throw new Error('otro');
    // Sólo se guarda lo que se usa, recortado: el archivo puede venir de cualquier lado.
    M = { persona: corta(d.persona, 80), instrucciones: corta(d.instrucciones, 600),
      hechos: d.hechos.slice(0, 200).map((h) => ({ titulo: corta(h.titulo, 120), texto: corta(h.texto, 700) })),
      no_se_menciona: (d.no_se_menciona || []).slice(0, 50).map((v) => ({ texto: corta(v.texto, 160) })),
      bitacora: bitacoraLimpia(d.bitacora) };
    await deska.storage.set('memoria', M);
    aviso = '';
  } catch { aviso = 'Ese archivo no es un expediente de Mi Contexto.'; }
  pintar();
});

await deska.ready();
M = (await deska.storage.get('memoria')) ?? null;
borradores = (await deska.storage.get('borradores')) ?? [];
if (deska.place !== 'connector') pintar();
