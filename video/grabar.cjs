// Graba flujos reales del sitio en línea con la familia de ejemplo.
const { chromium } = require('playwright-core');
const fs = require('fs');
const B = 'https://micontexto.frontera42.com';
const DIR = __dirname;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const cuales = process.argv.slice(2);

async function api(llave, metodo, ruta, cuerpo, form) {
  const r = await fetch(`${B}/api/${ruta}`, { method: metodo, headers: { 'X-Llave': llave, ...(cuerpo && !form ? { 'Content-Type': 'application/json' } : {}) },
    body: form ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined });
  return r.status === 204 ? null : r.json();
}
async function mandar(llave, texto) {
  const f = new FormData(); f.append('texto', texto);
  const m = await api(llave, 'POST', 'mensajes', f, true);
  for (let i = 0; i < 60; i++) { await espera(700); const x = await api(llave, 'GET', `mensajes/${m.id}`); if (x.estado !== 'preparando') break; }
  await api(llave, 'POST', `mensajes/${m.id}/enviar`, {});
  return m.id;
}
async function clip(nombre, { ancho = 390, alto = 844, mic }, hacer) {
  if (cuales.length && !cuales.includes(nombre)) return;
  const args = ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
  if (mic) args.push(`--use-file-for-fake-audio-capture=${DIR}/${mic}.wav%noloop`);
  const nav = await chromium.launch({ args, executablePath: process.env.CHROMIUM });
  const ctx = await nav.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, locale: 'es-MX', permissions: ['microphone'] });
  const p = await ctx.newPage();
  const t0 = Date.now(); const marcas = [];
  const marca = (que) => { marcas.push([((Date.now() - t0) / 1000).toFixed(1), que]); };
  // Cuadros con su hora: luego ffmpeg los arma con la duración real de cada uno.
  const dir = `${DIR}/cuadros-${nombre}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  let sigue = true; const cuadros = [];
  const camara = (async () => {
    while (sigue) {
      const t = Date.now();
      try { const f = `${dir}/${String(cuadros.length).padStart(5, '0')}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 92 }); cuadros.push([f, t]); } catch { /* navegando */ }
      await espera(Math.max(0, 90 - (Date.now() - t)));
    }
  })();
  try { await hacer(p, marca); } catch (e) { console.log(nombre, 'ERROR', e.message.split('\n')[0]); }
  sigue = false; await camara;
  await ctx.close(); await nav.close();
  const fin = Date.now();
  fs.writeFileSync(`${DIR}/${nombre}.txt`, cuadros.map(([f, t], i) => `file '${f}'\nduration ${(((cuadros[i + 1]?.[1] ?? fin) - t) / 1000).toFixed(3)}`).join('\n') + `\nfile '${cuadros.at(-1)[0]}'\n`);
  require('child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${DIR}/${nombre}.txt`, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', `${DIR}/${nombre}.mp4`]);
  console.log(nombre, JSON.stringify(marcas));
}
async function entrarEjemplo(p) {
  await p.goto(`${B}/web/entrar.html`);
  await p.click('[data-ir=ejemplo]');
  await p.waitForSelector('#vista a.mc-persona');
  await espera(800);
}

