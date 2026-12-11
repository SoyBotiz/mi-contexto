# Diseño para memoria deteriorada — qué sí y qué no

Resumen propio de guías publicadas, revisadas el 10 de diciembre de 2026. Aplica a la **pantalla de la persona**; el portal de la familia sigue reglas normales de accesibilidad.

## Alcance

Mi Contexto es para **memoria deteriorada**, no para un diagnóstico en particular:

- demencia, incluido Alzheimer;
- pérdida de memoria por traumatismo o daño cerebral;
- pérdida de memoria tras un evento vascular u otra causa.

**Qué respalda esta guía y qué no.** Casi todas las fuentes leídas son sobre demencia; la del W3C cubre discapacidad cognitiva en general. No se revisaron guías específicas de traumatismo ni de evento vascular. Las reglas de abajo se aplican a todos los casos como punto de partida prudente, no como algo probado para cada uno.

**Lo que cambia entre casos, y por eso lo decide la familia en el expediente:**

- cuánto contexto necesita la persona (sólo quién habla, o también un dato);
- si los mensajes suenan solos o esperan un toque;
- qué temas no se mencionan, por ejemplo el accidente mismo;
- la edad y el trato: una persona joven en recuperación no es una persona mayor.

El producto no diagnostica, no mide la memoria y no dice a qué caso pertenece nadie.

Ninguna fuente habla de una interfaz coral en pantalla. Donde la regla es deducción nuestra y no cita, se marca como **(deducción)**.

## Sí

| Regla | Fuente |
|---|---|
| Decir quién es: nombre y lazo, como afirmación, con foto clara y sin recortar | Alzheimer's Society; DEEP |
| Ofrecer dos opciones, cada una una acción concreta | Alzheimer Society of Canada; Alzheimer's Society |
| Todo botón lleva texto visible y un icono conocido | W3C COGA 4.2.7 y 4.5.6; Joddrell y Astell |
| Frases cortas, una idea por frase, tono de adulto | W3C COGA 4.4.5; DEEP |
| Contraste alto (4.5 a 1 en texto), fondo liso, letra sin remates y grande | Alzheimer's Society; AbilityNet |
| Todo en una pantalla, sin desplazarse | W3C COGA 4.3.4; Link y otros |
| Respuesta inmediata, visible y sonora, a cada toque | W3C COGA 4.5.10; Joddrell y Astell |
| Un camino simple y siempre visible para volver al inicio | Alzheimer's Society; W3C COGA 4.5.2 |
| Esperar lo que haga falta; recordar con suavidad tras un rato sin actividad | W3C COGA 4.5.9; Joddrell y Astell |
| Lo que se dice en voz también va escrito; voz calmada, clara y con pausas | Astell 2014; Alzheimer's Society |
| Botones grandes y separados: unos 20 mm, con 10 mm entre ellos | Estudios con adultos mayores; **(deducción)** para demencia |
| Probar con personas que viven con demencia | Joddrell y Astell; W3C COGA |

## No

| Regla | Fuente |
|---|---|
| Preguntar «¿te acuerdas de…?» o «¿sabes quién es?» | Alzheimer's Society |
| Preguntas abiertas o muchas opciones | Alzheimer's Society; Alzheimer's Association |
| Azul en controles importantes; pares azul con verde | Alzheimer's Society; AbilityNet |
| Distinguir botones sólo por color | AbilityNet |
| Botones de puro icono, menús desplegables, navegación escondida | Joddrell y Astell; Alzheimer's Society |
| Deslizar, arrastrar, mantener presionado o toques con tiempo | Evidencia débil; en parte **(deducción)** |
| Texto encima de fotos, patrones o fondos cargados | DEEP; W3C COGA 4.4.11 |
| Límites de tiempo que borren la pantalla o una grabación | W3C COGA 4.5.9 |
| Carruseles, ventanas emergentes, avatares o cosas que se mueven solas | W3C COGA 4.5.1; AbilityNet |
| Texto corrido en mayúsculas, cursivas o centrado largo | AbilityNet; DEEP |
| Corregir, culpar o decir «ya lo oíste» | Alzheimer's Association; Alzheimer's Society |
| Ilustraciones infantiles o tono condescendiente | DEEP; AbilityNet |

## Color

- No se encontró ninguna fuente seria que diga que el rojo altera o alarma a personas con demencia. Circula en blogs; se trata como afirmación sin respaldo.
- Tampoco hay fuente que diga que el rojo «se ve mejor». Lo que sí aparece es que importa el **contraste**, no el tono: en un estudio pequeño (9 personas), vajilla de color intenso mejoró la ingesta y la de tono pastel casi no.
- El azul sí es problemático: Alzheimer's Society pide evitarlo en componentes importantes. Estudios de visión reportan más errores en azul y verde, y mejor distinción en rojo y amarillo (leídos sólo en resumen).
- **(Deducción)** Coral como color de acción sobre fondo claro y liso es coherente con las guías. No usar coral saturado como fondo grande debajo de texto en la pantalla de la persona.

## Tres tensiones con nuestro diseño

1. **Reproducción automática.** Las guías web piden apagarla. Nuestra pantalla tiene un solo propósito y ninguna fuente trata ese caso. Decisión segura: un toque para oír, o reproducción automática sólo si la familia la activa. «Oír otra vez» siempre visible y sin límite.
2. **Voz sintética.** En un estudio, los avisos hablados con voz sintética se ignoraban con frecuencia; el texto y una animación breve funcionaron mejor. El contexto siempre va escrito además de dicho. **(Deducción)** Una voz natural o conocida es preferible.
3. **Texto centrado.** La pantalla de la persona centra dos frases cortas. Las guías piden alinear a la izquierda el texto largo. Si el contexto crece, se alinea a la izquierda.

## Fuentes

1. W3C, *Making Content Usable for People with Cognitive and Learning Disabilities* — https://www.w3.org/TR/coga-usable/
2. Alzheimer's Society, diseño digital para personas con demencia — https://www.alzheimers.org.uk/blog/how-design-website-someone-affected-dementia
3. Alzheimer's Society, consejos de comunicación — https://www.alzheimers.org.uk/about-dementia/symptoms-and-diagnosis/symptoms/tips-for-communicating-dementia
4. Joddrell y Astell (2016), revisión sobre pantallas táctiles y demencia — https://pmc.ncbi.nlm.nih.gov/articles/PMC5454556
5. DEEP, *Writing dementia-friendly information* — https://greatermanchester.communitypharmacy.org.uk/wp-content/uploads/sites/118/2017/09/DEEP-Guide-Writing-dementia-friendly-information.pdf
6. AbilityNet, *Designing for dementia* — https://abilitynet.org.uk/factsheets/designing-dementia
7. Link y otros, *Tapping Into the Future* (revisión) — https://www.open-access.bcu.ac.uk/16826/1/Author%20Accepted%20Manuscript.pdf

## Lo que no se revisó

- La hoja completa de lineamientos de Alzheimer's Society (sólo su resumen).
- Los estudios de visión de color, leídos sólo en resumen.
- No se encontró material de Dementia Australia ni la guía de DEEP sobre sitios web.
