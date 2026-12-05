---
name: medicOS
description: La hoja de evolución de terapia intensiva, calculada. Seis datos, fenotipo y palancas.
colors:
  # Día (:root). Las claves son los nombres de las variables CSS de src/styles/index.css.
  shell: "#0f4a3c"
  shell-hi: "#17604e"
  shell-lo: "#0a372c"
  shell-rule: "#2a6957"
  on-shell: "#f2f8f4"
  on-shell-dim: "#a9c9bd"
  ground: "#e9f0ec"
  surface: "#fbfdfb"
  surface-2: "#f0f5f2"
  surface-3: "#e3ebe6"
  rule: "#d2dfd8"
  rule-strong: "#a9bfb4"
  field: "#7d968a"
  ink: "#10241d"
  ink-2: "#3d564c"
  ink-3: "#536c61"
  action: "#86e05e"
  action-hi: "#9aec77"
  action-lo: "#6fce46"
  on-action: "#072a1f"
  action-edge: "#0f4a3c"
  art: "#cf3a2f"
  art-wash: "rgb(207 58 47 / 0.1)"
  ven: "#2f5fd0"
  ven-wash: "rgb(47 95 208 / 0.1)"
  ok: "#0f6b4a"
  ok-bg: "#dff3e8"
  ok-mark: "#1f9d6c"
  warn: "#7a4f00"
  warn-bg: "#fdeeb8"
  warn-mark: "#d99a00"
  bad: "#9c3a08"
  bad-bg: "#fde0cc"
  bad-mark: "#d9590f"
  zone-coupled: "rgb(31 157 108 / 0.13)"
  zone-vasoplegia: "rgb(47 95 208 / 0.1)"
  zone-mixed: "rgb(126 87 194 / 0.12)"
  zone-pump: "rgb(217 89 15 / 0.13)"
  zone-afterload: "rgb(217 154 0 / 0.16)"
  tex-blue: "#3aa0f0"
  tex-edge: "#1a5a90"
  tex-shadow: "#0b3d68"
  tex-bubble: "#ffffff"
  tex-ink: "#0b1420"
  tex-celebrate: "#fff7c7"
  tex-warn: "#ffe4b5"
  tex-info: "#d8ecff"
  # Noche ([data-theme='dark']). Solo las variables que cambian; el resto se hereda del día.
  night-shell: "#071f19"
  night-shell-hi: "#0e2e25"
  night-shell-lo: "#04140f"
  night-shell-rule: "#17362c"
  night-on-shell: "#e3efe9"
  night-on-shell-dim: "#8fb0a3"
  night-ground: "#0a1512"
  night-surface: "#101c18"
  night-surface-2: "#16251f"
  night-surface-3: "#1d3029"
  night-rule: "#22352d"
  night-rule-strong: "#3a5347"
  night-field: "#5b786b"
  night-ink: "#e6f0eb"
  night-ink-2: "#b3c7bd"
  night-ink-3: "#8aa397"
  night-action-edge: "#86e05e"
  night-art: "#ef6b62"
  night-art-wash: "rgb(239 107 98 / 0.14)"
  night-ven: "#6b98f2"
  night-ven-wash: "rgb(107 152 242 / 0.14)"
  night-ok: "#6ad9a3"
  night-ok-bg: "#12372a"
  night-ok-mark: "#3fbf85"
  night-warn: "#f2c458"
  night-warn-bg: "#3a2f0d"
  night-warn-mark: "#e0a91f"
  night-bad: "#ffa477"
  night-bad-bg: "#40200f"
  night-bad-mark: "#f0773a"
  night-zone-coupled: "rgb(63 191 133 / 0.16)"
  night-zone-vasoplegia: "rgb(107 152 242 / 0.14)"
  night-zone-mixed: "rgb(167 139 250 / 0.15)"
  night-zone-pump: "rgb(240 119 58 / 0.16)"
  night-zone-afterload: "rgb(224 169 31 / 0.16)"
  night-tex-bubble: "#0e2940"
  night-tex-ink: "#e8f1fa"
  night-tex-celebrate: "#3a3310"
  night-tex-warn: "#45300e"
  night-tex-info: "#10345a"
