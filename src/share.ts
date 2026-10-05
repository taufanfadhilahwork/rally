import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeVideo } from 'mediabunny'
import type { Match, TeamIndex } from './types'
import { durationMs, formatDate, formatDuration, resultKey, teamLabel, winner } from './scoring'

const W = 1080
const H = 1920
const FONT = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif'

const SITE_URL = 'rally.taufanfadhilah.dev'

/** Story video: 30 fps, 7 s total, the last ~2.4 s is a hold on the final frame. */
const FPS = 30
const TOTAL = 7
const VIDEO_BITRATE = 6_000_000

const C = {
  bg: '#0B0E13',
  surface: '#161B24',
  line: '#262E3B',
  text: '#F4F6F8',
  muted: '#8A94A6',
  a: '#FF6A3D',
  b: '#4FE3C1',
  dim: '#5C6270',
}

// ---------------------------------------------------------------------------
// Timing helpers
// ---------------------------------------------------------------------------

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)
/** Ease-out with a small overshoot, for "pop" entrances. */
const easeBack = (x: number) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}
/** Linear 0..1 progress of a segment that starts at `start` and lasts `dur` seconds. */
const prog = (t: number, start: number, dur: number) => clamp01((t - start) / dur)
const eased = (t: number, start: number, dur: number) => easeOut(prog(t, start, dur))

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mix(from: string, to: string, p: number): string {
  const a = hexToRgb(from)
  const b = hexToRgb(to)
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * p))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

/** Entrance effect applied to a drawing helper: fade, vertical offset and scale around a pivot. */
interface Fx {
  alpha?: number
  dy?: number
  scale?: number
  pivot?: [number, number]
}

function withFx(ctx: CanvasRenderingContext2D, fx: Fx | undefined, draw: () => void) {
  if (!fx) {
    draw()
    return
  }
  const alpha = fx.alpha ?? 1
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha *= alpha
  if (fx.dy) ctx.translate(0, fx.dy)
  if (fx.scale !== undefined && fx.scale !== 1) {
    const [px, py] = fx.pivot ?? [W / 2, H / 2]
    ctx.translate(px, py)
    ctx.scale(fx.scale, fx.scale)
    ctx.translate(-px, -py)
  }
  draw()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

function font(weight: number, size: number) {
  return `${weight} ${size}px ${FONT}`
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, value: string) {
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = value
}

/** Shrinks the font size until `text` fits `maxWidth`. Returns the size used. */
function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number, min = 28) {
  let s = size
  ctx.font = font(weight, s)
  while (ctx.measureText(text).width > maxWidth && s > min) {
    s -= 2
    ctx.font = font(weight, s)
  }
  return s
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function pill(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, color: string, textColor: string, fx?: Fx) {
  withFx(ctx, fx ? { ...fx, pivot: [cx, cy] } : undefined, () => {
    ctx.font = font(800, 30)
    setLetterSpacing(ctx, '4px')
    const w = ctx.measureText(text).width + 56
    const h = 60
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.fillStyle = textColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, cx + 2, cy + 2)
    setLetterSpacing(ctx, '0px')
  })
}

function drawBackground(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, W, H)
  const g1 = ctx.createRadialGradient(120, 220, 0, 120, 220, 900)
  g1.addColorStop(0, 'rgba(255,106,61,0.34)')
  g1.addColorStop(1, 'rgba(255,106,61,0)')
  ctx.fillStyle = g1
  ctx.fillRect(0, 0, W, H)
  const g2 = ctx.createRadialGradient(980, 1720, 0, 980, 1720, 900)
  g2.addColorStop(0, 'rgba(79,227,193,0.28)')
  g2.addColorStop(1, 'rgba(79,227,193,0)')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, W, H)
}

