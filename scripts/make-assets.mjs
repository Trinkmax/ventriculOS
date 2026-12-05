// Builds every shipped image: the mascot from the original Tex artwork in
// brand/tex/, and the logo, icons and favicon from the geometry in logo.mjs.
// Needs ImageMagick (`magick`) and `cwebp` on PATH. Run with: npm run assets
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32 } from 'node:zlib'
import { monogram, wordmark } from './logo.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = (name) => join(root, 'brand/tex', `${name}.png`)
const out = (...p) => join(root, 'public', ...p)
const brand = (...p) => join(root, 'brand/logo', ...p)
const tmp = join(root, 'node_modules/.tmp/assets')
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'inherit'] })

mkdirSync(tmp, { recursive: true })
mkdirSync(out('tex'), { recursive: true })
mkdirSync(out('icons'), { recursive: true })
mkdirSync(brand(), { recursive: true })

const FORM_GREEN = '#0f4a3c'
const ON_SHELL = '#f2f8f4'

// ── Provenance: every shipped raster records where it comes from, in the place
// `impeccable embed-prompt --read` looks for it: a text chunk in PNG, a comment
// in JPEG, a sidecar next to WebP. None of these images is generated artwork.
const TEX = "Not generated: the project's existing Tex mascot artwork"
const LOGO = 'Not generated: the medicOS logo, drawn from the geometry in scripts/logo.mjs'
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

// ── The logo. One set of outlines draws everything: the component the app
// renders, the files the owner can hand to anyone, the favicon and the icons.
const path = (mark) => mark.parts.join('')
/** ImageMagick draw commands that paint a mark `w` wide, its left edge at `x`, centred on `cy`. */
const paint = (mark, x, cy, w) => {
  const k = w / mark.width
  return `fill-rule nonzero translate ${x},${cy} scale ${k},${k} ${mark.parts.map((d) => `path '${d}'`).join(' ')}`
}

writeFileSync(
  join(root, 'src/brand/marks.ts'),
  `// Written by scripts/make-assets.mjs from scripts/logo.mjs. Change the geometry there, then run: npm run assets
${[
  ['WORDMARK', wordmark],
  ['MONOGRAM', monogram],
]
  .map(
    ([name, mark]) =>
      `export const ${name} = {\n  viewBox: '${mark.viewBox}',\n  width: ${mark.width},\n  height: ${mark.height},\n  d: '${path(mark)}',\n} as const\n`,
  )
  .join('')}`,
)

const svg = (mark, body = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${mark.viewBox}" width="${mark.width}" height="${mark.height}">${body}<path d="${path(mark)}"/></svg>\n`
writeFileSync(brand('medicos-wordmark.svg'), svg(wordmark, '<title>medicOS</title>'))
writeFileSync(brand('medicos-monogram.svg'), svg(monogram, '<title>medicOS</title>'))
// The same file the other suite logos ship as: black on a clear ground, 1080 wide.
{
  const w = 1080 * 4
  const h = Math.round((w * wordmark.height) / wordmark.width)
  run('magick', [
    '-size', `${w}x${h}`, 'xc:none', '-fill', 'black', '-stroke', 'none',
    '-draw', paint(wordmark, 0, h / 2, w),
    '-resize', '1080x', '-strip', '-define', 'png:compression-level=9', brand('medicos-wordmark.png'),
  ])
}

// The favicon is the icon itself, as vectors.
{
  const size = 64
  const w = size * 0.8
  const k = w / monogram.width
  writeFileSync(
    out('favicon.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="14" fill="${FORM_GREEN}"/>` +
      `<path fill="${ON_SHELL}" transform="translate(${Math.round(((size - w) / 2) * 100) / 100} ${size / 2}) scale(${Math.round(k * 1e5) / 1e5})" d="${path(monogram)}"/></svg>\n`,
  )
}

// ── App icons: the monogram on the form-green ground.
function icon(file, size, ratio, { rounded = false } = {}) {
  // Drawn at four times the size and reduced, for clean edges.
  const big = size * 4
  const w = big * ratio
  const ground = rounded
    ? ['xc:none', '-fill', FORM_GREEN, '-draw', `roundrectangle 0,0 ${big - 1},${big - 1} ${Math.round(big * 0.22)},${Math.round(big * 0.22)}`]
    : [`xc:${FORM_GREEN}`]
  run('magick', [
    '-size', `${big}x${big}`, ...ground,
    '-fill', ON_SHELL, '-stroke', 'none', '-draw', paint(monogram, (big - w) / 2, big / 2, w),
    '-resize', `${size}x${size}`, '-strip', '-depth', '8', '-define', 'png:compression-level=9', out('icons', file),
  ])
  provenance(`icons/${file}`, `${LOGO}, on the form-green ground ${BY}`)
}

icon('icon-192.png', 192, 0.76, { rounded: true })
icon('icon-512.png', 512, 0.76, { rounded: true })
// A launcher may crop these to a circle: the mark stays inside the safe zone.
icon('maskable-192.png', 192, 0.6)
icon('maskable-512.png', 512, 0.6)
icon('apple-touch-icon.png', 180, 0.74)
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

// Link preview card: the logo, with Tex beside it.
run('magick', [
  '-size', '2400x1260', `xc:${FORM_GREEN}`,
  '-fill', ON_SHELL, '-stroke', 'none', '-draw', paint(wordmark, 200, 630, 1160),
  '-resize', '1200x630',
  '(', src('tex'), '-trim', '+repage', '-resize', '380x380', ')',
  '-gravity', 'East', '-geometry', '+100+0', '-composite',
  '-strip', '-quality', '88', out('og.jpg'),
])
provenance('og.jpg', `${LOGO}, with ${TEX.replace('Not generated: ', '')} (brand/tex/tex.png), on the form-green ground ${BY}`)

rmSync(tmp, { recursive: true, force: true })
console.log('assets ok')
