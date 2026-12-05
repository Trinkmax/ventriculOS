# Product

<!-- impeccable:product-schema 1 -->

> Origen de este documento: reunión del 2 dic 2026 (Ignacio Baldovino, Dr. Juan Cruz Pomiro, Dr. Frank Ontivero), el material que enviaron los médicos y el brief de Ignacio. No hubo entrevista de diseño: Ignacio delegó explícitamente ("total libertad en el diseño"). Lo marcado **(inferido)** no fue dicho textualmente por nadie y conviene confirmarlo con los médicos.

## Platform

web

## Stack

delegated: Vite + React 19 + TypeScript + Tailwind CSS v4, instalable como PWA (service worker con precache completo), datos local-first en IndexedDB (Dexie) y sincronización con Supabase (Postgres + Auth, schema dedicado `ventriculos`). Se eligió SPA porque todo el cálculo corre en el cliente, tiene que abrir y funcionar sin red al pie de la cama y no necesita SSR. Deploy pensado para Vercel (estático).

## Users

Médicos que hacen ecografía al pie de la cama en terapia intensiva (intensivistas; también emergentólogos, cardiólogos y anestesiólogos **(inferido)**). Están parados junto a la camilla, recién midieron con el ecógrafo y leen la presión del monitor; tienen una mano ocupada y poco tiempo. Su trabajo en ese momento: decidir qué mover en un paciente con insuficiencia cardiovascular — más o menos vasopresor, más o menos inotrópico, líquidos sí o no.

Impulsores y primeros usuarios: Dr. Juan Cruz Pomiro y Dr. Frank Ontivero.

## Product Purpose

Convierte seis mediciones que el médico ya obtiene (presión sistólica y diastólica, volumen sistólico, fracción de eyección, tiempo de pre-eyección y tiempo de eyección total) en elastancia arterial (Ea), elastancia telesistólica (Ees) y su cociente (acoplamiento ventrículo-arterial), clasifica el fenotipo hemodinámico y dice qué palancas terapéuticas mover.

Existe porque hoy ese cálculo se hace en planillas de Excel frágiles ("borrás un pequeño dato y se te fue todo") o directamente no se hace porque lleva demasiado tiempo. Éxito: ver al paciente a la mañana y, ahí nomás, saber "me pasé con la noradrenalina, tengo que bajarle"; y poder repetirlo para ver si la intervención reacopla.

## Positioning

No devuelve solo un número: devuelve el fenotipo y las pocas piezas a mover ("tenés un tablero con 20.000 botones y la conclusión es: mové estas cuatro"), con el cálculo auditable paso a paso y la fuente de cada regla a la vista.

## Operating Context

- Terapia intensiva: ecógrafo con trazado de ECG, línea arterial o manguito, monitor multiparamétrico. Los valores se leen de esas pantallas y se tipean.
- Dispositivo principal: el teléfono del médico; también tablet o la computadora de la unidad.
- Red hospitalaria poco confiable **(inferido)**: tiene que funcionar sin conexión.
- Flujo real: medir con el ecógrafo → cargar → leer conclusión → actuar → volver a medir más tarde y comparar.
- Herramienta que reemplaza: calculadoras en Excel.

## Capabilities and Constraints

- Método no invasivo de latido único (Chen et al., JACC 2001), con las ecuaciones tal como las publica Balan et al., Hearts 2026;7:10. Los tres casos resueltos de ese paper son los tests de regresión del motor de cálculo.
- Fenotipos y orientación terapéutica según el enfoque de Guarracino y Pinsky (BEAT) y Balan 2026. Es un marco fisiológico: no hay ensayos aleatorizados de terapia guiada por acoplamiento, y la app lo dice.
- Sugiere direcciones ("considerar…"), nunca dosis ni órdenes.
- No guarda datos que identifiquen al paciente: alias o número de cama.
- Preguntale a Tex (IA): con cuenta y conexión, el médico pregunta sobre la medición o la evolución que tiene en pantalla. Responde Claude (API de Anthropic) desde una función del servidor, solo con lo que la app calculó y con las fuentes de `src/engine/evidence.ts`, citándolas; no da dosis. Viajan los valores y la lectura; nunca el alias, la cama ni las notas. El cálculo, la lectura y las piezas a mover siguen saliendo del motor determinista: no dependen de la IA y funcionan sin conexión.
- Idioma: español rioplatense (voseo). Abreviaturas que usan los médicos: PAS, PAD, PAM, VS, FEVI, TSVI, VTI, FC, Ea, Ees.
- Fuera de alcance por ahora, mencionado como futuro en la reunión: otros protocolos ecográficos (congestión venosa), carga automática de datos.
- Sin decidir: compartir pacientes entre colegas de una misma unidad.

## Brand Commitments

- Nombre: medicOS (familia "OS" del estudio: textOS, clinicOS, workOS).
- Logo: la palabra "medicOS" con la construcción del resto de la suite (minúsculas geométricas y "OS" en mayúscula, con la S angular abrazando a la O). Es geometría propia (`scripts/logo.mjs`); el ícono de la app es el monograma "mOS". Tex es la mascota, no el logo.
- Mascota: Tex — personaje pixel-art, burbuja de diálogo azul con cara crema, gorra verde y zapatillas verdes. Assets originales en `public/tex/`. Tex acompaña y explica; no decora ni interrumpe la tarea.
- Voz: un colega claro que va al grano. Sin jerga de marketing.

## Evidence on Hand

- Paper base (acceso abierto, CC BY): Balan C, et al. Hearts 2026;7:10, doi 10.3390/hearts7010010 — ecuaciones, rangos, matriz terapéutica y tres casos numéricos.
- Transcripción de la reunión del 2 dic 2026.
- Resumen en español que compartieron los médicos y tres figuras (diagrama presión–volumen, matriz BEAT).
- Siete ilustraciones de Tex.
- No hay: validación clínica propia, testimonios, métricas de uso, logos de instituciones. No se inventan.

## Product Principles

1. La conclusión primero: fenotipo y palancas antes que los números.
2. Nada se rompe: entradas validadas, guardado automático, cálculo determinístico y reproducible.
3. Todo con respaldo: cada regla muestra su fuente y el cálculo se puede auditar.
4. Una mano, un minuto.
5. Apoya la decisión, no la toma: el criterio es del médico.

## Accessibility & Inclusion

Contraste AA como mínimo; objetivos táctiles de 48 px o más (uso con una mano, a veces con guantes); el estado nunca depende solo del color; respeta "reducir movimiento"; legible con luz fuerte de sala y de noche con la luz baja.
