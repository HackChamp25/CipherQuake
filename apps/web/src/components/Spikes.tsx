import { useId } from 'react'

interface Props {
  title: string
  description: string
  values: number[]
  /** Labels under the left and right ends. */
  from: string
  to: string
  /** Position of the actual reading, from 0 to 1. */
  reading?: { at: number; label: string }
}

/** A trace of odds: one upright line per value, as tall as it is likely. */
export function Spikes({ title, description, values, from, to, reading }: Props) {
  const id = useId()
  const peak = Math.max(...values)
  const path = values.map((v, i) => (v / peak > 0.004 ? `M${((i + 0.5) / values.length) * 1000} 200V${200 - (v / peak) * 180}` : '')).join('')
  return (
    <figure className="spikes">
      <figcaption id={id}>{title}</figcaption>
      <div className="spikes-plot">
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" role="img" aria-labelledby={id} aria-describedby={`${id}d`}><path d={path} /></svg>
        {reading && <span className={reading.at > 0.5 ? 'spikes-reading spikes-reading-left' : 'spikes-reading'} style={{ left: `${reading.at * 100}%` }}><span>{reading.label}</span></span>}
      </div>
      <p className="spikes-ends"><span>{from}</span><span>{to}</span></p>
      <p id={`${id}d`}>{description}</p>
    </figure>
  )
}
