// The medicOS logo, drawn as geometry.
//
// It follows the wordmark the rest of the OS suite uses: lower-case letters
// built from one circle and one stroke, then a capital "OS" where the O is a
// plain ring and the S is an angular band that hugs it. Everything here is a
// closed, filled outline (no strokes), so the same data draws the React
// component, the favicon and the raster icons.
//
// Units: the O is 176 tall and centred on y = 0. The baseline is y = 83.

const n = (v) => String(Math.round(v * 100) / 100)
const pt = (x, y) => `${n(x)} ${n(y)}`

// ── Lower case ──────────────────────────────────────────────────────────────
const STROKE = 24
const BASE = 83 // baseline
const X_TOP = -43 // top of the x-height
const BOWL = 63 // outer radius of a round letter (e, d, c)
const BOWL_Y = X_TOP + BOWL // its centre
const ASCENDER = -85
const ARCH = 59 // outer radius of an arch (m)

const ring = (cx, cy, R, r) =>
  `M${pt(cx - R, cy)}A${R} ${R} 0 1 1 ${pt(cx + R, cy)}A${R} ${R} 0 1 1 ${pt(cx - R, cy)}Z` +
  `M${pt(cx - r, cy)}A${r} ${r} 0 1 0 ${pt(cx + r, cy)}A${r} ${r} 0 1 0 ${pt(cx - r, cy)}Z`

const rect = (x0, y0, x1, y1) => `M${pt(x0, y0)}H${n(x1)}V${n(y1)}H${n(x0)}Z`

const disc = (cx, cy, r) => `M${pt(cx - r, cy)}A${r} ${r} 0 1 1 ${pt(cx + r, cy)}A${r} ${r} 0 1 1 ${pt(cx - r, cy)}Z`

/** A point on a circle; the angle runs clockwise from three o'clock, in degrees. */
const on = (cx, cy, r, deg) => {
  const a = (deg * Math.PI) / 180
  return pt(cx + r * Math.cos(a), cy + r * Math.sin(a))
}

/** An open ring: from `from` degrees clockwise round to `to`, both ends cut along the radius. */
const openRing = (cx, cy, R, r, from, to) =>
  `M${on(cx, cy, R, from)}A${R} ${R} 0 1 1 ${on(cx, cy, R, to)}L${on(cx, cy, r, to)}A${r} ${r} 0 1 0 ${on(cx, cy, r, from)}Z`

const arch = (x0) => {
  const yc = X_TOP + ARCH
  const inner = ARCH - STROKE
  const x1 = x0 + 2 * ARCH
  return (
    `M${pt(x0, BASE)}V${n(yc)}A${ARCH} ${ARCH} 0 0 1 ${pt(x1, yc)}V${n(BASE)}H${n(x1 - STROKE)}` +
    `V${n(yc)}A${inner} ${inner} 0 0 0 ${pt(x0 + STROKE, yc)}V${n(BASE)}Z`
  )
}

const glyphs = {
  m: { width: 4 * ARCH - STROKE, draw: (x) => [arch(x), arch(x + 2 * ARCH - STROKE)] },
  e: {
    width: 2 * BOWL,
    draw: (x) => {
      const cx = x + BOWL
      return [
        openRing(cx, BOWL_Y, BOWL, BOWL - STROKE, 36, 360),
        // The bar ends on the circle above and in a square corner below.
        `M${pt(cx - BOWL + STROKE / 2, BOWL_Y - 11)}H${n(cx + Math.sqrt(BOWL * BOWL - 121))}` +
          `A${BOWL} ${BOWL} 0 0 1 ${pt(cx + BOWL, BOWL_Y)}V${n(BOWL_Y + 11)}H${n(cx - BOWL + STROKE / 2)}Z`,
      ]
    },
  },
  d: {
    width: 2 * BOWL,
    draw: (x) => {
      const cx = x + BOWL
      return [ring(cx, BOWL_Y, BOWL, BOWL - STROKE), rect(cx + BOWL - STROKE, ASCENDER, cx + BOWL, BASE)]
    },
  },
  i: {
    width: STROKE,
    draw: (x) => [rect(x, X_TOP, x + STROKE, BASE), disc(x + STROKE / 2, ASCENDER + 14, 14)],
  },
  c: {
    // Its right side is open, so it takes less room than its circle.
    width: BOWL + BOWL * Math.cos((38 * Math.PI) / 180),
    draw: (x) => [openRing(x + BOWL, BOWL_Y, BOWL, BOWL - STROKE, 38, 322)],
  },
}

