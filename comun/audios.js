/* Audios (notas de voz y respuestas) guardados en el navegador con IndexedDB.
   Lo comparten el portal y la pantalla de la persona cuando corren en el mismo
   navegador. Si IndexedDB no existe (por ejemplo dentro de un panel), todo
   responde null y el resto de la aplicación sigue funcionando sin audio. */
window.MC_AUDIOS = (() => {
  'use strict';
  let base;
  const abrir = () => (base ??= new Promise((ok, mal) => {
    const p = indexedDB.open('mi-contexto', 1);
    p.onupgradeneeded = () => p.result.createObjectStore('audios');
    p.onsuccess = () => ok(p.result);
    p.onerror = () => mal(p.error);
  }));
  const operar = async (modo, hacer) => {
    const b = await abrir();
    return new Promise((ok, mal) => {
      const t = b.transaction('audios', modo);
      const r = hacer(t.objectStore('audios'));
      t.oncomplete = () => ok(r.result);
      t.onerror = () => mal(t.error);
    });
  };
  return {
    guardar: (id, blob) => operar('readwrite', (s) => s.put(blob, id)).then(() => true).catch(() => false),
    leer: (id) => operar('readonly', (s) => s.get(id)).then((b) => b || null).catch(() => null),
  };
})();