function drawCourt(ctx: CanvasRenderingContext2D) {
  // A stylised top-down court, larger than the canvas so the edges bleed out.
  ctx.save()
  ctx.translate(W / 2, H / 2)
  ctx.rotate(-0.28)
  ctx.strokeStyle = 'rgba(255,255,255,0.06)'
  ctx.lineWidth = 8
  const cw = 1320
  const ch = 2860
  const x = -cw / 2
  const y = -ch / 2
  ctx.strokeRect(x, y, cw, ch) // doubles court
  const alley = cw * 0.125
  ctx.strokeRect(x + alley, y, cw - alley * 2, ch) // singles lines
  const serviceDepth = ch * 0.27
  ctx.beginPath()
  ctx.moveTo(x + alley, -serviceDepth)
  ctx.lineTo(x + cw - alley, -serviceDepth)
  ctx.moveTo(x + alley, serviceDepth)
  ctx.lineTo(x + cw - alley, serviceDepth)
  ctx.moveTo(0, -serviceDepth)
  ctx.lineTo(0, serviceDepth)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'
  ctx.setLineDash([22, 18])
  ctx.beginPath()
  ctx.moveTo(x - 60, 0)
  ctx.lineTo(x + cw + 60, 0) // net
  ctx.stroke()
  ctx.restore()
}

/**
 * Team block: name (or players when unnamed), players line, and the WINNER pill.
 * `winP` is the 0..1 progress of the winner reveal (pill pop + name recolour).
 */
function drawTeam(ctx: CanvasRenderingContext2D, m: Match, team: TeamIndex, cy: number, won: boolean, winP: number, fx?: Fx) {
  const t = m.teams[team]
  const color = team === 0 ? C.a : C.b
  const label = teamLabel(t)
  const showPlayers = t.name.trim().length > 0

  withFx(ctx, fx, () => {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let y = cy
    ctx.fillStyle = won ? mix(C.text, color, winP) : C.text
    const size = fitText(ctx, label, 800, 88, 900)
    ctx.font = font(800, size)
    ctx.fillText(label, W / 2, y)
    if (showPlayers) {
      y += size * 0.85
      ctx.fillStyle = C.muted
      const players = t.players.join('  ·  ')
      const ps = fitText(ctx, players, 600, 40, 900)
      ctx.font = font(600, ps)
      ctx.fillText(players, W / 2, y)
    }
  })

  if (won && winP > 0) {
    pill(ctx, 'WINNER', W / 2, cy - 92, color, C.bg, { alpha: clamp01(winP * 2), scale: easeBack(winP), dy: fx?.dy })
  }
}

function statTile(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string, value: string, fx?: Fx) {
  withFx(ctx, fx, () => {
    roundRect(ctx, x, y, w, h, 28)
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.fill()
    ctx.strokeStyle = C.line
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = C.muted
    ctx.font = font(700, 26)
    setLetterSpacing(ctx, '4px')
    ctx.fillText(label, x + w / 2 + 2, y + 52)
    setLetterSpacing(ctx, '0px')
    ctx.fillStyle = C.text
    const size = fitText(ctx, value, 800, 54, w - 48)
    ctx.font = font(800, size)
    ctx.fillText(value, x + w / 2, y + h - 62)
  })
}

// ---------------------------------------------------------------------------
// The story frame at time `t` (seconds). `t >= TOTAL` is the final, fully revealed frame.
// ---------------------------------------------------------------------------

