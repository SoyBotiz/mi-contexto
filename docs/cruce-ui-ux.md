# Cruce: guía de memoria deteriorada × nuestro diseño

Cada regla de [memoria-deteriorada.md](memoria-deteriorada.md) contra lo que hay hoy en `app/` (pantalla de la persona). Estado al 11 de diciembre de 2026.

**Cumple** = está en el código y se midió en el navegador. **Parcial** = existe con un hueco conocido. **Falta** = no está.

## Lo que sí pide la guía

| Regla | Cómo lo hacemos | Dónde | Estado |
|---|---|---|---|
| Decir quién es: nombre y lazo, como afirmación | Título fijo «Rosa, tu hija» en todas las pantallas del mensaje | `app/persona.js` (`quien`) | Cumple |
| Foto clara y sin recortar | El expediente acepta foto por persona; se recorta al centro a 320 px. Sin foto se muestra la inicial | `web/portal.js` (`achicarFoto`) | Cumple. La familia de ejemplo trae fotos de banco libre |
| Dos opciones, cada una una acción | Nunca hay más de dos botones: «Sí, decirle algo» y «Oír otra vez». Única excepción, explicada abajo: la cuadrícula de retratos de «Mensajes guardados» | `app/persona.js` (`pantalla`) | Cumple |
| Texto e icono en cada botón | Todos los botones llevan icono y texto | `app/persona.js` (`boton`) | Cumple |
| No distinguir sólo por color | Principal: relleno coral. Segundo: blanco con contorno oscuro. Cambian relleno, icono y texto | `app/persona.css` | Cumple |
| Frases cortas, una idea por frase | El contexto se arma con plantilla: quién y lazo, más un dato. A lo mucho dos datos | `servidor/contexto.py` (`armar`) | Cumple; la familia puede editarlo a mano y alargarlo |
| Contraste alto, fondo liso, letra sin remates y grande | Fondo liso coral 50; texto de 24 px o más; botones blanco sobre coral 600 (4.7 a 1, medido) | `kit/mc.css`, `app/persona.css` | Cumple |
| Todo en una pantalla, sin desplazarse | Medido a 375 × 812: el contenido cabe sin desplazarse | `app/persona.css` | Cumple a 375 × 667, 375 × 812 y 1280 × 800; falta medir en una tableta real |
| Respuesta inmediata a cada toque | Tono breve y botón que se hunde al tocar | `app/persona.js` (`tic`) | Cumple |
| Camino simple para volver al inicio | Botón «Inicio» con icono y texto, siempre arriba a la izquierda | `app/persona.js` (`pintar`) | Cumple |
| Esperar lo que haga falta | Ninguna pantalla caduca; la grabación no tiene límite | `app/persona.js` | Cumple |
| Recordar con suavidad tras un rato sin actividad | — | — | Falta |
| Lo dicho también va escrito | En pantalla van el título («Rosa, tu hija») y el dato («Rosa vive en Francia.»); no se repite la frase completa para no saturar. El texto del mensaje se muestra mientras suena | `app/persona.js` (fase `oyendo`) | Cumple |
| Voz calmada, clara, con pausas | El agente Voz graba el contexto con una voz elegida, clonada con permiso de una muestra de frases completas y 8 % más pausada. Si no contesta, voz de respaldo del servidor; si tampoco, la del aparato a 0.92 | `servidor/voz.py`, `servidor/ncc/voz_gpu.py`, `app/persona.js` | Cumple. La familia aún no cambia la voz desde el portal |
| Botones de unos 20 mm con 10 mm entre ellos | 88 px de alto y 40 px de separación | `app/persona.css` | Parcial: falta medir en milímetros en el aparato real |
| Probar con personas que viven con memoria deteriorada | — | — | Falta |

## Lo que la guía pide evitar

