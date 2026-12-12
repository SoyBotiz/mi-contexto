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

  let modo = 'entrar';   // entrar · codigo · unirse · crear · olvide · avisada · nueva
  let ficha = '';        // viene en el enlace para cambiar la contraseña
  let hayCorreo = false; // si el servidor puede mandar el enlace por correo
  let familia = null;    // { codigo, persona, libres } cuando el código es válido
  let error = '';
  let ocupado = false;

  const campo = (id, rotulo, extra = '') => `<div class="mc-campo"><label for="${id}">${rotulo}</label><input id="${id}" name="${id}" required ${extra}></div>`;
  // Al crear una contraseña se escribe dos veces: nadie la ve mientras la teclea.
  const repetir = campo('clave2', 'Repite la contraseña', 'type="password" minlength="8" autocomplete="new-password"');
  const cuenta = (nueva) => campo('correo', 'Correo', 'type="email" autocomplete="email" inputmode="email"')
    + campo('clave', 'Contraseña', `type="password" minlength="8" autocomplete="${nueva ? 'new-password' : 'current-password'}"`)
    + (nueva ? repetir : '');
  const boton = (texto) => `<button class="mc-boton mc-boton--grande mc-boton--ancho" ${ocupado ? 'disabled' : ''}>${texto}</button>`;
  const volver = `<button type="button" class="entrada__volver" data-ir="entrar">${ico('atras')}Volver</button>`;
  const aviso = () => (error ? `<p class="entrada__error" role="alert">${esc(error)}</p>` : '');

  const vistas = {
    entrar: () => `
      <form data-forma="entrar">
        <h1 class="mc-titulo">Hola</h1>
        ${aviso()}${cuenta(false)}
        <button type="button" class="entrada__liga entrada__olvide" data-ir="olvide">Olvidé mi contraseña</button>
        ${boton('Entrar')}
      </form>
      <div class="entrada__prueba">
        <button class="mc-boton mc-boton--suave" data-ir="ejemplo">Ver la familia de ejemplo</button>
        <p class="mc-mini mc-texto-2">Sin cuenta. Es ficticia: prueba lo que quieras.</p>
      </div>
      <div class="entrada__otros">
        <button class="entrada__liga" data-ir="codigo">Tengo un código de familia</button>
        <button class="entrada__liga" data-ir="crear">Crear una familia</button>
      </div>
      <div class="entrada__pie">
        <a class="entrada__liga" href="ayuda.html">¿Cómo funciona?</a>
      </div>`,

    olvide: () => `
      ${volver}
      <form data-forma="olvide">
        <h1 class="mc-titulo">Tu correo</h1>
        ${aviso()}
        ${campo('correo', 'Correo', 'type="email" autocomplete="email" inputmode="email"')}
        ${boton('Seguir')}
      </form>`,

    // Se dice lo mismo exista o no la cuenta, para no revelar quién tiene una.
    avisada: () => `
      ${volver}
      <h1 class="mc-titulo">Listo</h1>
      <p>${hayCorreo
        ? 'Si ese correo tiene cuenta, te mandamos un enlace para cambiar tu contraseña. Sirve 30 minutos.'
        : 'Pídele a quien creó tu familia un enlace para cambiar tu contraseña. Lo saca de tu nombre, en Expediente.'}</p>`,

    nueva: () => `
      <form data-forma="nueva">
        <h1 class="mc-titulo">Contraseña nueva</h1>
        ${aviso()}
        ${campo('clave', 'Contraseña', 'type="password" minlength="8" autocomplete="new-password"')}
        ${repetir}
        ${boton('Guardar y entrar')}
      </form>`,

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
    olvide: async (d) => { hayCorreo = (await api.abierto('POST', 'clave/olvide', { correo: d.get('correo') })).correo; modo = 'avisada'; },
    nueva: async (d) => dentro(await api.abierto('POST', 'clave/nueva', { ficha, clave: d.get('clave') })),
    crear: async (d) => dentro(await api.abierto('POST', 'registro/familia', {
      persona: d.get('persona'), nombre: d.get('nombre'), lazo: d.get('lazo'), correo: d.get('correo'), clave: d.get('clave'),
    })),
  };

  document.addEventListener('submit', async (ev) => {
    const f = ev.target.closest('[data-forma]');
    if (!f || ocupado) return;
    ev.preventDefault();
    const datos = new FormData(f);
    if (f.clave2 && datos.get('clave') !== datos.get('clave2')) {
      // Se avisa en el campo, sin borrar lo ya escrito.
      f.clave2.setCustomValidity('Las dos contraseñas no son iguales.');
      f.clave2.reportValidity();
      return;
    }
    datos.delete('clave2');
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
  document.addEventListener('input', (ev) => { if (/^clave/.test(ev.target.name) && ev.target.form?.clave2) ev.target.form.clave2.setCustomValidity(''); });

  (async () => {
    // Quien llega con el enlace o QR de invitación ya trae el código.
    const invitado = location.hash.match(/^#c=([\w-]+)/);
    const repuesto = location.hash.match(/^#r=([\w-]+)/);
    if (repuesto) {
      history.replaceState(null, '', location.pathname);
      ficha = repuesto[1];
      modo = 'nueva';
    } else if (invitado) {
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
