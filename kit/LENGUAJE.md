# Mi Contexto — lenguaje visual y de voz

Guía viva: abre `kit/index.html`. Estilos: `kit/mc.css` (un archivo, sin compilación).

## Para empezar una pantalla

```html
<link rel="stylesheet" href="kit/mc.css">
<body class="mc">
  <div class="mc-tarjeta">
    <h2 class="mc-encabezado">Quién es quién</h2>
    <button class="mc-boton">Agregar familiar</button>
  </div>
</body>
```

Todo lleva el prefijo `mc-`. Los estados van con `es-` (`es-hecho`, `es-activo`, `es-veto`, `es-viva`). Las variantes van con `--` (`mc-boton--suave`).

## Tres reglas

1. **Una cosa a la vez.** Cada pantalla tiene una sola acción principal en coral. Si hay dos botones coral, sobra uno.
2. **Cálido, no clínico.** Esquinas redondas, sombras suaves, letra redonda. Nada de rojo de alarma, tablas densas ni jerga médica.
3. **Dos escalas.** La familia usa el tamaño normal. La pantalla de la persona usa `mc-persona-vista`: letra de 24 px o más, botones de 88 px, a lo mucho dos, sin menús. Ver `docs/memoria-deteriorada.md`.

## Color

| Token | Valor | Uso |
|---|---|---|
| `--mc-coral-500` | `#F2484B` | Acentos sin texto encima: onda de voz, bordes, anillos. |
| `--mc-coral-600` | `#D6363B` | Botones, etiquetas y cabeceras con texto blanco. |
| `--mc-coral-700` | `#B3262C` | Texto coral sobre blanco o sobre coral 100. |
| `--mc-coral-300` | `#F8A5A3` | Fondo de escenas para capturas y video. |
| `--mc-coral-100` / `50` | `#FDE4E2` / `#FFF4F3` | Botón suave, bloque de contexto, zonas de soltar. |
| `--mc-tinta` / `-2` / `-3` | `#171C2B` / `#4F566B` / `#5F6679` | Texto principal, secundario y de apoyo. |
| `--mc-noche` | `#101935` | Etiqueta «Respondió», avisos y foco del teclado. |
| `--mc-ok`, `--mc-espera`, `--mc-veto` | verde, ámbar, lila | Estados. El coral nunca significa error. |

El coral es marca y acción, no peligro. Para avisar de algo pendiente se usa ámbar; para lo vetado por la familia, lila.

## Letra

Nunito (licencia abierta, incluida en `kit/fuentes`). Clases: `mc-portada`, `mc-titulo`, `mc-subtitulo`, `mc-encabezado`, `mc-chico`, `mc-mini`, `mc-rotulo`. Títulos en peso 800–900; lectura en 400–600.

## Forma y espacio

- Espacio en múltiplos de 4: `--mc-1` (4 px) a `--mc-8` (72 px).
- Radios: 12 (campos), 20 (tarjetas), 28 (tarjetas altas y barras), píldora (botones y etiquetas).
- Sombras: `--mc-sombra-1` para tarjetas, `--mc-sombra-2` para lo que flota, `--mc-sombra-coral` sólo bajo botones coral.
- Iconos: trazo de 2 px, sin relleno, `class="mc-icono"`. Heredan el color del texto.

## Componentes

| Clase | Qué es |
|---|---|
| `mc-boton` (`--suave`, `--claro`, `--linea`, `--chico`, `--grande`, `--ancho`) | Botón. El coral sólido es la acción principal. |
| `mc-redondo` (`--claro`) | Botón circular de una sola acción: grabar, oír. |
| `mc-tarjeta` (`--alta`, `--coral`, `--plana`) | Contenedor. |
| `mc-chip` (`--ok`, `--pide`, `--espera`, `--veto`, `--neutro`) | Etiqueta de estado. |
| `mc-retrato` (`--chico`, `--grande`, `--enorme`, `--anillo`, tonos) | Inicial o foto real de la persona. Nunca fotos de banco. |
| `mc-persona` | Renglón de alguien del expediente. |
| `mc-pasos` | Pasos numerados; el actual lleva `aria-current="step"`. |
| `mc-campo` | Etiqueta, entrada y ayuda. |
| `mc-soltar` | Zona para soltar archivos (envuelve un `input type="file"`). |
| `mc-mensaje` + `mc-contexto` | El mensaje y la frase que la persona verá primero. |
| `mc-onda` | Onda de voz; con `es-viva` se mueve. |
| `mc-agentes` + `mc-agente` | Lista de lo que hizo cada agente. |
| `mc-aviso` (`--ok`) | Confirmación breve. |
| `mc-dato` | Número grande con su explicación. |
| `mc-heroe` | Cabecera coral con base curva. |
| `mc-nav` | Barra inferior con el botón de grabar al centro. |
| `mc-persona-vista` | Pantalla completa de la persona. |
| `mc-telefono` | Marco de teléfono, sólo para guía y video. |

## Voz

Hablamos como un familiar atento, no como un sistema.

**A la persona**
- Frases de 12 palabras o menos. Un dato por frase.
- Primero quién, luego el lazo: «Rosa, tu hija».
- Presente y afirmación. Nunca se le pregunta si recuerda algo.
- A lo mucho dos datos de contexto por mensaje.
- Sólo datos del expediente que la familia aprobó. Nada inventado.

**A la familia**
- Decimos qué pasó, no cómo funciona: «Tu mensaje ya está con Carmen».
- Las dudas son preguntas concretas: «¿Leo es hijo de Rosa?».
- Mostramos qué agente hizo qué y qué se quitó, en una línea cada uno.

**Palabras**

| Decimos | No decimos |
|---|---|
| Carmen, tu mamá, la persona | paciente, usuario, enfermo |
| familia, expediente | cuidador primario, perfil clínico |
| escuchó, respondió | reprodujo, interactuó |
| falta un dato | error, inválido |
| no se menciona | bloqueado, prohibido |
| bitácora | reporte clínico, evaluación |

**Nunca**
- «¿Te acuerdas de…?» ni ninguna pregunta que examine.
- Prometer mejoría, tratamiento o diagnóstico.
- Mencionar un tema que la familia marcó como «no se menciona».

## Accesibilidad

- Texto normal con contraste de 4.5 a 1 o más; por eso los botones usan coral 600.
- Todo se puede usar con teclado; el foco es un anillo color noche.
- Las animaciones se apagan con «reducir movimiento» del sistema.
- Zonas de toque de 48 px o más; 88 px en la pantalla de la persona.