function drawStory(ctx: CanvasRenderingContext2D, m: Match, t: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  drawBackground(ctx)
  drawCourt(ctx)

  const win = winner(m)

  // Header: fade + slide down (0.0–0.6 s)
  {
    const p = eased(t, 0, 0.6)
    withFx(ctx, { alpha: p, dy: -40 * (1 - p) }, () => {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = C.a
      ctx.font = font(800, 44)
      setLetterSpacing(ctx, '10px')
      ctx.fillText('RALLY', W / 2 + 5, 170)
      ctx.fillStyle = C.muted
      ctx.font = font(700, 30)
      setLetterSpacing(ctx, '6px')
      ctx.fillText(`MATCH RESULT  ·  ${formatDate(m.finishedAt ?? m.startedAt).toUpperCase()}`, W / 2 + 3, 236)
      setLetterSpacing(ctx, '0px')
    })
  }

  // Winner reveal progress (2.8–3.3 s) is shared by the pill, name colour and score dimming.
  const winP = eased(t, 2.8, 0.5)

  // Team A: fade + slide up (0.5–1.1 s)
  {
    const p = eased(t, 0.5, 0.6)
    drawTeam(ctx, m, 0, 520, win === 0, winP, { alpha: p, dy: 40 * (1 - p) })
  }

  // Score: digits count up (1.5–2.7 s), dash fades in, loser dims with the winner reveal.
  {
    const scoreY = 960
    const alpha = eased(t, 1.5, 0.3)
    const count = eased(t, 1.5, 1.2)
    const finalA = String(m.games[0])
    const finalB = String(m.games[1])
    const curA = String(Math.round(m.games[0] * count))
    const curB = String(Math.round(m.games[1] * count))
    const dash = '–'

    // Lay out slots from the final strings so digits don't jitter while counting.
    ctx.font = font(800, 300)
    const aw = ctx.measureText(finalA).width
    const bw = ctx.measureText(finalB).width
    ctx.font = font(600, 200)
    const dw = ctx.measureText(dash).width
    const gap = 56
    const total = aw + gap + dw + gap + bw
    const x0 = W / 2 - total / 2

    withFx(ctx, { alpha }, () => {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = font(800, 300)
      ctx.fillStyle = win === 1 ? mix(C.a, C.dim, winP) : C.a
      ctx.fillText(curA, x0 + aw / 2, scoreY)
      ctx.font = font(600, 200)
      ctx.fillStyle = C.muted
      ctx.fillText(dash, x0 + aw + gap + dw / 2, scoreY)
      ctx.font = font(800, 300)
      ctx.fillStyle = win === 0 ? mix(C.b, C.dim, winP) : C.b
      ctx.fillText(curB, x0 + aw + gap + dw + gap + bw / 2, scoreY)
    })

    // "GAMES" label (2.4–2.8 s)
    withFx(ctx, { alpha: eased(t, 2.4, 0.4) }, () => {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = C.muted
      ctx.font = font(700, 28)
      setLetterSpacing(ctx, '6px')
      ctx.fillText(win === null ? 'DRAW  ·  GAMES' : 'GAMES', W / 2 + 3, scoreY + 200)
      setLetterSpacing(ctx, '0px')
    })
  }

  // Team B: fade + slide up (0.9–1.5 s)
  {
    const p = eased(t, 0.9, 0.6)
    drawTeam(ctx, m, 1, 1380, win === 1, winP, { alpha: p, dy: 40 * (1 - p) })
  }

  // Stat tiles: staggered slide up (3.3 s + 0.15 s each)
  {
    const tileW = 296
    const tileH = 150
    const tilesY = 1560
    const startX = (W - tileW * 3 - 24 * 2) / 2
    const tiles: [string, string][] = [
      ['DURATION', formatDuration(durationMs(m))],
      ['GAMES', String(m.games[0] + m.games[1])],
      ['DEUCE', m.goldenPoint ? 'Golden pt' : 'Advantage'],
    ]
    tiles.forEach(([label, value], i) => {
      const p = eased(t, 3.3 + i * 0.15, 0.5)
      statTile(ctx, startX + (tileW + 24) * i, tilesY, tileW, tileH, label, value, { alpha: p, dy: 40 * (1 - p) })
    })
  }

  // Footer (4.1–4.6 s)
  withFx(ctx, { alpha: eased(t, 4.1, 0.5) }, () => {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = 'rgba(138,148,166,0.75)'
    ctx.font = font(600, 26)
    ctx.fillText('Scored with Rally', W / 2, 1800)
    ctx.fillStyle = C.text
    ctx.font = font(700, 32)
    ctx.fillText(SITE_URL, W / 2, 1846)
  })
}

// ---------------------------------------------------------------------------
// Renderers
// ---------------------------------------------------------------------------

