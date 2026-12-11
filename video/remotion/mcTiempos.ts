// generado por armar.py: no se edita a mano
export type Escena = { id: string; dur: number; tipo?: string; clip?: string; ancho?: number; lado?: string; cap?: string[]; cam?: number[][]; chips?: (number | string)[][]; tramos?: number[][]; subs?: (number | string)[][]; cambio?: number; sub?: string; grande?: string; pie?: string };
export const ESCENAS: Escena[] = [
 {
  "id": "intro",
  "dur": 2.5,
  "tipo": "video",
  "clip": "intro"
 },
 {
  "id": "problema",
  "dur": 6.7,
  "tipo": "titulo",
  "grande": "Cuando la memoria falla",
  "sub": "un mensaje puede confundir más que acompañar.",
  "subs": [
   [
    0.1,
    6.65,
    "Cuando la memoria falla, por una enfermedad, un golpe o la edad, un mensaje de la familia puede confundir más que acompañar.",
    0
   ]
  ]
 },
 {
  "id": "paraquien",
  "dur": 6.36,
  "tipo": "titulo",
  "sub": "Para esa persona y para su familia.",
  "subs": [
   [
    0.1,
    6.31,
    "Mi Contexto es para esa persona y para su familia. Cada mensaje llega con su contexto: quién lo manda y un dato que la ubica.",
    0
   ]
  ]
 },
 {
  "id": "gancho",
  "dur": 3.94,
  "tipo": "gancho",
  "clip": "persona",
  "ancho": 600,
  "cambio": 1.82,
  "tramos": [
   [
    49.38,
    51.68,
    0.584
   ]
  ],
  "subs": [
   [
    0.1,
    3.89,
    "Mi mamá recibía nuestros mensajes, pero no siempre sabía de quién eran.",
    0
   ]
  ]
 },
 {
  "id": "oir",
  "dur": 8.2,
  "clip": "persona",
  "ancho": 600,
  "cap": [
   "LA VOZ REAL DE LA APP",
   "Primero, quién le habla.",
   "Después, el mensaje."
  ],
  "cam": [
   [
    0,
    1.0,
    0.5
   ],
   [
    0.6,
    1.45,
    0.42
   ],
   [
    99,
    1.45,
    0.42
   ]
  ],
  "tramos": [
   [
    51.63,
    56.728208,
    1
   ],
   [
    56.728208,
    59.828208000000004,
    1
   ]
  ],
  "subs": [
   [
    0.1,
    5.05,
    "«Este mensaje te lo manda Rosa, tu hija. Rosa vive en Francia.»",
    1
   ],
   [
    5.2,
    8.15,
    "Ahora, antes de cada mensaje, oye quién le habla.",
    0
   ]
  ]
 },
 {
  "id": "titulo",
  "dur": 5.12,
  "tipo": "titulo",
  "grande": "No es una maqueta",
  "sub": "Ya funciona: una app para ella, un sitio para la familia.",
  "subs": [
   [
    0.1,
    5.07,
    "No es una maqueta. Ya funciona: una app para ella y un sitio para la familia.",
    0
   ]
  ]
 },
 {
  "id": "entrevista",
  "dur": 18.35,
  "clip": "entrevista",
  "cap": [
   "01 · ENTREVISTADOR Y ARCHIVISTA",
   "Arma el expediente platicando",
   "Pregunta en voz alta, escucha y anota."
  ],
  "lado": "der",
  "tramos": [
   [
    77.18,
    80.68,
    0.854
   ],
   [
    80.68,
    85.05275,
    1
   ],
   [
    90.50999999999999,
    94.83,
    1
   ],
   [
    98.27,
    101.27,
    1.25
   ],
   [
    102.59,
    105.89,
    1.044
   ]
  ],
  "subs": [
   [
    0.1,
    4.05,
    "No llenas formularios. Te pregunta en voz alta, te escucha y lo anota.",
    0
   ],
   [
    4.2,
    8.42,
    "«¿Quiénes le van a mandar mensajes? Dime el nombre de cada quien y qué es de Carmen.»",
    1
   ],
   [
    8.57,
    12.74,
    "«También le va a escribir su sobrina, Marisol, que vive en Cuernavaca.»",
    1
   ],
   [
    15.29,
    18.3,
    "Si algo se entendió mal, lo corriges ahí mismo.",
    0
   ]
  ],
  "cam": [
   [
    0,
    1.0,
    0.5
   ],
   [
    1.2,
    1.0,
    0.5
   ],
   [
    2.4,
    1.396,
    0.42
   ],
   [
    13.850000000000001,
    1.396,
    0.42
   ],
   [
    14.950000000000001,
    1.54,
    0.62
   ],
   [
    99,
    1.54,
    0.62
   ]
  ]
 },
 {
  "id": "enviar",
  "dur": 18.02,
  "clip": "enviar",
  "lado": "izq",
  "cap": [
   "02 · CUATRO AGENTES",
   "Preparan cada mensaje",
   ""
  ],
  "tramos": [
   [
    5.77,
    9.410416999999999,
    1
   ],
   [
    11.2,
    49.9,
    5.513
   ],
   [
    49.9,
    60.83,
    1.485
   ]
  ],
  "subs": [
   [
    0.1,
    3.59,
    "«Mami, hoy vi a Leo en su partido y metió un gol.»",
    1
   ],
   [
    3.74,
    10.61,
    "Grabas tu nota como siempre. Cuatro agentes la transcriben, eligen el dato que hace falta, revisan que no lastime y lo graban en voz.",
    0
   ],
   [
    10.76,
    17.97,
    "El contexto no se inventa. Los agentes leen tu mensaje y eligen, del expediente que dictó la familia, el dato que lo explica.",
    0
   ]
  ],
  "chips": [
   [
    5.91,
    0,
    "transcribe"
   ],
   [
    7.05,
    0,
    "elige el dato"
   ],
   [
    8.33,
    0,
    "revisa"
   ],
   [
    9.54,
    11.01,
    "lo dice"
   ]
  ],
  "cam": [
   [
    0,
    1.0,
    0.5
   ],
   [
    3.8904170000000002,
    1.0,
    0.5
   ],
   [
    5.090417,
    1.45,
    0.38
   ],
   [
    99,
    1.45,
    0.38
   ]
  ]
 },
 {
  "id": "detenido",
  "dur": 6.4,
  "clip": "detenido",
  "lado": "der",
  "cap": [
   "03 · CUIDADO",
   "Detiene lo que no se menciona",
   "Y le explica el motivo a quien lo mandó."
  ],
  "cam": [
   [
    0,
    1.0,
    0.5
   ],
   [
    0.9,
    1.0,
    0.5
   ],
   [
    2.0,
    1.54,
    0.32
   ],
   [
    5.7,
    1.54,
    0.32
   ]
  ],
  "tramos": [
   [
    3.25,
    6.49,
    1.688
   ],
   [
    6.49,
    16.5,
    2.234
   ]
  ],
  "subs": [
   [
    0.1,
    3.5,
    "Si un mensaje toca un tema que la familia pidió no mencionar, no se envía.",
    0
   ]
  ]
 },
 {
  "id": "foto",
  "dur": 9.76,
  "clip": "persona-foto",
  "ancho": 600,
  "lado": "izq",
  "cap": [
   "04 · SU PANTALLA",
   "Un botón. Su recuerdo, con foto.",
   "Sin contraseña y sin menús."
  ],
  "cam": [
   [
    0,
    1.0,
    0.5
   ],
   [
    3.76,
    1.0,
    0.5
   ],
   [
    4.859999999999999,
    1.396,
    0.45
   ],
   [
    99,
    1.396,
    0.45
   ]
  ],
  "tramos": [
   [
    30.44,
    34.66,
    0.968
   ],
   [
    34.66,
    47.66,
    2.41
   ]
  ],
  "subs": [
   [
    0.1,
    4.31,
    "Ella solo toca un botón. Si el mensaje habla de su gato, ve a su gato.",
    0
   ],
   [
    4.46,
    9.71,
    "«Este mensaje te lo manda Ana, tu hija. Ana vive en Guadalajara.»",
    1
   ]
  ]
 },
 {
  "id": "cuidado",
  "dur": 10.03,
  "clip": "cuidado",
  "lado": "der",
  "cap": [
   "05 · MEMORIA",
   "Contesta a quien la cuida",
   "Sólo con lo que la familia escribió."
  ],
  "cam": [
   [
    0,
    1.0,
    0.3
   ],
   [
    1.908375,
    1.0,
    0.3
   ],
   [
    3.208375,
    1.45,
    0.5
   ],
   [
    99,
    1.45,
    0.5
   ]
  ],
  "tramos": [
   [
    4.83,
    6.738375,
    1
   ],
   [
    10.53,
    16.33,
    0.714
   ]
  ],
  "subs": [
   [
    0.1,
    1.86,
    "«¿Cómo se llamaba su gato?»",
    1
   ],
   [
    2.01,
    9.98,
    "Si alguien más la cuida en casa, puede preguntar en voz alta. Recibe solo lo que la familia escribió.",
    0
   ]
  ]
 },
 {
  "id": "ia",
  "dur": 8.28,
  "clip": "ia",
  "lado": "izq",
  "cap": [
   "06 · MEMORIA ABIERTA",
   "Otras IA pueden leerla",
   "Con permiso de la familia. Sólo lectura."
  ],
  "cam": [
   [
    0,
    1.0,
    0.5
   ],
   [
    0.9,
    1.0,
    0.5
   ],
   [
    2.0,
    1.36,
    0.6
   ],
   [
    7.579999999999999,
    1.36,
    0.6
   ]
  ],
  "tramos": [
   [
    3.47,
    10.61,
    0.862
   ]
  ],
  "subs": [
   [
    0.1,
    8.23,
    "El expediente es de la familia. Otras inteligencias artificiales pueden leerlo con su permiso, por un conector MCP.",
    0
   ]
  ]
 },
 {
  "id": "agentes",
  "dur": 7.0,
  "tipo": "agentes",
  "cambio": 0.3,
  "subs": [
   [
    0.1,
    6.95,
    "Siete agentes. Ninguno inventa. Lo que ella oye, lo escribió su familia.",
    0
   ]
  ]
 },
 {
  "id": "final",
  "dur": 3.0,
  "tipo": "titulo",
  "sub": "Mensajes de la familia, cada uno con su contexto.",
  "pie": "micontexto.frontera42.com"
 },
 {
  "id": "cierre",
  "dur": 3.0,
  "tipo": "video",
  "clip": "cierre"
 }
];
