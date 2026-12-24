/**
 * The needle. One shared signal for the whole site: calm by default, and moved
 * only by things that really happen (a demo step, a test result).
 */
export type Shake = 'calm' | 'tremor' | 'quake'

export interface Sample { value: number; shake: Shake }
export interface Mark { at: number; text: string; shake: Shake }

/** Samples per second, and also pixels per second: one sample is one pixel of paper. */
export const RATE = 48

interface Wave { start: number; shake: Exclude<Shake, 'calm'>; phase: number }
const SHAPE = {
  tremor: { peak: 0.26, decay: 0.8 },
  quake: { peak: 1, decay: 1.5 },
}

export class Signal {
  samples: Sample[] = []
  marks: Mark[] = []
  /** Index of the next sample since the recorder was switched on. */
  now = 0
  #waves: Wave[] = []
  readonly #capacity: number

  constructor(capacity = 4096) {
    this.#capacity = capacity
  }

  shake(shake: Shake, label?: string): void {
    if (shake !== 'calm') this.#waves.push({ start: this.now, shake, phase: (this.now * 1.7) % 6 })
    if (label) this.marks.push({ at: this.now, text: label, shake })
  }

  advance(count: number): void {
    for (let i = 0; i < count; i++) this.samples.push(this.#next())
    if (this.samples.length > this.#capacity) this.samples.splice(0, this.samples.length - this.#capacity)
    this.marks = this.marks.filter((m) => m.at > this.now - this.#capacity)
  }

  #next(): Sample {
    const n = this.now++
    // Background hum: the ground is never perfectly still.
    let value = 0.022 * Math.sin(n * 0.9) + 0.018 * Math.sin(n * 0.37 + 1) + 0.012 * Math.sin(n * 2.3)
    let shake: Shake = 'calm'
    this.#waves = this.#waves.filter((w) => n - w.start < RATE * 7)
    for (const w of this.#waves) {
      const t = (n - w.start) / RATE
      const { peak, decay } = SHAPE[w.shake]
      // A small first arrival, then the main shock, then a long tail.
      const envelope = t < 0.25 ? 0.18 * (t / 0.25) : Math.exp(-(t - 0.25) / decay)
      value += peak * envelope * (0.7 * Math.sin(n * 2.05 + w.phase) + 0.3 * Math.sin(n * 1.13 + w.phase))
      if (envelope * peak > 0.06 && shake !== 'quake') shake = w.shake
    }
    return { value: Math.max(-1, Math.min(1, value)), shake }
  }
}