typography:
  display:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "2.375rem"
    fontWeight: 650
    lineHeight: "2.5rem"
    letterSpacing: "-0.012em"
  headline:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.875rem"
    fontWeight: 650
    lineHeight: "2.125rem"
    letterSpacing: "-0.012em"
  headline-sm:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.5rem"
    fontWeight: 650
    lineHeight: "1.8125rem"
    letterSpacing: "-0.012em"
  title:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.25rem"
    fontWeight: 650
    lineHeight: "1.625rem"
    letterSpacing: "-0.012em"
  title-sm:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 650
    lineHeight: "1.5rem"
    letterSpacing: "-0.012em"
  body:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: "1.375rem"
  body-sm:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: "1.1875rem"
  caption:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "1.0625rem"
  label:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 620
    lineHeight: "1rem"
    letterSpacing: "0.055em"
    fontVariation: "'wdth' 78"
  numeral:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.875rem"
    fontWeight: 650
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "'tnum' 1, 'lnum' 1"
  button:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 620
    lineHeight: "1.25rem"
    letterSpacing: "-0.005em"
  tag:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.75rem"
    fontWeight: 640
    lineHeight: 1
    letterSpacing: "0.01em"
    fontVariation: "'wdth' 88"
rounded:
  xs: "3px"
  sm: "6px"
  md: "10px"
  lg: "16px"
  full: "9999px"
spacing:
  "1": "4px"
  "1.5": "6px"
  "2": "8px"
  "3": "12px"
  "3.5": "14px"
  "4": "16px"
  "8": "32px"
  page-inline-lg: "2rem"
  page-inline-xl: "3rem"
  rail-w: "232px"
  topbar-h: "56px"
  tabbar-h: "60px"
components:
  button-action:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 1.125rem"
    height: "3rem"
  button-action-hover:
    backgroundColor: "{colors.action-hi}"
  button-action-active:
    backgroundColor: "{colors.action-lo}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 1.125rem"
    height: "3rem"
  button-ink-hover:
    backgroundColor: "{colors.ink-2}"
  button-line:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 1.125rem"
    height: "3rem"
  button-line-hover:
    backgroundColor: "{colors.surface-2}"
  button-line-active:
    backgroundColor: "{colors.surface-3}"
  button-quiet:
    textColor: "{colors.ink-2}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 1.125rem"
    height: "3rem"
  button-quiet-hover:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.ink}"
  button-danger:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.bad}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 1.125rem"
    height: "3rem"
  button-danger-hover:
    backgroundColor: "{colors.bad-bg}"
  button-shell:
    textColor: "{colors.on-shell}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 1.125rem"
    height: "3rem"
  button-shell-hover:
    backgroundColor: "{colors.shell-hi}"
  button-shell-active:
    backgroundColor: "{colors.shell-lo}"
  button-sm:
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "0 0.75rem"
    height: "2.25rem"
  field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 0.875rem"
    height: "3rem"
  field-disabled:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink-3}"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.xs}"
    padding: "0 0.75rem 0 0.625rem"
    height: "2.5rem"
  chip-pressed:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  tag-ok:
    backgroundColor: "{colors.ok-bg}"
    textColor: "{colors.ok}"
    typography: "{typography.tag}"
    rounded: "{rounded.xs}"
    padding: "0 0.5rem 0 0.375rem"
    height: "1.5rem"
  tag-warn:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn}"
    typography: "{typography.tag}"
    rounded: "{rounded.xs}"
    padding: "0 0.5rem 0 0.375rem"
    height: "1.5rem"
  tag-bad:
    backgroundColor: "{colors.bad-bg}"
    textColor: "{colors.bad}"
    typography: "{typography.tag}"
    rounded: "{rounded.xs}"
    padding: "0 0.5rem 0 0.375rem"
    height: "1.5rem"
  tag-plain:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.ink-2}"
    typography: "{typography.tag}"
    rounded: "{rounded.xs}"
    padding: "0 0.5rem 0 0.375rem"
    height: "1.5rem"
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
  field-cell:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.numeral}"
    padding: "0.625rem 0.875rem 0.5rem"
  keypad-key:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "3.375rem"
  keypad-key-active:
    backgroundColor: "{colors.surface-3}"
  nav-item:
    textColor: "{colors.on-shell-dim}"
    rounded: "{rounded.sm}"
    padding: "0 0.75rem"
    height: "2.75rem"
  nav-item-hover:
    backgroundColor: "{colors.shell-hi}"
    textColor: "{colors.on-shell}"
  nav-item-active:
    backgroundColor: "{colors.shell-lo}"
    textColor: "{colors.on-shell}"
  tex-bubble:
    backgroundColor: "{colors.tex-bubble}"
    textColor: "{colors.tex-ink}"
    padding: "0.75rem 0.875rem"
