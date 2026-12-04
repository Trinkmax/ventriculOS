// Builds every shipped raster from the original Tex artwork in brand/tex/.
// Needs ImageMagick (`magick`) and `cwebp` on PATH. Run with: npm run assets
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32 } from 'node:zlib'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = (name) => join(root, 'brand/tex', `${name}.png`)
const out = (...p) => join(root, 'public', ...p)
const tmp = join(root, 'node_modules/.tmp/assets')
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'inherit'] })

mkdirSync(tmp, { recursive: true })
mkdirSync(out('tex'), { recursive: true })
mkdirSync(out('icons'), { recursive: true })

const FORM_GREEN = '#0f4a3c'
const ON_SHELL = '#f2f8f4'

// ── Provenance: every shipped raster records where it comes from, in the place
// `impeccable embed-prompt --read` looks for it: a text chunk in PNG, a comment
// in JPEG, a sidecar next to WebP. None of these images is generated artwork.
const TEX = "Not generated: the project's existing Tex mascot artwork"
const BY = 'by scripts/make-assets.mjs.'
function provenance(file, text) {
  const path = out(...file.split('/'))
  const entry = Buffer.concat([Buffer.from('impeccable:prompt\0', 'latin1'), Buffer.from(text, 'latin1')])
  if (file.endsWith('.webp')) {
    writeFileSync(`${path}.json`, `${JSON.stringify({ prompt: text }, null, 2)}\n`)
  } else if (file.endsWith('.png')) {
    const png = readFileSync(path)
    const end = png.length - 12 // the closing IEND chunk
    const type = Buffer.from('tEXt')
    const size = Buffer.alloc(4)
    size.writeUInt32BE(entry.length)
    const sum = Buffer.alloc(4)
    sum.writeUInt32BE(crc32(Buffer.concat([type, entry])))
    writeFileSync(path, Buffer.concat([png.subarray(0, end), size, type, entry, sum, png.subarray(end)]))
  } else {
    const jpg = readFileSync(path)
    const head = Buffer.from([0xff, 0xfe, 0, 0]) // a comment segment, right after the start marker
    head.writeUInt16BE(entry.length + 2, 2)
    writeFileSync(path, Buffer.concat([jpg.subarray(0, 2), head, entry, jpg.subarray(2)]))
  }
}

// ── Mascot poses: trim the transparent margin, cap the long side, encode WebP.
const poses = { tex: 'hola', 'tex-analytics': 'analiza', 'tex-support': 'ayuda', 'tex-goals': 'logro' }
for (const [file, name] of Object.entries(poses)) {
  const png = join(tmp, `${name}.png`)
  run('magick', [src(file), '-trim', '+repage', '-resize', '520x520>', png])
  run('cwebp', ['-quiet', '-q', '90', '-alpha_q', '100', '-m', '6', png, '-o', out('tex', `${name}.webp`)])
  provenance(`tex/${name}.webp`, `${TEX} (brand/tex/${file}.png), trimmed, resized and encoded ${BY}`)
}

// ── Talking frames share one canvas so swapping them never shifts the face.
for (const n of [1, 2, 3]) {
  const png = join(tmp, `habla-${n}.png`)
  run('magick', [
    src(`tex-talk-${n}`), '-trim', '+repage',
    '-background', 'none', '-gravity', 'NorthWest', '-extent', '848x602',
    '-resize', '424x301', png,
  ])
  run('cwebp', ['-quiet', '-q', '90', '-alpha_q', '100', '-m', '6', png, '-o', out('tex', `habla-${n}.webp`)])
  provenance(`tex/habla-${n}.webp`, `${TEX} (brand/tex/tex-talk-${n}.png), trimmed onto a shared canvas, resized and encoded ${BY}`)
}

// ── App icons: Tex's face on the form-green ground.
const face = join(tmp, 'face.png')
run('magick', [src('tex-talk-1'), '-trim', '+repage', face])

function icon(file, size, faceRatio, { rounded = false } = {}) {
  const faceW = Math.round(size * faceRatio)
  const args = [
    '-size', `${size}x${size}`, `xc:${FORM_GREEN}`,
    '(', face, '-resize', `${faceW}x${faceW}`, ')',
    '-gravity', 'center', '-geometry', `+0+${Math.round(size * 0.035)}`, '-composite',
  ]
  if (rounded) {
    const r = Math.round(size * 0.22)
    args.push(
      '(', '-size', `${size}x${size}`, 'xc:none', '-fill', 'white',
      '-draw', `roundrectangle 0,0 ${size - 1},${size - 1} ${r},${r}`, ')',
      '-alpha', 'set', '-compose', 'DstIn', '-composite',
    )
  }
  // Flat pixel art: a 256-colour palette keeps the icons a fraction of the size.
  args.push('-strip', '-colors', '256', '-define', 'png:compression-level=9', out('icons', file))
  run('magick', args)
  provenance(`icons/${file}`, `${TEX} (the face of brand/tex/tex-talk-1.png), composited on the form-green ground ${BY}`)
}

icon('icon-192.png', 192, 0.74, { rounded: true })
icon('icon-512.png', 512, 0.74, { rounded: true })
icon('maskable-192.png', 192, 0.56)
icon('maskable-512.png', 512, 0.56)
icon('apple-touch-icon.png', 180, 0.72)
icon('favicon-48.png', 48, 0.8, { rounded: true })

// ── Shortcut icons (long-press on the installed app): the same glyph each
// destination has in the navigation, so the two are told apart at a glance.
// Paths are the Lucide icons the app already uses (ISC licence).
function glyph(file, name, paths) {
  const size = 96
  // Drawn at four times the size and reduced, for clean edges.
  const big = size * 4
  const k = (big * 0.54) / 24
  const pad = (big - 24 * k) / 2
  const r = Math.round(big * 0.22)
  run('magick', [
    '-size', `${big}x${big}`, 'xc:none',
    '-fill', FORM_GREEN, '-draw', `roundrectangle 0,0 ${big - 1},${big - 1} ${r},${r}`,
    '-fill', 'none', '-stroke', ON_SHELL, '-strokewidth', '2',
    '-draw', `stroke-linecap round stroke-linejoin round translate ${pad},${pad} scale ${k},${k} ${paths.map((d) => `path '${d}'`).join(' ')}`,
    '-resize', `${size}x${size}`, '-strip', '-depth', '8', '-define', 'png:compression-level=9', out('icons', file),
  ])
  provenance(`icons/${file}`, `Not generated: the Lucide "${name}" icon (ISC licence), drawn on the form-green ground ${BY}`)
}

glyph('shortcut-medir.png', 'activity', [
  'M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2',
])
glyph('shortcut-pacientes.png', 'bed-double', [
  'M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8',
  'M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4',
  'M12 4v6',
  'M2 18h20',
])

// Social / install preview card.
run('magick', [
  '-size', '1200x630', `xc:${FORM_GREEN}`,
  '(', src('tex'), '-trim', '+repage', '-resize', '420x420', ')',
  '-gravity', 'East', '-geometry', '+110+0', '-composite',
  '-strip', '-quality', '88', out('og.jpg'),
])
provenance('og.jpg', `${TEX} (brand/tex/tex.png), composited on the form-green ground ${BY}`)

rmSync(tmp, { recursive: true, force: true })
console.log('assets ok')
