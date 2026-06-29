interface RGBA {
  r: number
  g: number
  b: number
  a: number
}

const MAX_SAT = 0.28

const FALLBACK: Palette = {
  primary:   { r: 0.545, g: 0.616, b: 0.686, a: 1 },
  text:      { r: 0.773, g: 0.773, b: 0.733, a: 1 },
  muted:     { r: 0.478, g: 0.478, b: 0.447, a: 1 },
  success:   { r: 0.612, g: 0.686, b: 0.545, a: 1 },
  warning:   { r: 0.773, g: 0.722, b: 0.553, a: 1 },
  error:     { r: 0.690, g: 0.541, b: 0.541, a: 1 },
  border:    { r: 0.420, g: 0.420, b: 0.388, a: 1 },
}

export interface Palette {
  primary: RGBA
  text: RGBA
  muted: RGBA
  success: RGBA
  warning: RGBA
  error: RGBA
  border: RGBA
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
  let h = 0, s = 0, l = (mx + mn) / 2
  if (mx !== mn) {
    const d = mx - mn
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
    else if (mx === g) h = ((b - r) / d + 2) / 6
    else h = ((r - g) / d + 4) / 6
  }
  return [h, s, l]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  let r: number, g: number, b: number
  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1/6) return p + (q - p) * 6 * t
      if (t < 1/2) return q
      if (t < 2/3) return p + (q - p) * (2/3 - t) * 6
      return p
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1/3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1/3)
  }
  return [r, g, b]
}

function desaturateColor(color: unknown, fallback: RGBA): RGBA {
  if (!color || typeof color !== "object") return fallback
  const c = color as Record<string, unknown>
  const r = Number(c.r ?? 0), g = Number(c.g ?? 0), b = Number(c.b ?? 0), a = Number(c.a ?? 1)
  const [h, s, l] = rgbToHsl(r, g, b)
  const newS = s > MAX_SAT ? MAX_SAT : s
  const [nr, ng, nb] = hslToRgb(h, newS, l)
  return { r: nr, g: ng, b: nb, a }
}

function parseFallback(hex: string): RGBA {
  const h = hex.replace("#", "")
  return {
    r: parseInt(h.substring(0, 2), 16) / 255,
    g: parseInt(h.substring(2, 4), 16) / 255,
    b: parseInt(h.substring(4, 6), 16) / 255,
    a: 1,
  }
}

export function createPalette(theme: Record<string, unknown>): Palette {
  const sat = (key: string, fb: RGBA) => desaturateColor(theme[key], fb)
  return {
    primary: sat("primary",   FALLBACK.primary),
    text:    sat("text",      FALLBACK.text),
    muted:   sat("textMuted", FALLBACK.muted),
    success: sat("success",   FALLBACK.success),
    warning: sat("warning",   FALLBACK.warning),
    error:   sat("error",     FALLBACK.error),
    border:  sat("border",    FALLBACK.border),
  }
}
