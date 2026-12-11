/* Mi Contexto — entrada de la familia.
   Tres caminos y nada más: entrar, unirse con el código de la familia o
   crear una familia. La persona nunca pasa por aquí: su pantalla se abre con
   su propio enlace. */
(() => {
  'use strict';

  const api = window.MC_API('web');
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => `<svg class="mc-icono" aria-hidden="true"><use href="#i-${n}"/></svg>`;

  let modo = 'entrar';   // entrar · codigo · unirse · crear
  let familia = null;    // { codigo, persona, libres } cuando el código es válido
  let error = '';
  let ocupado = false;

  const campo = (id, rotulo, extra = '') => `<div class="mc-campo"><label for="${id}">${rotulo}</label><input id="${id}" name="${id}" required ${extra}></div>`;
  const cuenta = (nueva) => campo('correo', 'Correo', 'type="email" autocomplete="email" inputmode="email"')
    + campo('clave', 'Contraseña', `type="password" minlength="8" autocomplete="${nueva ? 'new-password' : 'current-password'}"`);
  const boton = (texto) => `<button class="mc-boton mc-boton--grande mc-boton--ancho" ${ocupado ? 'disabled' : ''}>${texto}</button>`;
  const volver = `<button type="button" class="entrada__volver" data-ir="entrar">${ico('atras')}Volver</button>`;
  const aviso = () => (error ? `<p class="entrada__error" role="alert">${esc(error)}</p>` : '');

  const vistas = {
    entrar: () => `
      <form data-forma="entrar">
        <h1 class="mc-titulo">Hola</h1>
        ${aviso()}${cuenta(false)}${boton('Entrar')}
      </form>
      <div class="entrada__otros">
        <button class="entrada__liga" data-ir="codigo">Tengo un código de familia</button>
        <button class="entrada__liga" data-ir="crear">Crear una familia</button>
        <button class="entrada__liga" data-ir="ejemplo">Ver una familia de ejemplo</button>
      </div>`,

    codigo: () => `
      ${volver}
      <form data-forma="codigo">
        <h1 class="mc-titulo">Tu código</h1>
        ${aviso()}
        <div class="mc-campo"><label for="codigo" class="mc-oculto">Código de familia</label><input id="codigo" name="codigo" class="entrada__codigo" required maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="ABC-123"></div>
        ${boton('Seguir')}
      </form>`,

    unirse: () => `
      ${volver}
      <form data-forma="unirse">
        <h1 class="mc-titulo">Familia de ${esc(familia.persona)}</h1>
        ${aviso()}
        ${familia.libres.length ? `<fieldset style="border:0;padding:0;margin:0">
          <legend class="mc-rotulo" style="margin-bottom:var(--mc-2)">¿Quién eres?</legend>
          <div class="entrada__quien">
            ${familia.libres.map((f) => `<label><input type="radio" name="quien" value="${esc(f.id)}" required><span>${esc(f.nombre)} <small>· ${esc(f.lazo)}</small></span></label>`).join('')}
            <label><input type="radio" name="quien" value="" required><span>No estoy en la lista</span></label>
          </div>
        </fieldset>` : ''}
        <div id="nuevo" ${familia.libres.length ? 'hidden' : ''}>
          <div class="mc-pila">
            ${campo('nombre', 'Tu nombre', 'autocomplete="given-name"')}
            ${campo('lazo', `¿Qué eres de ${esc(familia.persona)}?`, 'placeholder="hija, nieto, vecina…"')}
          </div>
        </div>
        ${cuenta(true)}${boton('Entrar')}
      </form>`,

    crear: () => `
      ${volver}
      <form data-forma="crear">
        <h1 class="mc-titulo">Tu familia</h1>
        ${aviso()}
        ${campo('persona', '¿A quién le van a escribir?', 'placeholder="Carmen"')}
        ${campo('nombre', 'Tu nombre', 'autocomplete="given-name"')}
        ${campo('lazo', '¿Qué eres de ella o de él?', 'placeholder="hija, nieto, esposo…"')}
        ${cuenta(true)}${boton('Crear familia')}
      </form>`,
  };

  function pintar() {
    $('#forma').innerHTML = vistas[modo]();
    ajustarNuevo();
    if (!error) $('#forma input:not([type=radio])')?.focus({ preventScroll: true });
  }

  // Nombre y lazo sólo se piden a quien no está en la lista.
  function ajustarNuevo() {
    const caja = $('#nuevo');
    if (!caja) return;
    const elegido = $('input[name=quien]:checked');
    const hace = !familia.libres.length || (elegido && elegido.value === '');
    caja.hidden = !hace;
    caja.querySelectorAll('input').forEach((i) => { i.disabled = !hace; });
  }

  const dentro = (r) => { api.usar(r.llave); location.replace('./'); };

  const formas = {
    entrar: async (d) => dentro(await api.abierto('POST', 'entrar', { correo: d.get('correo'), clave: d.get('clave') })),
    codigo: async (d) => {
      const codigo = String(d.get('codigo')).toUpperCase().replace(/[^A-Z0-9]/g, '');
      familia = { codigo, ...(await api.abierto('GET', `registro/codigo/${encodeURIComponent(codigo)}`)) };
      modo = 'unirse';
    },
    unirse: async (d) => dentro(await api.abierto('POST', 'registro/unirse', {
      codigo: familia.codigo, quien: d.get('quien') || '', nombre: d.get('nombre') || '', lazo: d.get('lazo') || '',
      correo: d.get('correo'), clave: d.get('clave'),
    })),
    crear: async (d) => dentro(await api.abierto('POST', 'registro/familia', {
      persona: d.get('persona'), nombre: d.get('nombre'), lazo: d.get('lazo'), correo: d.get('correo'), clave: d.get('clave'),
    })),
  };

  document.addEventListener('submit', async (ev) => {
    const f = ev.target.closest('[data-forma]');
    if (!f || ocupado) return;
    ev.preventDefault();
    const datos = new FormData(f);
    ocupado = true;
    error = '';
    try { await formas[f.dataset.forma](datos); } catch (e) { error = e.message; }
    ocupado = false;
    pintar();
  });

  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-ir]');
    if (!b) return;
    error = '';
    if (b.dataset.ir === 'ejemplo') {
      try { dentro(await api.abierto('GET', 'demo')); } catch (e) { error = e.message; pintar(); }
      return;
    }
    modo = b.dataset.ir;
    pintar();
  });

  document.addEventListener('change', (ev) => { if (ev.target.name === 'quien') ajustarNuevo(); });

  (async () => {
    // Quien llega con el enlace o QR de invitación ya trae el código.
    const invitado = location.hash.match(/^#c=([\w-]+)/);
    if (invitado) {
      history.replaceState(null, '', location.pathname);
      try {
        const codigo = invitado[1].toUpperCase().replace(/[^A-Z0-9]/g, '');
        familia = { codigo, ...(await api.abierto('GET', `registro/codigo/${encodeURIComponent(codigo)}`)) };
        modo = 'unirse';
      } catch (e) { modo = 'codigo'; error = e.message; }
    } else {
      try { if (await api.entrar()) { location.replace('./'); return; } } catch { /* sin conexión: se muestra el formulario */ }
    }
    pintar();
  })();
})();
