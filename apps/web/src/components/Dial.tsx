import { useId } from 'react'

interface Props {
  label: string
  value: number
  min: number
  max: number
  /** The value in words, shown beside the slider and read out by screen readers. */
  text: string
  onChange: (value: number) => void
  disabled?: boolean
}

export function Dial({ label, value, min, max, text, onChange, disabled = false }: Props) {
  const id = useId()
  return (
    <div className="dial">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{text}</output>
      <input id={id} type="range" min={min} max={max} value={value} aria-valuetext={text} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  )
}
