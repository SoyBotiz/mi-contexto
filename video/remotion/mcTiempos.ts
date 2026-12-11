// generado por armar.py: no se edita a mano
export type Escena = { id: string; dur: number; tipo?: string; clip?: string; ancho?: number; lado?: string; cap?: string[]; cam?: number[][]; chips?: (number | string)[][]; tramos?: number[][]; subs?: (number | string)[][]; cambio?: number; sub?: string; pie?: string };
export const ESCENAS: Escena[] = [
 {
  "id": "intro",
  "dur": 2.5,
  "tipo": "video",
  "clip": "intro"
 },
 {
  "id": "gancho",
  "dur": 4.1,
  "tipo": "gancho",
  "clip": "persona",
  "ancho": 600,
  "cambio": 1.9,
  "tramos": [
   [
    49.38,
    51.68,
    0.561
   ]
  ],
  "subs": [
   [
    0.1,
    4.05,
    "Mi mamá recibía nuestros mensajes. No siempre sabía de quién eran.",
    0
   ]
  ]
 },
 {
  "id": "oir",
  "dur": 8.7,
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
    1,
    0.5
   ],
   [
    0.6,
    1.25,
    0.42
   ],
   [
    99,
    1.25,
    0.42
   ]
  ],
  "tramos": [
   [
    51.63,
    57.230000000000004,
    1
   ],
   [
    57.230000000000004,
    60.330000000000005,
    1
   ]
  ],
  "subs": [
   [
    0.1,
    5.55,
    "«Este mensaje te lo manda Rosa, tu hija. Rosa vive en Francia.»",
    1
   ],
   [
    5.7,
    8.65,
    "Ahora, antes de cada mensaje, oye quién le habla.",
    0
   ]
  ]
 },
 {
  "id": "titulo",
  "dur": 2.6,
  "tipo": "titulo",
  "sub": "Cada mensaje llega con su contexto."
 },
 {
  "id": "entrevista",
  "dur": 20.34,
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
    0.967
   ],
   [
    80.68,
    87.30000000000001,
    1
   ],
   [
    90.50999999999999,
    94.88918799999999,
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
    0.994
   ]
  ],
  "subs": [
   [
    0.1,
    3.57,
    "No llenas formularios. Te pregunta en voz alta, te escucha y lo anota.",
    0
   ],
   [
    3.72,
    10.19,
    "«¿Quiénes le van a mandar mensajes? Dime el nombre de cada quien y qué es de Carmen.»",
    1
   ],
   [
    10.34,
    14.57,
    "«También le va a escribir su sobrina, Marisol, que vive en Cuernavaca.»",
    1
   ],
   [
    17.12,
    20.29,
    "Si algo se entendió mal, lo corriges ahí mismo.",
    0
   ]
  ],
  "cam": [
   [
    0,
    1,
    0.5
   ],
   [
    1.2,
    1,
    0.5
   ],
   [
    2.4,
    1.22,
    0.42
   ],
   [
    15.84,
    1.22,
    0.42
   ],
   [
    16.94,
    1.3,
    0.62
   ],
   [
    99,
    1.3,
    0.62
   ]
  ]
 },
 {
  "id": "enviar",
  "dur": 13.1,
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
    10.648208,
    1
   ],
   [
    11.2,
    49.9,
    10.249
   ],
   [
    49.9,
    60.83,
    2.459
   ]
  ],
  "subs": [
   [
    0.1,
    4.83,
    "«Mami, hoy vi a Leo en su partido y metió un gol.»",
    1
   ],
   [
    4.98,
    11.45,
    "Grabas tu nota como siempre. Cuatro agentes la transcriben, eligen el dato que hace falta, revisan que no lastime y lo graban en voz.",
    0
   ]
  ],
  "chips": [
   [
    7.02,
    0,
    "transcribe"
   ],
   [
    8.1,
    0,
    "elige el dato"
   ],
   [
    9.3,
    0,
    "revisa"
   ],
   [
    10.44,
    11.85,
    "lo dice"
   ]
  ],
  "cam": [
   [
    0,
    1,
    0.5
   ],
   [
    5.128208,
    1,
    0.5
   ],
   [
    6.328208,
    1.25,
    0.38
   ],
   [
    99,
    1.25,
    0.38
   ]
  ]
 },
 {
  "id": "detenido",
  "dur": 6.48,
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
    1,
    0.5
   ],
   [
    0.9,
    1,
    0.5
   ],
   [
    2.0,
    1.3,
    0.32
   ],
   [
    5.78,
    1.3,
    0.32
   ]
  ],
  "tramos": [
   [
    3.25,
    6.49,
    1.667
   ],
   [
    6.49,
    16.5,
    2.207
   ]
  ],
  "subs": [
   [
    0.1,
    3.58,
    "Si un mensaje toca un tema que la familia pidió no mencionar, no se envía.",
    0
   ]
  ]
 },
 {
  "id": "foto",
  "dur": 10.58,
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
    1,
    0.5
   ],
   [
    3.84,
    1,
    0.5
   ],
   [
    4.9399999999999995,
    1.22,
    0.45
   ],
   [
    99,
    1.22,
    0.45
   ]
  ],
  "tramos": [
   [
    30.44,
    34.66,
    0.95
   ],
   [
    34.66,
    47.66,
    2.117
   ]
  ],
  "subs": [
   [
    0.1,
    4.39,
    "Ella solo toca un botón. Si el mensaje habla de su gato, ve a su gato.",
    0
   ],
   [
    4.54,
    10.53,
    "«Este mensaje te lo manda Ana, tu hija. Ana vive en Guadalajara.»",
    1
   ]
  ]
 },
 {
  "id": "cuidado",
  "dur": 8.56,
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
    1,
    0.3
   ],
   [
    2.360271,
    1,
    0.3
   ],
   [
    3.660271,
    1.25,
    0.5
   ],
   [
    99,
    1.25,
    0.5
   ]
  ],
  "tramos": [
   [
    4.83,
    7.190271,
    1
   ],
   [
    10.53,
    16.33,
    0.935
   ]
  ],
  "subs": [
   [
    0.1,
    2.31,
    "«¿Cómo se llamaba su gato?»",
    1
   ],
   [
    2.46,
    8.51,
    "Quien la cuida pregunta en voz alta. Recibe solo lo que la familia escribió.",
    0
   ]
  ]
 },
 {
  "id": "ia",
  "dur": 7.4,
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
    1,
    0.5
   ],
   [
    0.9,
    1,
    0.5
   ],
   [
    2.0,
    1.2,
    0.6
   ],
   [
    6.7,
    1.2,
    0.6
   ]
  ],
  "tramos": [
   [
    3.47,
    10.61,
    0.965
   ]
  ],
  "subs": [
   [
    0.1,
    7.35,
    "El expediente es de la familia. Otras inteligencias artificiales pueden leerlo, con su permiso.",
    0
   ]
  ]
 },
 {
  "id": "agentes",
  "dur": 5.88,
  "tipo": "agentes",
  "cambio": 0.3,
  "subs": [
   [
    0.1,
    5.83,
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
