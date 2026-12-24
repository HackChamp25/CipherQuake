import { useId } from 'react'

interface Props<T extends string> {
  legend: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  disabled?: boolean
}

/** A two-way instrument switch, built on real radio buttons. */
export function Choice<T extends string>({ legend, value, options, onChange, disabled = false }: Props<T>) {
  const name = useId()
  return (
    <fieldset className="choice" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="choice-options">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