// ── The capital OS ──────────────────────────────────────────────────────────
const O_R = 88
const O_STROKE = 27
const GAP = 15 // the S keeps this distance from the O along the O's own curve
const S_BAND = 30

/** The S, placed against an O centred on (ox, 0). */
function sOutline(ox) {
  const hug = O_R + GAP
  const top = -82
  const bottom = 84
  const inner = 15
  const outer = inner + S_BAND
  // The two turns of the S: upper left and lower right.
  const u = { x: 132, y: top + S_BAND + inner }
  const b = { x: 192, y: bottom - S_BAND - inner }
  // The diagonal band is the inner tangent of the two turns.
  const dx = b.x - u.x
  const dy = b.y - u.y
  const half = Math.hypot(dx, dy) / 2
  const theta = Math.atan2(dy, dx) - Math.asin(S_BAND / half)
  const nx = Math.sin(theta) // unit normal, pointing up
  const ny = -Math.cos(theta)
  const t1 = { x: u.x - inner * nx, y: u.y - inner * ny } // upper counter meets the band
  const t2 = { x: b.x + outer * nx, y: b.y + outer * ny } // band meets the lower bowl
  const b1 = { x: u.x - outer * nx, y: u.y - outer * ny }
  const b2 = { x: b.x + inner * nx, y: b.y + inner * ny }
  // Where the upper turn runs into the room kept for the O.
  const dist = Math.hypot(u.x, u.y)
  const along = (hug * hug - outer * outer + dist * dist) / (2 * dist)
  const across = Math.sqrt(hug * hug - along * along)
  const ux = u.x / dist
  const uy = u.y / dist
  const high = { x: along * ux + across * uy, y: along * uy - across * ux }
  // Where the under side of the band runs into that same room.
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const reach = b1.x * cos + b1.y * sin
  const step = -reach + Math.sqrt(reach * reach - (b1.x * b1.x + b1.y * b1.y - hug * hug))
  const low = { x: b1.x + step * cos, y: b1.y + step * sin }
  const at = (y) => Math.sqrt(hug * hug - y * y)
  const p = (q) => pt(ox + q.x, q.y)
  const xy = (x, y) => pt(ox + x, y)
  return (
    `M${xy(u.x, top)}L${xy(236, top)}L${xy(219, top + S_BAND)}L${xy(u.x, top + S_BAND)}` +
    `A${inner} ${inner} 0 0 0 ${p(t1)}L${p(t2)}A${outer} ${outer} 0 0 1 ${xy(b.x, bottom)}` +
    `L${xy(at(bottom), bottom)}A${hug} ${hug} 0 0 0 ${xy(at(bottom - S_BAND), bottom - S_BAND)}` +
    `L${xy(b.x, bottom - S_BAND)}A${inner} ${inner} 0 0 0 ${p(b2)}L${p(low)}` +
    `A${hug} ${hug} 0 0 0 ${p(high)}A${outer} ${outer} 0 0 1 ${xy(u.x, top)}Z`
  )
}

const S_RIGHT = 237 // the S ends this far from the centre of the O

/** Sets `letters`, then the OS, on one line. Each part is its own closed outline. */
function compose(letters, gaps) {
  const parts = []
  let x = 0
  letters.split('').forEach((letter, i) => {
    const glyph = glyphs[letter]
    parts.push(...glyph.draw(x))
    x += glyph.width + gaps[i]
  })
  const ox = x + O_R
  parts.push(ring(ox, 0, O_R, O_R - O_STROKE), sOutline(ox))
  const width = Math.ceil(ox + S_RIGHT)
  return { parts, width, height: 2 * O_R, viewBox: `0 ${-O_R} ${width} ${2 * O_R}` }
}

// Gaps follow the pairs: stem to stem 26, stem to round 20, round to round 18;
// the open side of the c already brings its own air.
export const wordmark = compose('medic', [20, 18, 26, 20, 18])
export const monogram = compose('m', [20])