| Regla | Cómo lo evitamos | Estado |
|---|---|---|
| «¿Te acuerdas de…?» | Ningún texto pregunta por la memoria; todo son afirmaciones | Cumple |
| Preguntas abiertas o muchas opciones | No hay preguntas abiertas; máximo dos botones | Cumple |
| Azul en controles importantes | Los controles son coral, blanco y tinta oscura | Cumple |
| Botones de puro icono, desplegables, navegación escondida | No hay ninguno en la pantalla de la persona | Cumple |
| Deslizar, arrastrar, mantener presionado | Sólo toque simple | Cumple |
| Texto sobre fotos o fondos cargados | El texto va sobre fondo liso; la foto va aparte, en círculo | Cumple |
| Límites de tiempo | No hay | Cumple |
| Cosas que se mueven solas | La onda de voz sólo se mueve mientras suena o se graba (medido: quieta en la pantalla de dos botones) | Cumple |
| Mayúsculas corridas, cursivas, texto largo centrado | Sin mayúsculas ni cursivas; el contexto de más de 80 letras se alinea a la izquierda | Cumple |
| Corregir o culpar | Si falla el micrófono: «No pude escucharte. Vamos a intentarlo otra vez.» «Oír otra vez» no tiene límite ni reproche | Cumple |
| Tono infantil | Tono de adulto; sin ilustraciones | Cumple |

## Decisiones tomadas por la guía

1. **Reproducción automática apagada por omisión.** La persona toca «Oír mensaje». La familia puede encenderla en el expediente.
2. **El contexto siempre va escrito**, además de dicho, porque los avisos con voz sintética se ignoran con frecuencia.
3. **El coral se queda** como color de acción: ninguna fuente lo objeta y el color problemático es el azul. En la pantalla de la persona el fondo es claro y liso; el coral saturado no se usa como fondo grande bajo texto.

## El retrato de quien se menciona

Cuando el contexto presenta a otra persona («Leo es tu nieto»), la pantalla enseña su retrato debajo, con su nombre y su lazo escritos: «Leo, tu nieto». Así se ve a quien manda el mensaje y a la persona de la que habla.

- No pregunta nada: sólo dice quién es (regla 1).
- Sale sólo del expediente, y nunca de alguien marcado «no se menciona» (reglas 3 y 4).
- Si la familia corrige el contexto y ya no nombra a esa persona, su retrato no sale.
- Va quieto y con texto escrito (reglas 5 y 6). No agrega botones (regla 2).
- Una sola imagen extra a la vez: si el mensaje trae foto de un recuerdo, va esa.
- Sale mientras oye el mensaje, con los dos retratos del mismo tamaño. Al responder se quita: en un teléfono chico empujaba los botones fuera de la pantalla, y aquí no se desliza (regla 6).

## La foto del recuerdo

Cuando el mensaje habla de un recuerdo del expediente que tiene foto, la pantalla la muestra debajo del contexto, con su título escrito.

- Una sola foto por mensaje, quieta; no se toca ni se desliza (regla 6).
- Sale sólo del expediente y nunca de un recuerdo que nombra algo vetado (reglas 3 y 4).
- No se pregunta nada sobre ella (regla 1). El retrato de quien habla se achica, no desaparece.
- La familia la ve antes de enviar y puede quitarla.
- La familia de ejemplo usa fotos de banco libre (origen en `servidor/ejemplo/CREDITOS.md`): la persona reconoce mejor una foto que un dibujo. No son de nadie relacionado con el proyecto.

## Ajustes de su pantalla

La familia los cambia en «Expediente», al editar a la persona. Todos apagados por omisión, menos las fotos.

| Ajuste | Qué hace | Regla |
|---|---|---|
| Letra más grande | Sube el tamaño de nombres, frases y botones | Sigue habiendo a lo mucho dos botones (2) |
| Voz más despacio | El contexto se dice más lento; la voz de la familia no cambia | Lo dicho sigue escrito (5) |
| Mostrar fotos de recuerdos | Apagado, ningún mensaje lleva foto | — |
| De noche no suenan solos | De 9 p.m. a 8 a.m. no hay reproducción automática aunque esté encendida | Reproducción automática apagada por omisión (8) |

Lo que llega del servidor nunca interrumpe: la pantalla no cambia mientras la persona oye o habla (`recibir` en `app/persona.js`).

## Lo que sigue

