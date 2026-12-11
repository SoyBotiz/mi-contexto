/* Datos de ejemplo: una familia ficticia. Las fechas se calculan al sembrar
   para que «hoy» y «ayer» siempre tengan mensajes. */
(() => {
  'use strict';

  const hace = (dias, hora, min) => {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    d.setHours(hora, min, 0, 0);
    return d.toISOString();
  };

  const preparado = (lazo, dato) => [
    { agente: 'Escucha', tipo: 'hecho', hecho: 'Transcribió la nota de voz.' },
    { agente: 'Contexto', tipo: 'hecho', hecho: `Eligió 2 datos del expediente: ${lazo}, ${dato}.` },
    { agente: 'Cuidado', tipo: 'hecho', hecho: 'Revisó que no hubiera temas que la familia pidió no mencionar.' },
    { agente: 'Voz', tipo: 'hecho', hecho: 'Grabó el contexto.' },
  ];

  window.MC_SEMILLA = () => ({
    version: 1,
    yo: 'rosa',
    ajustes: { autoOir: false },
    persona: { nombre: 'Carmen', apodo: 'Carmelita', nacio: 'Tonalá, Jalisco', anio: 1944, vive: 'Zapopan' },
    familia: [
      { id: 'rosa', nombre: 'Rosa', lazo: 'hija', tono: '', datos: ['vive en Francia', 'es maestra'], vetado: false },
      { id: 'ana', nombre: 'Ana', lazo: 'hija', tono: 'sol', datos: ['vive en Guadalajara', 'trabaja en un hospital'], vetado: false },
      { id: 'leo', nombre: 'Leo', lazo: 'nieto', tono: 'hoja', datos: ['juega futbol'], vetado: false, falta: true },
      { id: 'lupita', nombre: 'Lupita', lazo: 'vecina', tono: 'lila', datos: ['vive en la casa de al lado'], vetado: false },
      { id: 'pedro', nombre: 'Pedro', lazo: 'hermano', tono: 'mar', datos: ['vivía en Tonalá'], vetado: true },
    ],
    dudas: [
      { id: 'd1', fam: 'leo', pregunta: 'Leo es nieto de Carmen. ¿Es hijo de Rosa?', dato: 'es hijo de Rosa' },
    ],
    anecdotas: [
      { id: 'a1', titulo: 'El taller de barro', epoca: 'Infancia', texto: 'Su papá tenía un taller de barro en Tonalá. Ella pintaba los jarritos los sábados.' },
      { id: 'a2', titulo: 'La rondalla', epoca: 'Juventud', texto: 'Cantaba en la rondalla de la parroquia. Su canción favorita es «Sabor a mí».' },
    ],
    vetos: ['El fallecimiento de Pedro', 'La venta de la casa de Tonalá'],
    notas: [
      { id: 'n1', cuando: hace(2, 19, 0), texto: 'Durmió bien. Por la tarde estuvo inquieta una hora.' },
    ],
    mensajes: [
      {
        id: 'm1', de: 'rosa', tipo: 'voz', seg: 14, cuando: hace(0, 9, 40), estado: 'respondio', veces: 2,
        texto: 'Hola, mami, ¿cómo estás? ¿Ya viste qué bonito está el día hoy? ¿Ya desayunaste?',
        contexto: 'Este mensaje te lo manda Rosa, tu hija. Rosa vive en Francia.',
        pasos: preparado('hija', 'vive en Francia'),
        respuesta: { seg: 9, cuando: hace(0, 9, 52), texto: 'Sí, mija, ya desayuné. Aquí está bonito el día.' },
      },
      {
        id: 'm2', de: 'leo', tipo: 'voz', seg: 22, cuando: hace(0, 8, 15), estado: 'escuchado', veces: 1,
        texto: 'Abue, hoy tengo partido. Te voy a dedicar un gol.',
        contexto: 'Este mensaje te lo manda Leo, tu nieto. Leo juega futbol.',
        pasos: preparado('nieto', 'juega futbol'),
      },
      {
        id: 'm3', de: 'ana', tipo: 'voz', seg: 11, cuando: hace(1, 18, 30), estado: 'pendiente', veces: 0,
        texto: 'Mamá, mañana paso a verte y te llevo pan de Tonalá.',
        contexto: 'Este mensaje te lo manda Ana, tu hija. Ana vive en Guadalajara.',
        pasos: preparado('hija', 'vive en Guadalajara'),
      },
      {
        id: 'm4', de: 'lupita', tipo: 'voz', seg: 8, cuando: hace(1, 11, 5), estado: 'escuchado', veces: 3,
        texto: 'Doña Carmen, le dejé unas flores en la puerta.',
        contexto: 'Este mensaje te lo manda Lupita, tu vecina. Lupita vive en la casa de al lado.',
        pasos: preparado('vecina', 'vive en la casa de al lado'),
      },
      {
        id: 'm5', de: 'rosa', tipo: 'voz', seg: 19, cuando: hace(2, 10, 20), estado: 'respondio', veces: 1,
        texto: 'Mami, aquí ya hace frío. Hoy los niños de mi salón te mandan saludos.',
        contexto: 'Este mensaje te lo manda Rosa, tu hija. Rosa es maestra.',
        pasos: preparado('hija', 'es maestra'),
        respuesta: { seg: 6, cuando: hace(2, 10, 41), texto: 'Salúdamelos mucho.' },
      },
      {
        id: 'm6', de: 'ana', tipo: 'voz', seg: 16, cuando: hace(3, 17, 45), estado: 'escuchado', veces: 2,
        texto: 'Mamá, ya salí del hospital. El domingo comemos juntas.',
        contexto: 'Este mensaje te lo manda Ana, tu hija. Ana trabaja en un hospital.',
        pasos: preparado('hija', 'trabaja en un hospital'),
      },
      {
        id: 'm7', de: 'leo', tipo: 'voz', seg: 12, cuando: hace(4, 16, 10), estado: 'respondio', veces: 2,
        texto: 'Abue, saqué diez en matemáticas.',
        contexto: 'Este mensaje te lo manda Leo, tu nieto. Leo juega futbol.',
        pasos: preparado('nieto', 'juega futbol'),
        respuesta: { seg: 5, cuando: hace(4, 16, 30), texto: 'Qué bueno, mijo.' },
      },
      {
        id: 'm8', de: 'rosa', tipo: 'voz', seg: 21, cuando: hace(5, 9, 5), estado: 'pendiente', veces: 0,
        texto: 'Mami, te marco el sábado por video.',
        contexto: 'Este mensaje te lo manda Rosa, tu hija. Rosa vive en Francia.',
        pasos: preparado('hija', 'vive en Francia'),
      },
      {
        id: 'm9', de: 'lupita', tipo: 'voz', seg: 10, cuando: hace(6, 12, 30), estado: 'escuchado', veces: 1,
        texto: 'Doña Carmen, ya floreció su bugambilia.',
        contexto: 'Este mensaje te lo manda Lupita, tu vecina. Lupita vive en la casa de al lado.',
        pasos: preparado('vecina', 'vive en la casa de al lado'),
      },
    ],
  });
})();