---

# Design System: medicOS

## Overview

**Creative North Star: "La hoja de evolución, calculada"**

medicOS es la planilla impresa de terapia intensiva y el registro de anestesia, pero la hoja contesta. Un armazón verde de formulario a plena fuerza (riel a la izquierda en pantallas anchas; encabezado y barra de pestañas en el teléfono) rodea áreas de trabajo de papel blanco frío. El texto va en tinta verde-negra de formulario. Los datos se escriben con dos biromes: rojo arterial para Ea y presiones, azul para Ees; el cociente y la evolución del paciente van en la tinta del formulario. Hay un único color que se puede apretar, el verde de la gorra de Tex.

La densidad es la de un formulario: celdas fijas unidas por filetes de 1 px, etiquetas angostas en mayúsculas, cifras tabulares que se resuelven en su lugar sin mover nada. La profundidad es casi nula; la jerarquía la dan el filete, el peso de la tinta y el tamaño de la cifra. Tex, la mascota pixel-art del estudio, anota al margen dentro de su propio globo de marco escalonado y es el único elemento que conserva su estética propia.

El sistema tiene dos temas con la misma estructura: día (por defecto, luz de sala) y noche (unidad en penumbra). El tema noche no es un monitor: sigue siendo la hoja, con el papel oscurecido y las tintas aclaradas. Rechazos confirmados por el contrato de dirección: la calculadora médica blanca y turquesa que termina en una caja de color, y el disfraz de monitor negro con trazos neón.

**Key Characteristics:**
- Armazón de un solo matiz a plena fuerza (`--shell`), nunca cromo gris.
- Papel en tres pasos tonales (`--ground`, `--surface`, `--surface-2/3`) separados por filetes, no por sombras.
- Verde de acción (`--action`) solo en lo que se aprieta o en lo que está recibiendo lo que tipeás.
- Rojo y azul (`--art`, `--ven`) solo para datos; su color lo lleva la marca, nunca la palabra.
- Estado siempre con ícono y palabra, nunca con color solo.
- Una familia, Archivo Variable, con su eje de ancho para las etiquetas de formulario y cifras tabulares para todo valor.
- Objetivos táctiles de 48 px como base (3rem); teclado numérico propio al alcance del pulgar.
- Movimiento de estado, no de espectáculo: 75–150 ms en controles, un solo trazo dibujado al guardar, Tex en cuadros escalonados.

## Colors

Un verde de formulario comprometido, papel frío con un velo verde, tres tintas, y color saturado reservado por función: uno para apretar, dos para datos, tres para estado. La fuente normativa son las variables CSS de `src/styles/index.css`; los valores de noche viven en el frontmatter con el prefijo `night-`.