(async () => {
  const { llave } = await (await fetch(`${B}/api/demo`)).json();
  await api(llave, 'POST', 'restaurar');
  const pantalla = (await api(llave, 'GET', 'invitacion')).pantalla || (await api(llave, 'GET', 'estado')).pantalla;

  await clip('entrevista', { mic: 'entrevista' }, async (p, marca) => {
    await api(llave, 'POST', 'restaurar'); await api(llave, 'GET', 'entrevista'); await espera(75000);
    await entrarEjemplo(p);
    await p.goto(`${B}/web/#/entrevista`); await p.waitForSelector('[data-accion=entrevista-platicar]'); await espera(1500);
    marca('toca'); await p.click('[data-accion=entrevista-platicar]');
    await p.waitForSelector('.orbe.es-oyendo', { timeout: 45000 }); marca('escucha');
    await p.waitForSelector('.charla__recien', { timeout: 40000 }); marca('anotado');
    await espera(4000); await p.click('[data-accion=entrevista-pausa]').catch(() => {}); await espera(800);
    await p.click('[data-accion=entrevista-historial]'); marca('historial'); await espera(2500);
    await p.click('[data-accion=entrevista-corregir]'); marca('corregir'); await espera(2500);
  });

  await clip('enviar', { mic: 'nota' }, async (p, marca) => {
    await api(llave, 'POST', 'restaurar');
    await entrarEjemplo(p);
    await p.goto(`${B}/web/#/enviar`); await p.waitForSelector('[data-accion=nota-grabar]'); await espera(1200);
    marca('graba'); await p.click('[data-accion=nota-grabar]'); await espera(5200);
    await p.click('[data-accion=nota-lista]'); await espera(1200);
    marca('prepara'); await p.click('[data-accion=nota-enviar]');
    await p.waitForSelector('#ctx', { timeout: 60000 }); marca('asi-lo-oira'); await espera(1500);
    await p.click('[data-accion=oir-todo]').catch(() => {}); marca('oir'); await espera(7000);
    await p.getByRole('button', { name: 'Enviar', exact: true }).click(); marca('enviado'); await espera(2500);
  });

  await clip('detenido', {}, async (p, marca) => {
    await entrarEjemplo(p);
    await p.goto(`${B}/web/#/enviar`); await p.waitForSelector('form[data-form=enviar]', { state: 'attached' }); await espera(800);
    await p.evaluate(() => { document.querySelector('form[data-form=enviar]').closest('details').open = true; });
    await p.locator('form[data-form=enviar] textarea').pressSequentially('Mami, ya vendimos la casa de Tonalá.', { delay: 55 }); marca('escrito'); await espera(600);
    await p.locator('form[data-form=enviar] button').first().click(); marca('prepara');
    await espera(11000); marca('fin');
  });

  await clip('cuidado', { mic: 'cuidado' }, async (p, marca) => {
    await entrarEjemplo(p);
    await p.goto(`${B}/web/#/cuidado`); await p.waitForSelector('[data-accion=pregunta-grabar]'); await espera(1500);
    marca('graba'); await p.click('[data-accion=pregunta-grabar]');
    await p.waitForSelector('.consulta', { timeout: 40000 }); marca('respuesta');
    await p.evaluate(() => document.querySelector('.consulta').scrollIntoView({ behavior: 'smooth', block: 'center' })); await espera(5000);
  });

  await clip('ia', {}, async (p, marca) => {
    await entrarEjemplo(p);
    await p.goto(`${B}/web/#/expediente`); await espera(1500);
    await p.evaluate(() => document.querySelector('[data-accion=ia]').scrollIntoView({ behavior: 'smooth', block: 'center' })); await espera(1500);
    await p.click('[data-accion=ia]'); marca('dialogo'); await espera(1500);
    await p.click('[data-accion=ia-crear]').catch(() => {}); marca('llave'); await espera(4000);
  });

  await clip('persona', { ancho: 600, alto: 844 }, async (p, marca) => {
    await api(llave, 'POST', 'restaurar');
    await mandar(llave, 'Mami, hoy vi a Leo en su partido y metió un gol.');
    await p.goto(pantalla); await espera(2500); marca('llega');
    await p.getByRole('button', { name: /Oír mensaje/ }).click(); marca('oir'); await espera(14000);
    marca('fin');
  });

  await clip('persona-foto', { ancho: 600, alto: 844 }, async (p, marca) => {
    await api(llave, 'POST', 'restaurar');
    // Que el de Clementino sea el que sigue: lo demás se marca como oído.
    const kp = pantalla.split('#k=')[1];
    for (const m of (await api(kp, 'GET', 'estado')).mensajes) if (m.id !== 'm3' && m.estado === 'pendiente') await api(kp, 'POST', `mensajes/${m.id}/oido`, {});
    await fetch(`${B}/api/audios/c-m3`, { headers: { 'X-Llave': llave } });
    await p.goto(pantalla); await espera(2500); marca('llega');
    await p.getByRole('button', { name: /Oír mensaje/ }).click(); marca('oir'); await espera(16000);
    marca('fin');
  });
  await api(llave, 'POST', 'restaurar');
})();