- Aviso suave tras inactividad.
- Que la familia elija la voz y las horas del silencio de noche desde el portal; hoy la voz la elige quien instala y las horas son fijas.
- Medir tamaños en milímetros en una tableta y un teléfono reales.
- Prueba con una persona con memoria deteriorada y su familia.
- Revisar guías específicas de traumatismo y evento vascular; lo leído es sobre todo de demencia.

## Memoria y funciones ejecutivas, cualquiera que sea la causa

La memoria deteriorada puede venir de una enfermedad, de un golpe, de una operación o de una temporada difícil, y puede ser pasajera. La pantalla no supone ninguna.

| Dificultad | Qué hace la pantalla de la persona |
|---|---|
| Perder la cuenta de los días | Arriba dice qué día es y si es de mañana, tarde o noche. Quieto, sin reloj que corra y sin preguntar |
| No ubicar cuándo pasó algo | «Te mandó un mensaje hoy en la mañana», «ayer», «el domingo» |
| Memoria de trabajo corta | Al terminar de oír, lo que dijo se queda escrito junto a «Responderle»: no hace falta acordarse para contestar |
| Empezar una tarea | Una sola acción principal por pantalla, con icono y palabra |
| No saber si el toque sirvió | Al tocar «Ya terminé» la pantalla dice «Estoy mandando tu respuesta» hasta que sale |
| Errores | Se dice qué pasó sin culpa y distinguiendo: no se oyó, o no salió |

En el portal de la familia, que también se usa con cansancio y prisa: cada icono de la barra lleva su palabra, todo toque mide al menos 44 px, la letra mínima es de 14 px y «Sin escuchar» va en ámbar, no en rojo de error.

Después de oír el mensaje, la pantalla no deja sólo un botón: pregunta «¿Quieres decirle algo a Rosa?», en voz (la misma del contexto) y por escrito, con «Sí, decirle algo» y «Oír otra vez». La frase es fija y sólo lleva el nombre de quien escribió; no pregunta por la memoria.

## Mensajes guardados y «oír otra vez»

| Necesidad | Cómo se cumple |
|---|---|
| Volver a un mensaje sin tener que recordarlo | «Mensajes guardados» en el inicio. Se reconoce a la persona por su foto, nombre y lazo: no se pide recordar nada ni se pregunta nada. |
| No saturar | Una cuadrícula de retratos (a lo mucho seis por hoja) y, al tocar uno, un mensaje a la vez con los dos botones de siempre. No hay desplazamiento. |
| Saber dónde se está | Arriba dice «Mensajes guardados» o «Mensaje 1 de 2 de Leo»; «Inicio» sigue en su lugar. |
| Saber qué se va a repetir | Sin mensajes nuevos, el inicio muestra el retrato de quien mandó el último que oyó y cuándo lo mandó; el botón lo nombra: «Oír otra vez el de Ana». |
| Que «el último» sea el último de verdad | El servidor anota cuándo se oyó cada mensaje (`oido`). Antes se tomaba el más nuevo por fecha de envío, que podía no ser el que acababa de oír. |
| Oír uno guardado | Suena igual que uno nuevo: primero el contexto, luego el mensaje, y puede responder. |

### Excepción a «a lo mucho dos botones por pantalla»

La cuadrícula de «Mensajes guardados» es la única pantalla de la persona con más de dos toques posibles. La decidió el dueño del proyecto el 11 de diciembre. Por qué se sostiene y qué la acota:

- **Son caras, no opciones que leer.** Elegir a alguien por su foto es reconocer, no recordar; pasar persona por persona obligaba a retener a quién se buscaba.
- **Orden fijo.** Cada cara está siempre en el mismo lugar, en el orden en que la familia está anotada. No se reordena por fecha ni por número de mensajes.
- **A lo mucho seis por hoja**, cada una con nombre, lazo y cuántos mensajes tiene. Si hay más personas, «Ver más personas» pasa de hoja.
- **Mensaje nuevo:** la marca «Nuevo» va sobre el retrato; la cara no se mueve.
- **Sin otros botones** en esa pantalla, salvo «Inicio». El resto de la pantalla de la persona sigue con dos botones.
