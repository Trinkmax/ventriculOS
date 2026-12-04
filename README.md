# ventriculOS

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
| `npm run assets` | Regenera íconos e imágenes de Tex desde `brand/tex/` (necesita ImageMagick y `cwebp`) |

## Cómo está armado

- `src/engine/`: el cálculo (método de latido único de Chen, con las ecuaciones de Balan et al., Hearts 2026;7:10), los fenotipos, el simulador y `evidence.ts`, donde vive cada fuente citada en la app. Los tres casos numéricos del artículo son pruebas de regresión.
- `src/features/`: las pantallas. `measure` (carga y resultado), `patients` (pacientes, evolución y cada medición), `learn` (la explicación con sus referencias) y `account` (cuenta y ajustes).
- `src/charts/`: la hoja de evolución, el plano presión-volumen y el mapa de fenotipos.
- `src/data/`: base local (IndexedDB con Dexie) y sincronización. Todo se guarda primero en el dispositivo; con cuenta, se sincroniza cuando hay red y gana la última edición.
- `src/pwa/`: instalación, uso sin conexión y aviso de versión nueva. Una versión nueva nunca se aplica sola: el médico decide cuándo actualizar.
- `PRODUCT.md` y `DESIGN.md`: para quién es, qué promete y el sistema de diseño.

## Nube (Supabase)

El proyecto de Supabase se comparte con otras apps. Todo lo de ventriculOS vive en dos schemas propios y no toca nada más:

- `ventriculos`: `patients` y `assessments`, con seguridad por fila (cada cuenta ve solo lo suyo). No hay bajas físicas: lo eliminado queda marcado.
- `ventriculos_private`: funciones internas y el registro del limitador de altas.

Las migraciones están en `supabase/migrations/` y la función de alta en `supabase/functions/ventriculos-signup/`. `supabase/tests/ventriculos_rls.sql` comprueba las reglas de la base con los roles reales, dentro de una transacción que se revierte.

Las cuentas son un usuario y una contraseña, sin email. Por eso no hay recuperación de contraseña por correo: el formulario lo avisa antes de crear la cuenta.
