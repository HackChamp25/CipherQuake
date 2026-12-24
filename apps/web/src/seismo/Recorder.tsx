import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RATE } from './signal.ts'
import { onRedraw, prefersReducedMotion, signal, useStatus } from './station.ts'

const PAPER = '#dce9df'
const GRID = '#b9d2c4'
const GRID_MAJOR = '#96bba8'
const INK = '#14243f'
const RED_INK = '#a8201a'
const PEN_MARGIN = 28
/** On the hub the trace gets its own strip below the headline, so a quake never covers the text. */
const TRACE_ZONE = { narrow: 208, wide: 272 }
const NOTE_HEIGHT = 26

function draw(canvas: HTMLCanvasElement, tall: boolean): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const ratio = window.devicePixelRatio || 1
  const { clientWidth: width, clientHeight: height } = canvas
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, width, height)

  const penX = width - PEN_MARGIN
  const zone = !tall ? height : window.innerWidth <= 640 ? TRACE_ZONE.narrow : TRACE_ZONE.wide
  // Notes sit in their own band: below the trace on the hub, above it elsewhere.
  const reach = (zone - NOTE_HEIGHT - 4) / 2
  const middle = tall ? height - NOTE_HEIGHT - reach : NOTE_HEIGHT + reach

  // Grid lines are printed on the paper, so they move with it.
  for (let x = penX - (signal.now % 24); x > 0; x -= 24) {
    const minute = Math.round((signal.now - (penX - x)) / 24) % 5 === 0
    ctx.fillStyle = minute ? GRID_MAJOR : GRID
    ctx.fillRect(Math.round(x), 0, 1, height)
  }
  ctx.fillStyle = GRID
  for (let y = middle % 24; y < height; y += 24) ctx.fillRect(0, Math.round(y), width, 1)

  // Two passes: the quiet trace, then the loud parts in heavier red ink.
  const visible = signal.samples.slice(-Math.ceil(penX))
  const left = penX - visible.length
  for (const loud of [false, true]) {
    ctx.beginPath()
    let drawing = false
    visible.forEach((s, i) => {
      if ((s.shake === 'quake') !== loud) { drawing = false; return }
      const [x, y] = [left + i, middle - s.value * reach]
      if (drawing) ctx.lineTo(x, y)
      else {
        const previous = visible[i - 1]
        if (previous) { ctx.moveTo(x - 1, middle - previous.value * reach); ctx.lineTo(x, y) } else ctx.moveTo(x, y)
      }
      drawing = true
    })
    ctx.strokeStyle = loud ? RED_INK : INK
    ctx.lineWidth = loud ? 2.4 : 1.5
    ctx.lineJoin = 'round'
    ctx.stroke()
  }

  // Notes the operator scribbles beside an event.
  ctx.font = `700 ${tall ? 15 : 13}px "B612", sans-serif`
  ctx.textBaseline = 'top'
  let freeFrom = -Infinity
  for (const mark of signal.marks) {
    const x = penX - (signal.now - mark.at)
    const textWidth = ctx.measureText(mark.text).width
    if (x + textWidth < 0 || x < freeFrom) continue
    // A long note near the pen would run off the paper, so slide it back until it fits.
    const textX = Math.min(x + 8, width - textWidth - 8)
    const y = tall ? height - 26 : 6
    ctx.fillStyle = PAPER
    ctx.fillRect(textX - 4, y - 3, textWidth + 8, 21)
    ctx.fillStyle = mark.shake === 'quake' ? RED_INK : INK
    if (textX === x + 8) ctx.fillRect(x, y - 3, 2, 21)
    ctx.fillText(mark.text, textX, y)
    freeFrom = textX + textWidth + 8
  }

  // The pen itself.
  const tip = middle - (signal.samples.at(-1)?.value ?? 0) * reach
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(width, middle)
  ctx.lineTo(penX + 3, tip)
  ctx.stroke()
  ctx.fillStyle = RED_INK
  ctx.beginPath()
  ctx.arc(penX + 1, tip, 4, 0, 2 * Math.PI)
  ctx.fill()
}

const WORDS = { calm: 'Calm', tremor: 'Tremor', quake: 'Quake' }

export function Recorder({ tall, children }: { tall: boolean; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [paused, setPaused] = useState(false)
  const [still] = useState(prefersReducedMotion)
  const status = useStatus()

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const redraw = () => draw(el, tall)
    const resize = new ResizeObserver(redraw)
    resize.observe(el)
    const stopListening = onRedraw(redraw)
    void document.fonts.ready.then(redraw)
    let frame = 0
    if (!paused && !still) {
      let last = performance.now()
      let owed = 0
      const tick = (time: number) => {
        // After a background tab wakes up, skip ahead gently instead of catching up.
        owed += (Math.min(time - last, 200) / 1000) * RATE
        last = time
        const whole = Math.floor(owed)
        if (whole > 0) {
          signal.advance(whole)
          owed -= whole
          redraw()
        }
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }
    return () => { cancelAnimationFrame(frame); resize.disconnect(); stopListening() }
  }, [tall, paused, still])

  return (
    <div className={tall ? 'recorder recorder-tall' : 'recorder'}>
      <div className="recorder-paper">
        <canvas ref={canvas} aria-hidden="true" />
        {children}
      </div>
      <div className="recorder-panel">
        <p className="recorder-status" role="status">
          <span className={`lamp lamp-${status.shake}`} aria-hidden="true" />
          <strong>{WORDS[status.shake]}.</strong> <span className="recorder-text">{status.text}</span>
        </p>
        <p className="toy-label">Toy parameters: not real security</p>
        {!still && (
          <button type="button" className="quiet-button" onClick={() => setPaused(!paused)}>
            {paused ? 'Resume needle' : 'Pause needle'}
          </button>
        )}
      </div>
    </div>
  )
}
