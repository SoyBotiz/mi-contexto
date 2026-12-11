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
  "dur": 4.1,
  "tipo": "gancho",
  "clip": "persona",
  "ancho": 600,
  "cambio": 1.9,
  "tramos": [
   [
    14.53,
    16.83,
    0.561
   ]
  ],
  "subs": [
   [
    0.1,
    4.05,
    "Mi mamá recibía nuestros mensajes, pero no siempre sabía de quién eran.",
    0
   ]
  ]
 },
 {
  "id": "oir",
  "dur": 8.9,
  "clip": "persona",
  "ancho": 600,
  "cap": [
   "LA VOZ REAL DE LA APP",
   "Quién le habla y de quién",
   "Su hija y su nieto, cada uno con su foto."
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
    16.79,
    21.78875,
    1
   ],
   [
    21.78875,
    25.68875,
    1
   ]
  ],
  "subs": [
   [
    0.1,
    4.95,
    "«Este mensaje te lo manda Rosa, tu hija. Leo es tu nieto.»",
    1
   ],
   [
    5.1,
    8.85,
    "Ahora, antes de cada mensaje, oye quién le habla y de quién le hablan.",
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
  "dur": 19.33,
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
    95.90229,
    1
   ],
   [
    98.27,
    101.27,
    1.579
   ],
   [
    102.59,
    105.89,
    0.927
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
    13.82,
    "«También le va a escribir su sobrina, Marisol, que vive en Cuernavaca.»",
    1
   ],
   [
    15.87,
    19.28,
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
    14.829999999999998,
    1.396,
    0.42
   ],
   [
    15.929999999999998,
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
  "dur": 19.87,
  "clip": "enviar",
  "lado": "izq",
  "cap": [
   "02 · CUATRO AGENTES",
   "Preparan cada mensaje",
   ""
  ],
  "tramos": [
   [
    5.38,
    11.16966,
    1
   ],
   [
    12.26,
    21.98,
    1.385
   ],
   [
    21.98,
    32.91,
    1.548
   ]
  ],
  "subs": [
   [
    0.1,
    5.74,
    "«Hola, ma. Te cuento que hoy jugó Leo y metió un gol. Salió bien contento.»",
    1
   ],
   [
    5.89,
    12.76,
    "Grabas tu nota como siempre. Cuatro agentes la transcriben, eligen el dato que hace falta, revisan que no lastime y lo graban en voz.",
    0
   ],
   [
    12.91,
    19.82,
    "El contexto no se inventa. Los agentes leen tu mensaje y eligen, del expediente que dictó la familia, el dato que lo explica.",
    0
   ]
  ],
  "chips": [
   [
    8.06,
    0,
    "transcribe"
   ],
   [
    9.2,
    0,
    "elige el dato"
   ],
   [
    10.47,
    0,
    "revisa"
   ],
   [
    11.68,
    13.16,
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
    6.03966,
    1.0,
    0.5
   ],
   [
    7.23966,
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
  "dur": 6.72,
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
    6.0200000000000005,
    1.54,
    0.32
   ]
  ],
  "tramos": [
   [
    3.25,
    6.49,
    1.607
   ],
   [
    6.49,
    16.5,
    2.128
   ]
  ],
  "subs": [
   [
    0.1,
    3.82,
    "Si un mensaje toca un tema que la familia pidió no mencionar, se detiene.",
    0
   ]
  ]
 },
 {
  "id": "foto",
  "dur": 9.32,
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
    2.621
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
    9.27,
    "«Este mensaje te lo manda Ana, tu hija. Ana vive en Guadalajara.»",
    1
   ]
  ]
 },
 {
  "id": "cuidado",
  "dur": 6.78,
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
    1.4,
    1.0,
    0.3
   ],
   [
    2.7,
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
    6.23,
    1
   ],
   [
    10.53,
    16.33,
    1.078
   ]
  ],
  "subs": [
   [
    1.5,
    6.73,
    "Quien la cuida puede preguntar en voz alta. Recibe solo lo que la familia escribió.",
    0
   ]
  ]
 },
 {
  "id": "deska",
  "dur": 9.02,
  "clip": "deska",
  "ancho": 595,
  "lado": "izq",
  "cap": [
   "06 · DENTRO DE DESKA",
   "Un agente ordena las fotos",
   "La familia confirma. Nada entra solo."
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
    1.216,
    0.5
   ],
   [
    99,
    1.216,
    0.5
   ]
  ],
  "tramos": [
   [
    0.2,
    1.4,
    1
   ],
   [
    1.6,
    12.75,
    1.426
   ]
  ],
  "subs": [
   [
    1.3,
    8.97,
    "También vive dentro de Deska. Un agente mira las fotos de una carpeta, y la familia solo confirma quién sale en cada una.",
    0
   ]
  ]
 },
 {
  "id": "agentes",
  "dur": 6.6,
  "tipo": "agentes",
  "cambio": 0.3,
  "subs": [
   [
    0.1,
    6.55,
    "Siete agentes. Ninguno inventa. Lo que ella oye, lo escribió su familia.",
    0
   ]
  ]
 },
 {
  "id": "final",
  "dur": 2.6,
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
