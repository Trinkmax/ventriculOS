# medicOS

Acoplamiento ventrículo-arterial al pie de la cama. El médico carga seis datos que ya tiene (presión sistólica y diastólica, volumen sistólico, fracción de eyección, tiempo de pre-eyección y tiempo de eyección total) y la app devuelve Ea, Ees, su cociente, el fenotipo hemodinámico y qué piezas conviene mover, con el cálculo auditable y la fuente de cada regla.

Es una herramienta de apoyo: sugiere direcciones, nunca dosis, y no reemplaza el criterio del médico. No guarda datos que identifiquen al paciente (alias o número de cama).

## Empezar

Hace falta Node 22 o 24 (LTS).

```bash
npm install
npm run dev
```

Sin más configuración la app funciona completa y guarda todo en el dispositivo. Para sincronizar entre dispositivos copiá `.env.example` a `.env.local` y completá la URL del proyecto de Supabase y su clave *publishable* (nunca la clave de servicio).

`/?ejemplo=caso3` carga uno de los casos publicados en el artículo de referencia.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Chequeo de tipos y compilación a `dist/` (incluye el service worker) |
| `npm run preview` | Sirve `dist/` para probar la versión instalable |
| `npm test` | Pruebas del motor de cálculo, de la sincronización y de las reglas de cuenta |
| `npm run lint` | Lint |
| `npm run assets` | Regenera el logo, los íconos y las imágenes de Tex (necesita ImageMagick y `cwebp`) |
| `npm run tex` | Regenera lo que Tex sabe (`supabase/functions/ventriculos-tex/knowledge.ts`) desde el motor y sus fuentes |

## Cómo está armado

- `src/engine/`: el cálculo (método de latido único de Chen, con las ecuaciones de Balan et al., Hearts 2026;7:10), los fenotipos, el simulador y `evidence.ts`, donde vive cada fuente citada en la app. Los tres casos numéricos del artículo son pruebas de regresión.
- `src/features/`: las pantallas. `measure` (carga y resultado), `patients` (pacientes, evolución y cada medición), `learn` (la explicación con sus referencias) y `account` (cuenta y ajustes).
- `src/charts/`: la hoja de evolución, el plano presión-volumen y el mapa de fenotipos.
- `src/data/`: base local (IndexedDB con Dexie) y sincronización. Todo se guarda primero en el dispositivo; con cuenta, se sincroniza cuando hay red y gana la última edición.
- `src/tex/`: la mascota y "Preguntale a Tex" (qué viaja con cada pregunta, la conversación y la lectura de las citas).
- `src/brand/` y `scripts/logo.mjs`: el logo, dibujado como geometría. Los archivos para usar fuera de la app están en `brand/logo/`.
- `src/pwa/`: instalación, uso sin conexión y aviso de versión nueva. Una versión nueva nunca se aplica sola: el médico decide cuándo actualizar.
- `PRODUCT.md` y `DESIGN.md`: para quién es, qué promete y el sistema de diseño.

## Nube (Supabase)

El proyecto de Supabase se comparte con otras apps. Todo lo de medicOS vive en dos schemas propios y no toca nada más:

- `ventriculos`: `patients` y `assessments`, con seguridad por fila (cada cuenta ve solo lo suyo). No hay bajas físicas: lo eliminado queda marcado.
- `ventriculos_private`: funciones internas, el registro del limitador de altas y el del tope de preguntas a Tex (cuenta y momento, nunca el contenido).

Las migraciones están en `supabase/migrations/` y las funciones en `supabase/functions/` (`ventriculos-signup` para el alta y `ventriculos-tex` para las respuestas de Tex). Los nombres internos conservan `ventriculos`: es el módulo de acoplamiento dentro de medicOS. `supabase/tests/ventriculos_rls.sql` comprueba las reglas de la base con los roles reales, dentro de una transacción que se revierte.

Las cuentas son un usuario y una contraseña, sin email. Por eso no hay recuperación de contraseña por correo: el formulario lo avisa antes de crear la cuenta.

## Tex con IA

"Preguntale a Tex" responde preguntas sobre la medición o la evolución que el médico tiene en pantalla. Lo contesta Claude (API de Anthropic) desde la función `ventriculos-tex`; el cálculo, la lectura y las piezas a mover siguen saliendo del motor de la app y no dependen de la IA.

**Dónde va la clave.** En un solo lugar: como secreto de las funciones del proyecto de Supabase, con el nombre `ANTHROPIC_API_KEY`.

- Panel de Supabase → Edge Functions → Secrets → agregar `ANTHROPIC_API_KEY` con la clave de [console.anthropic.com](https://console.anthropic.com/settings/keys), o
- por terminal: `supabase secrets set ANTHROPIC_API_KEY=... --project-ref <ref>`.

No va en `.env.local`, ni en Vercel, ni en ningún archivo del repositorio: todo lo que empieza con `VITE_` termina dentro del navegador. Al guardar el secreto Tex queda activado; no hace falta volver a publicar nada.

Secretos opcionales de la misma función: `TEX_MODEL` (por defecto `claude-opus-5-5`) y `TEX_EFFORT` (`low`, `medium` o `high`; por defecto `medium`).

**Cómo se cuida.**

- Solo responde a una cuenta de medicOS con sesión iniciada. Tope: 20 preguntas por cuenta y por hora, 80 por cuenta y por día, y 600 por día entre todas (`ventriculos.tex_allowed`, migración 04).
- Con cada pregunta viajan los valores, los resultados y la lectura de la app. Nunca el alias, la cama ni las notas. No se guarda ni se registra el contenido de preguntas ni respuestas.
- Tex contesta solo con lo que la app calculó y con las fuentes de `src/engine/evidence.ts`, citando la clave de cada una; una clave que la app no tiene no se muestra. No da dosis.
- Si el filtro de seguridad del modelo frena una pregunta, la API la reintenta en el modelo de respaldo que define Anthropic (`fallbacks: 'default'`).

**Cuando cambian el motor o las fuentes.** `npm run tex` reescribe `knowledge.ts` e imprime su huella; después hay que publicar la función de nuevo (`supabase functions deploy ventriculos-tex`). La función publicada informa la huella que lleva (`GET` a la función devuelve `{ ready, knowledge }`), y una prueba falla si el archivo quedó desactualizado.