### Primary
- **Verde de formulario** (`shell` #0f4a3c; noche #071f19): el armazón. Riel de escritorio, encabezado y barra de pestañas del teléfono, `theme-color` del navegador y fondo de `html`. Sus vecinos `shell-hi` y `shell-lo` son el hover y el ítem activo dentro del armazón; `shell-rule` es su filete.
- **Verde de gorra** (`action` #86e05e, igual en ambos temas): el único color que se aprieta. Botón primario, tecla "Siguiente", interruptor encendido, perilla del simulador, la barra de 3 px del ítem de navegación activo, la base de 5 px de la celda que está recibiendo el dato, el anillo de foco de los campos y la selección de texto. Texto encima en `on-action`; borde en `action-edge` (de día el verde del armazón, de noche el propio verde de acción).

### Secondary
- **Rojo arterial** (`art` #cf3a2f; noche #ef6b62): tinta de birome para Ea y presiones. Trazos, puntos, carets y la marca de leyenda `.key-art`.
- **Azul de birome** (`ven` #2f5fd0; noche #6b98f2): tinta para Ees. Trazos, puntos y `.key-ven`.

### Tertiary
- **Estado** en tríadas texto / fondo / marca: `ok` (#0f6b4a sobre `ok-bg`), `warn` (#7a4f00 sobre `warn-bg`, el ámbar de resaltador) y `bad` (#9c3a08 sobre `bad-bg`). Las variantes `-mark` son los rellenos saturados para segmentos de escala y bordes de error. `bad` es un naranja quemado, deliberadamente distinto del rojo arterial.
- **Terreno de fenotipos** (`zone-coupled`, `zone-vasoplegia`, `zone-mixed`, `zone-pump`, `zone-afterload`): lavados translúcidos al 10–16 % que pintan las zonas fijas del mapa y la banda de acople de la hoja de evolución. Son idioma fijo debajo del dato.
- **Paleta de Tex** (`tex-edge`, `tex-shadow`, `tex-bubble`, `tex-ink` y los tonos `tex-celebrate`, `tex-warn`, `tex-info`): propia de la mascota, no del formulario. De noche el globo pasa de blanco a su azul profundo (#0e2940) y conserva el marco.

### Neutral
- **Papel**: `ground` (#e9f0ec; noche #0a1512) es la mesa; `surface` (#fbfdfb; noche #101c18) es la hoja; `surface-2` y `surface-3` son hover, presionado, columna seleccionada y esqueletos de carga.
- **Filetes**: `rule` (#d2dfd8) para filetes impresos y separadores de fila; `rule-strong` (#a9bfb4) para el contorno de bloques de celdas, teclas y marcadores vacíos; `field` (#7d968a) para el borde de 1.5 px de todo lo que acepta entrada.
- **Tinta**: `ink` (#10241d; noche #e6f0eb) para texto, valores, el cociente y la evolución; `ink-2` para texto secundario; `ink-3` para etiquetas de formulario, unidades y notas.

### Named Rules
**The Press Rule.** El verde de acción aparece solo en lo que se puede apretar o en lo que está tomando tu entrada ahora. Nunca en un título, un dato, un fondo de sección ni un adorno.

**The Two Pens Rule.** Rojo es Ea y presiones; azul es Ees. No significan estado, no son acento y no tiñen texto: el color va en la marca (`.key`, trazo, punto) y la palabra queda en tinta. Ea/Ees y la evolución del paciente se escriben en `ink`. No se agrega una tercera tinta de dato: un violeta junto al azul colapsa en protanopía.

**The Icon And Word Rule.** Todo estado lleva ícono y palabra. El color acompaña, nunca informa solo.

**The Fixed Terrain Rule.** Los colores de zona son idioma fijo y translúcido debajo; el recorrido del paciente va encima en tinta y nunca edita el terreno.

## Typography

**Display Font:** Archivo Variable (con ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif)
**Body Font:** Archivo Variable (la misma familia)
**Label/Mono Font:** Archivo Variable en ancho angosto (`font-stretch: 78%`), no una familia distinta

**Character:** Una sola grotesca variable hace todo el trabajo cambiando de eje: peso para la jerarquía, ancho para la voz de formulario. Se carga desde `@fontsource-variable/archivo/wdth.css` (ejes de peso y de ancho), con `font-optical-sizing: auto` y `font-synthesis: none`. Los pesos son valores intermedios del eje, no los escalones de 100.

### Hierarchy
- **Display** (650, 2.375rem / 2.5rem, -0.012em): solo el título de la página de lectura larga en pantallas anchas.
- **Headline** (650, 1.875rem / 2.125rem; 1.5rem / 1.8125rem como paso menor): título de pantalla impreso sobre el papel en escritorio y nombre del fenotipo en el resultado.
- **Title** (650, 1.25rem / 1.625rem; 1.0625rem / 1.5rem como paso menor): encabezados de sección ("Evolución", "Qué mover") y título de hoja emergente. Todos los `h1`–`h4` llevan `text-wrap: balance`.
- **Body** (400, 0.9375rem / 1.375rem): texto base. Pasos menores 0.8125rem / 1.1875rem (secundario, botones chicos, opciones) y 0.75rem / 1.0625rem (notas, fuentes, leyendas). Los párrafos explicativos se limitan a 60–70ch. Énfasis dentro del cuerpo con 560–620, no con color.
- **Label** (620, 0.6875rem / 1rem, 0.055em, mayúsculas, ancho 78 %, color `ink-3`): la utilidad `label-form`. Nombre de campo, cabeza de columna, título de un grupo de controles.
- **Numeral** (650, 1.875rem, interlineado 1, -0.02em, `tnum` + `lnum`): el valor dentro de una celda de entrada. Los valores de resultado usan 1.75–2rem con peso 680. Todo valor lleva la utilidad `num`.

### Named Rules
**The Fixed Cell Rule.** Todo valor lleva cifras tabulares y alineadas (`num`) dentro de una celda de tamaño fijo. Cambia el valor, nunca la celda; el dato ausente se escribe con raya (—) en `rule-strong`.

**The Form Label Rule.** Las mayúsculas angostas (`label-form`) rotulan un campo, una columna o un grupo de controles, y van pegadas a lo que rotulan. No se usan como antetítulo sobre un encabezado ni para texto corrido. Las unidades conservan sus propias mayúsculas: mmHg/mL, nunca MMHG/ML.

**The One Family Rule.** No hay segunda familia ni monoespaciada. La voz cambia con el eje de ancho (78 % etiquetas, 80 % anotaciones de gráfico con `narrow`, 88 % etiquetas de estado) y con el peso.

## Layout

El modelo espacial es el de un formulario dentro de una carpeta. Un único corte de disposición en 64rem (`lg`, el mismo que usa `useWide`): por debajo, encabezado verde fijo arriba (56 px más el área segura), barra de tres pestañas fija abajo (60 px más el área segura) y, cuando la pantalla lo pide, un muelle fijo sobre la barra con el teclado numérico o las acciones primarias. Por encima, un riel verde fijo de 232 px a la izquierda y el título de la pantalla impreso sobre el papel.

En escritorio todas las pantallas comparten un solo borde izquierdo: el contenido (`.page`) arranca donde termina el riel, con 2rem de margen interno (3rem desde 80rem), y no se centra. Cada pantalla fija su ancho máximo según su tarea: 82rem para medir (columna de entrada de 21–25rem y resultado fluido, con 2.5–3.5rem de separación), 66rem para la ficha del paciente, 50rem para listas, 44rem para ajustes, y una columna de lectura de 42rem con índice lateral de 13rem. En el teléfono el margen lateral es `max(1rem, área segura)`.

El ritmo es compacto y de base 4 px: 14 px (`3.5`) de relleno horizontal dentro de hojas y filas, 8–12 px entre elementos de un grupo, 16 px entre bloques y 32 px antes de una sección nueva. La cuadrícula fina impresa existe solo dentro de los gráficos. Los puntos de corte declarados son 30rem, 48rem, 64rem, 80rem y 96rem, más dos de altura (`short` ≤720 px, `tiny` ≤610 px) que compactan celdas y teclas para que entrada, resultado y teclado quepan en un teléfono chico. Las variantes `touch` (puntero grueso) y `mouse` (hover con puntero fino) deciden entre el teclado propio y los inputs comunes, y dónde existe el hover.

Las tareas secundarias suben en una hoja emergente: desde abajo en el teléfono (hasta 92dvh, con tirador de 40×4 px), como panel lateral derecho de hasta 30rem en pantallas anchas, o como diálogo centrado de hasta 34rem para la bienvenida. Al imprimir, el fondo pasa a blanco y lo marcado `no-print` (armazón y muelles) desaparece.

## Elevation & Depth

El sistema es plano. La profundidad se expresa con capas tonales de papel y filetes de 1 px; no hay degradados, desenfoques ni sombras ambientales sobre el contenido. Las hojas se distinguen de la mesa por su filete y por un paso de luminosidad, no por flotar.

### Shadow Vocabulary
- **Tecla** (`--shadow-key`: `0 1px 0 rgb(16 36 29 / 0.14)`; noche `0 1px 0 rgb(0 0 0 / 0.5)`): el canto inferior de lo que se hunde al apretar: teclas del teclado numérico, botón de acción y perilla del simulador. Desaparece en `:active`, junto con un desplazamiento de 1 px.
- **Emergente** (`--shadow-pop`: `0 1px 2px rgb(16 36 29 / 0.08), 0 10px 28px -8px rgb(16 36 29 / 0.22)`; noche `0 1px 2px rgb(0 0 0 / 0.4), 0 12px 32px -8px rgb(0 0 0 / 0.6)`): solo para lo que de verdad está encima de la página: panel lateral, diálogo centrado, el aviso flotante en tinta y la etiqueta flotante de los gráficos. La hoja inferior del teléfono no lleva sombra: la separa el velo.
- **Anillos de estado** (sombras internas, no elevación): celda activa `inset 0 0 0 2px var(--ink), inset 0 -5px 0 0 var(--action)`; celda con error `inset 0 0 0 2px var(--bad-mark)`; opción marcada `inset 0 0 0 1px var(--ink)`; foco de campo `0 0 0 3px var(--action)`.

### Named Rules
**The Printed Rule Rule.** Las superficies se separan con un filete y un paso de papel. Una sombra aparece solo en una tecla que se aprieta o en algo que tapa la página.

## Shapes

Esquinas de formulario impreso: apenas redondeadas y en una escala corta. 3 px (`xs`) para casillas de opción, etiquetas de estado y el anillo de foco; 6 px (`sm`) para botones, campos, teclas e ítems de navegación; 10 px (`md`) para hojas y bloques de celdas; 16 px (`lg`) solo para la hoja emergente y el diálogo. El círculo completo queda para lo que es redondo por naturaleza: la perilla del simulador, el interruptor de ajustes, los extremos de la escala de acople, los indicadores de navegación y los números de medición.

Los bordes tienen dos grosores con significado: 1 px es un filete impreso (hojas, filas, celdas, gráficos); 1.5 px es algo que acepta una acción o un dato (botones, campos, opciones, interruptor). Un borde punteado de 1.5 px marca una opción que no es un estado sino una puerta a más ("Más contexto", "Sin cambios"). Los bloques de celdas se arman con una grilla de 1 px de separación sobre fondo `rule-strong`, recortada por el radio del bloque: las celdas no tienen radio propio.

El foco visible es un contorno de 2 px en `ink` con 2 px de separación; sobre el armazón verde el contorno pasa a `action`. Las barras de desplazamiento son finas y en `rule-strong`. Tex es la excepción declarada: su globo no tiene radio, tiene un marco escalonado de 3 px.

## Components

### Buttons
Una sola forma en todos lados; solo el relleno dice cuánto importa.
- **Shape:** esquinas de 6 px, borde de 1.5 px (transparente si la variante no lo usa), alto mínimo 3rem, relleno horizontal 1.125rem, texto 0.9375rem en peso 620, íconos de 1.125rem con 0.5rem de separación.
- **Primary (`.btn-action`):** fondo `action`, texto `on-action`, borde `action-edge`, canto de tecla. Uno por vista: guardar, siguiente, nueva medición.
- **Hover / Focus:** hover solo con puntero fino (`action-hi`); presionado `action-lo`, sin canto, `translateY(1px) scale(0.985)`. Transiciones de 140 ms (90 ms el desplazamiento) con `cubic-bezier(0.16, 1, 0.3, 1)`. Deshabilitado al 45 % de opacidad.
- **Secondary / Ghost / Tertiary:** `.btn-line` (papel con borde `field`: la acción secundaria por defecto), `.btn-ink` (tinta llena, poco frecuente), `.btn-quiet` (sin fondo, texto `ink-2`: cerrar, acciones de fila), `.btn-danger` (papel, texto `bad`, borde `bad-mark`) y `.btn-shell` (transparente con borde `shell-rule`, solo sobre el armazón). Modificadores: `.btn-sm` (2.25rem, 0.8125rem), `.btn-icon` (cuadrado), `.btn-block` (ancho completo).

### Chips
Son las casillas de opción del formulario, no pastillas.
- **Style:** celda cuadrada de 3 px de radio, alto 2.5rem, borde `field` de 1.5 px, papel, texto `ink-2` de 0.8125rem en peso 560, con una casilla de 1rem a la izquierda.
- **State:** marcada, el borde y un anillo interno pasan a `ink`, el texto a `ink` y la casilla se llena de tinta con un tilde impreso en color papel. El estado no usa el verde de acción. La variante punteada abre más opciones en vez de marcar un estado.
- **Segmentado:** para una elección entre pocas, un contenedor con borde `field` de 1.5 px y 6 px de radio; la opción elegida va en tinta llena con texto papel.
- **Etiquetas de estado (`.tag`):** alto 1.5rem, radio 3 px, 0.75rem en peso 640 y ancho 88 %, siempre con ícono de 0.875rem delante de la palabra. Variantes `ok`, `warn`, `bad` y `plain`.

### Cards / Containers
- **Corner Style:** 10 px (`.sheet`).
- **Background:** `surface` sobre la mesa `ground`. Los avisos discretos y la celda de resumen usan `surface-2`/`surface-3` sin borde.
- **Shadow Strategy:** ninguna; ver Elevation & Depth.
- **Border:** filete de 1 px en `rule`. Las listas dentro de una hoja (`.rows`) separan sus filas con el mismo filete, sin tarjetas por fila.
- **Internal Padding:** 14 px horizontales y 12–14 px verticales por fila. No se anidan hojas dentro de hojas: adentro se usan filetes.

### Inputs / Fields
- **Style:** caja de formulario (`.field`): papel, borde `field` de 1.5 px, radio 6 px, alto mínimo 3rem, texto de 1rem (16 px, para que el teléfono no haga zoom al enfocar). El cursor de texto va en `action-edge`; el placeholder en `ink-3`.
- **Focus:** borde `ink` más un anillo exterior de 3 px en `action`. Hover: borde `ink-2`.
- **Error / Disabled:** `aria-invalid` pinta el borde en `bad-mark` y el mensaje va debajo con ícono de alerta; deshabilitado en `surface-2` con texto `ink-3`.
- **Interruptor y deslizador:** el interruptor de ajustes (48×28 px) se enciende en `action` con borde `action-edge`; el deslizador del simulador es un filete de 4 px en `rule-strong` con perilla redonda de 1.75rem en `action`.

### Navigation
- **Riel (≥64rem):** 232 px, fondo `shell`. Marca arriba: el logo de medicOS (`Logo`, 26 px de alto) en `on-shell`. Ítems de 44 px de alto con ícono de trazo de 1.125rem, texto en peso 560 y `on-shell-dim`; hover `shell-hi`; activo fondo `shell-lo`, texto `on-shell`, trazo del ícono más grueso y una barra vertical de 3 px en `action`. Abajo, tras un filete `shell-rule`, el estado de sincronización que lleva a la cuenta y el botón de tema.
- **Teléfono:** encabezado `shell` de 56 px con el logo (20 px de alto) o el botón de volver; en Medir el logo se acorta al monograma "mOS" (16 px) para dejarle lugar al selector de paciente, y botones `.btn-shell` de ícono; barra inferior `shell` de 60 px con tres pestañas de ícono de 1.375rem y texto de 0.75rem en peso 620, la activa con una barra superior de 40×3 px en `action`.
- Los íconos son de trazo (lucide), 2 de grosor y 2.4 en el ítem activo.

### Bloque de celdas
El componente insignia de la entrada: los seis datos como un bloque impreso de dos columnas, celdas fijas unidas por filetes `rule-strong`, radio de 10 px en el bloque. Cada celda lleva su etiqueta de formulario a la izquierda y la unidad a la derecha, el valor en numeral de 1.875rem y una línea de nota de 16 px (nombre largo, o aviso con ícono). La celda activa se marca con anillo interno de 2 px en `ink` y base de 5 px en `action`, con un cursor que parpadea en pasos; una tecla rechazada sacude la celda una vez (220 ms). La misma construcción en tres columnas muestra Ea, Ees y Ea/Ees mientras se resuelven. En teléfonos bajos las celdas se compactan y la nota se oculta.

### Teclado numérico
Reemplaza al teclado del sistema en dispositivos táctiles y queda anclado sobre la barra de pestañas. Teclas de 3.375rem de alto, papel con borde `rule-strong` de 1 px, radio 6 px, cifra de 1.5rem en peso 560 y canto de tecla; al apretar bajan 1 px, pierden el canto y pasan a `surface-3` en 75 ms. A la derecha, dos teclas altas: "Anterior" (borde `field`) y "Siguiente" o "Ver resultado" (la tecla de acción).

### Gráficos
Hoja de evolución, plano presión-volumen, mapa de fenotipos y escala de acople comparten notación. Cuadrícula de filetes de 1 px en `rule` con la línea de cero en `field`; líneas de referencia de 1 px en `ink-3` cuyo nombre va en la columna de escala, nunca sobre el dato. Series de 2 px con extremos redondos; puntos de radio 4 con halo de 2 px en color papel. Textos de 10–12 px: `narrow` para rótulos, `num` para marcas de eje. Cada gráfico lleva su leyenda con marcas de 14×3 px y un pie en texto.

La hoja de evolución es la firma: una columna por medición rayada a todo el ancho (las vacías llevan su número y esperan), sistólica y diastólica como carets unidos por el tallo de presión de pulso en rojo arterial, Ea y Ees debajo, Ea/Ees en tinta sobre la banda de acople, y las intervenciones como banderas con letra (cuadro de tinta de 16 px, radio 3, línea punteada). Las mediciones se numeran; las banderas llevan letras para no competir con esa serie. Una medición anulada no desaparece: queda en gris, tachada. La columna seleccionada se marca con un fondo `surface-3`. Al guardar, el tallo nuevo se dibuja una vez (520 ms).

### Logo
El logo es la palabra "medicOS" con la construcción del resto de la suite OS: minúsculas de un solo círculo y un solo trazo, y un "OS" en mayúsculas donde la O es un anillo y la S una banda angular que la abraza a distancia constante. Es geometría (`scripts/logo.mjs`), no una fuente: de ahí salen el componente `Logo`, el monograma "mOS" (`Monogram`), el favicon, los íconos de la app y los archivos de `brand/logo/`. Va siempre en una sola tinta, la del fondo donde está (`on-shell` sobre el armazón, `ink` sobre papel); no lleva el verde de acción ni las tintas de dato. Tex es la mascota, no el logo: no aparece en íconos ni en la marca del armazón.

### Tex
La mascota es un ráster pixel-art propio del estudio (`public/tex/`, con su procedencia registrada por archivo). Aparece como cara (36–52 px, parpadea cada tanto) o en pose de cuerpo entero (84–148 px) en estados vacíos, bienvenida y errores. Habla en `.tex-bubble`: sin radio, marco escalonado de 3 px en `tex-edge` con base de 6 px en `tex-shadow`, cola en rombo, texto de 0.875rem en peso 500; fondo blanco de día, azul profundo de noche, con tonos `celebrate`, `warn` e `info`. Se mueve en cuadros escalonados (`steps()`), nunca con curvas suaves; el texto que tipea está completo desde el inicio para lectores de pantalla y un toque lo termina.

**Preguntale a Tex.** La puerta es una opción punteada ("Preguntarle a Tex") debajo de su globo, en la lectura de una medición y junto al título de la evolución. Abre una hoja (desde abajo en el teléfono, panel lateral en escritorio) donde la pregunta del médico va rotulada con `label-form` y la respuesta se escribe en el globo de Tex mientras llega. Las fuentes que cita se leen como "(Chen 2001)" dentro del texto y, debajo del globo, un desplegable muestra la cita completa de cada una con su enlace. Mientras espera, tres píxeles se encienden en cuadros (`.tex-wait`); los avisos (sin conexión, tope de preguntas, respuesta cortada) usan el tono `warn` del globo. El campo para escribir y su botón quedan fijos al pie de la hoja; el botón de enviar pasa a ser el de detener mientras Tex contesta.

## Do's and Don'ts

### Do:
- **Do** usar las variables CSS del tema (`var(--ink)`, `bg-surface`, `text-ink-2`) para todo color, así el día y la noche salen de la misma regla.
- **Do** reservar `action` para lo que se aprieta o lo que recibe la entrada, con texto `on-action` y borde `action-edge`.
- **Do** escribir todo valor con `num` dentro de una celda de ancho fijo, y el dato ausente con una raya en `rule-strong`.
- **Do** acompañar cada estado con ícono y palabra (`.tag`, nota de celda con alerta, palabra bajo la escala).
- **Do** separar con filetes: 1 px en `rule` para lo impreso, 1.5 px en `field` para lo que acepta entrada.
- **Do** mantener 3rem de alto mínimo en botones y campos, y 2.5rem en opciones; el teclado propio en táctil.
- **Do** rotular campos, columnas y grupos de controles con `label-form`, pegado a lo que rotula.
- **Do** dar a cada gráfico su leyenda con marcas `.key`, líneas de referencia nombradas en la columna de escala y un pie en texto.
- **Do** dejar hover solo detrás de `@media (hover: hover)` y respetar `prefers-reduced-motion`, que reduce toda animación a 1 ms.
- **Do** dejar que Tex anote al margen, en su globo, sin tapar ni demorar la tarea.

### Don't:
- **Don't** usar `art` o `ven` para estado, acento o texto: son tintas de dato, y `bad` no es el rojo arterial.
- **Don't** sumar una tercera tinta de dato; el cociente y la evolución van en `ink`.
- **Don't** poner sombras bajo hojas o filas, ni degradados, desenfoques o vidrio: la profundidad es papel y filete.
- **Don't** convertir las opciones en pastillas ni marcar una opción con el verde de acción; la casilla marcada es tinta con tilde.
- **Don't** redondear más allá de la escala: 3, 6, 10 y 16 px; el círculo solo para lo redondo por naturaleza.
- **Don't** escribir prosa o títulos en mayúsculas, ni pasar unidades a mayúsculas.
- **Don't** agregar una segunda familia ni una monoespaciada; los números son Archivo con cifras tabulares.
- **Don't** animar la disposición ni hacer entrar el contenido con coreografías; cambia el valor, no la celda.
- **Don't** aplicar el marco escalonado ni el movimiento por cuadros de Tex a elementos del formulario; son suyos.
- **Don't** volver al cromo gris, a la calculadora blanca y turquesa ni al monitor negro con neón.
- **Don't** borrar del gráfico una medición anulada: se tacha y queda.