async function loadFonts() {
  try {
    await Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 40px "Plus Jakarta Sans"`)))
  } catch {
    // Fall back to system fonts.
  }
}

function createCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas not supported')
  return [canvas, ctx]
}

/** Static PNG of the final frame. */
export async function renderStory(m: Match): Promise<Blob> {
  await loadFonts()
  const [canvas, ctx] = createCanvas()
  drawStory(ctx, m, TOTAL)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not export image'))), 'image/png')
  })
}

/** Whether this browser can encode an H.264 MP4 at story resolution (WebCodecs). */
export async function canRenderVideo(): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false
  try {
    return await canEncodeVideo('avc', { width: W, height: H, quality: new Quality({ bitrate: VIDEO_BITRATE }) })
  } catch {
    return false
  }
}

/** Animated MP4 story (H.264, no audio). Rejects if the encoder fails. */
export async function renderStoryVideo(m: Match, onProgress?: (p: number) => void): Promise<Blob> {
  await loadFonts()
  const [canvas, ctx] = createCanvas()

  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  })
  const source = new CanvasSource(canvas, {
    codec: 'avc',
    quality: new Quality({ bitrate: VIDEO_BITRATE }),
    keyFrameInterval: 2,
  })
  output.addVideoTrack(source, { frameRate: FPS })
  await output.start()

  const frames = TOTAL * FPS
  try {
    for (let i = 0; i < frames; i++) {
      drawStory(ctx, m, i / FPS)
      await source.add(i / FPS, 1 / FPS)
      if (i % 5 === 0) onProgress?.(i / frames)
    }
    source.close()
    await output.finalize()
  } catch (err) {
    try {
      await output.cancel()
    } catch {
      // ignore
    }
    throw err
  }
  onProgress?.(1)
  const buffer = output.target.buffer
  if (!buffer) throw new Error('Could not export video')
  return new Blob([buffer], { type: 'video/mp4' })
}

interface VideoJob {
  promise: Promise<Blob>
  progress: number
  listeners: Set<(p: number) => void>
}

const videoJobs = new Map<string, VideoJob>()
const VIDEO_CACHE_LIMIT = 4

/**
 * Renders the story video once per match and shares the in-flight job between callers, so a
 * re-mounted screen (React StrictMode, navigating back to a result) never starts a second encoder.
 */
export function getStoryVideo(m: Match, onProgress?: (p: number) => void): Promise<Blob> {
  const key = resultKey(m)
  let job = videoJobs.get(key)
  if (!job) {
    const listeners = new Set<(p: number) => void>()
    const created: VideoJob = { promise: Promise.resolve(new Blob()), progress: 0, listeners }
    created.promise = renderStoryVideo(m, (p) => {
      created.progress = p
      listeners.forEach((l) => l(p))
    })
    created.promise.catch(() => videoJobs.delete(key))
    videoJobs.set(key, created)
    while (videoJobs.size > VIDEO_CACHE_LIMIT) {
      const oldest = videoJobs.keys().next().value
      if (oldest === undefined || oldest === key) break
      videoJobs.delete(oldest)
    }
    job = created
  }
  const current = job
  if (onProgress) {
    onProgress(current.progress)
    current.listeners.add(onProgress)
  }
  return current.promise.finally(() => {
    if (onProgress) current.listeners.delete(onProgress)
  })
}

export function storyFileName(m: Match, ext: 'png' | 'mp4' = 'png') {
  return `rally-${formatDate(m.finishedAt ?? m.startedAt).replace(/\s+/g, '-').toLowerCase()}-${m.id.slice(-4)}.${ext}`
}

export function canShareFiles(): boolean {
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false
  try {
    const probe = new File([new Uint8Array(1)], 'probe.png', { type: 'image/png' })
    return navigator.canShare({ files: [probe] })
  } catch {
    return false
  }
}

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled'

/** Opens the native share sheet (Instagram Stories shows up there on mobile) or downloads the file. */
export async function shareStory(blob: Blob, m: Match): Promise<ShareOutcome> {
  const isVideo = blob.type === 'video/mp4'
  const file = new File([blob], storyFileName(m, isVideo ? 'mp4' : 'png'), { type: blob.type || 'image/png' })
  if (canShareFiles()) {
    try {
      await navigator.share({ files: [file], title: 'Match result' })
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
      // Fall through to download on any other failure.
    }
  }
  downloadBlob(blob, file.name)
  return 'downloaded'
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
