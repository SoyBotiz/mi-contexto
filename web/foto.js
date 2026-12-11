/* Página que se abre en el teléfono al escanear el QR del portal: toma o
   elige una foto para un recuerdo del expediente. No pide cuenta: el enlace
   sirve una sola vez y vence en unos minutos. */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => `<svg class="mc-icono" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const marca = $('#foto').innerHTML;
  const ficha = (location.hash.match(/^#f=([\w-]+)/) || [])[1] || '';
  let info = null;
  let lista = null; // la foto ya reducida, lista para guardar
  let nota = '';

  async function pedir(metodo, cuerpo) {
    let r;
    try {
      r = await fetch(`/api/fotos/${encodeURIComponent(ficha)}`, {
        method: metodo,
        ...(cuerpo ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : {}),
      });
    } catch { throw new Error('No hay conexión. Intenta otra vez.'); }
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(datos.detail || 'No se pudo. Intenta otra vez.');
    return datos;
  }

  // Se reduce aquí mismo para que suba rápido y quepa en el expediente.
  async function reducir(archivo) {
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
    throw new Error('grande');
  }

  function pintar(vista) {
    const aviso = nota ? `<p class="mc-aviso" style="box-shadow:none">${esc(nota)}</p>` : '';
    const cuerpos = {
      cargando: () => '<p class="mc-texto-2">Un momento…</p>',
      vencida: () => `<h1 class="mc-subtitulo">Este enlace ya no sirve</h1><p class="mc-texto-2">Pide otro código desde el portal.</p>`,
      elegir: () => `
        <h1 class="mc-titulo">Foto de «${esc(info.titulo)}»</h1>
        <p class="mc-texto-2">Se guarda en el expediente de ${esc(info.persona)}.</p>
        ${aviso}
        <label class="mc-boton mc-boton--grande mc-boton--ancho">${ico('camara')}Tomar foto<input type="file" accept="image/*" capture="environment"></label>
        <label class="mc-boton mc-boton--grande mc-boton--linea mc-boton--ancho">${ico('fotos')}Elegir de mis fotos<input type="file" accept="image/*"></label>`,
      revisar: () => `
        <h1 class="mc-subtitulo">«${esc(info.titulo)}»</h1>
        <img src="${lista}" alt="La foto elegida">
        ${aviso}
        <button class="mc-boton mc-boton--grande mc-boton--ancho" data-accion="guardar">Guardar foto</button>
        <button class="mc-boton mc-boton--linea mc-boton--ancho" data-accion="otra">Elegir otra</button>`,
      guardando: () => `<img src="${lista}" alt=""><p class="mc-texto-2">Guardando…</p>`,
      lista: () => `<h1 class="mc-titulo">Foto guardada</h1><img src="${lista}" alt=""><p class="mc-texto-2">Ya puedes cerrar esta página.</p>`,
    };
    $('#foto').innerHTML = marca + cuerpos[vista]();
  }

  document.addEventListener('change', async (ev) => {
    const archivo = ev.target.matches('input[type="file"]') && ev.target.files[0];
    if (!archivo) return;
    nota = '';
    try { lista = await reducir(archivo); pintar('revisar'); }
    catch { nota = 'No se pudo leer esa foto. Prueba con otra.'; pintar('elegir'); }
  });

  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-accion]');
    if (!b) return;
    nota = '';
    if (b.dataset.accion === 'otra') { lista = null; pintar('elegir'); return; }
    pintar('guardando');
    try { await pedir('POST', { foto: lista }); pintar('lista'); }
    catch (e) { nota = e.message; pintar(/ya no sirve/.test(e.message) ? 'vencida' : 'revisar'); }
  });

  (async () => {
    pintar('cargando');
    try { info = await pedir('GET'); pintar('elegir'); } catch { pintar('vencida'); }
  })();
})();
