/* Mi Contexto — conexión con el servidor, compartida por el portal y la
   pantalla de la persona.

   La familia entra con correo y contraseña (web/entrar.html) y el servidor
   le da una llave de sesión. La persona no tiene cuenta: su pantalla se abre
   con un enlace o QR que trae la llave después de «#k=». La llave se guarda
   en el aparato y se quita de la dirección para que no quede a la vista.

   Uso: const api = window.MC_API('web')  // o 'app'  */
window.MC_API = (parte) => {
  'use strict';

  const CLAVE = `mi-contexto-llave-${parte}`;
  let llave = '';

  const guardada = () => { try { return localStorage.getItem(CLAVE) || ''; } catch { return ''; } };
  const recordar = (k) => {
    llave = k;
    try { if (k) localStorage.setItem(CLAVE, k); else localStorage.removeItem(CLAVE); } catch { /* sólo memoria */ }
  };
  const delEnlace = () => {
    const m = location.hash.match(/^#k=([\w-]+)/);
    if (!m) return '';
    history.replaceState(null, '', location.pathname + location.search);
    return m[1];
  };

  async function pedir(metodo, ruta, cuerpo) {
    const op = { method: metodo, headers: { 'X-Llave': llave }, cache: 'no-store' };
    if (cuerpo instanceof FormData) op.body = cuerpo;
    else if (cuerpo !== undefined) { op.headers['Content-Type'] = 'application/json'; op.body = JSON.stringify(cuerpo); }
    let r;
    try { r = await fetch(`/api/${ruta}`, op); } catch { r = null; }
    if (r?.status === 204) return null;
    if (!r || !r.ok) {
      let detalle = '';
      try { detalle = (await r.json()).detail; } catch { /* sin detalle */ }
      const e = new Error(typeof detalle === 'string' && detalle ? detalle : 'No hay conexión con el servidor. Intenta otra vez.');
      e.codigo = r ? r.status : 0;
      throw e;
    }
    return r;
  }
  const json = async (metodo, ruta, cuerpo) => { const r = await pedir(metodo, ruta, cuerpo); return r ? r.json() : null; };

  // Los audios se piden con la llave y se guardan en memoria. `marca` cambia
  // cuando el audio pudo haber cambiado (por ejemplo, se corrigió el contexto).
  const audios = new Map();
  async function audio(id, marca = '') {
    const k = `${id}|${marca}`;
    if (audios.has(k)) return audios.get(k);
    try {
      const b = await (await pedir('GET', `audios/${encodeURIComponent(id)}`)).blob();
      audios.set(k, b);
      return b;
    } catch { return null; }
  }

  // Recupera la sesión: la llave del enlace (pantalla de la persona) o la que
  // dejó el login en este aparato. Sin sesión devuelve null.
  async function entrar() {
    const k = delEnlace() || guardada();
    if (!k) return null;
    recordar(k);
    try { return await json('GET', 'estado'); } catch (e) { if (e.codigo !== 401) throw e; recordar(''); return null; }
  }

  // Pide sin llave: entrar, registrarse y la familia de ejemplo.
  async function abierto(metodo, ruta, cuerpo) {
    const antes = llave;
    llave = '';
    try { return await json(metodo, ruta, cuerpo); } finally { llave = antes; }
  }

  return { entrar, abierto, usar: recordar, pedir, json, audio, salir: async () => { try { await json('POST', 'salir'); } catch { /* igual se sale */ } recordar(''); } };
};
