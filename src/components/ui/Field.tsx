import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { Search } from 'lucide-react'

/** Labelled text field with an optional hint. One markup pattern everywhere. */
export function Field({
  label,
  hint,
  inputProps,
}: {
  label: string
  hint?: string
  inputProps: InputHTMLAttributes<HTMLInputElement>
}) {
  const id = useId()
  return (
    <label className="ui-field" htmlFor={id}>
      <span className="ui-field-label">{label}</span>
      <input id={id} {...inputProps} />
      {hint ? <span className="ui-field-hint">{hint}</span> : null}
    </label>
  )
}

/** Search field: icon, label, optional shortcut badge. */
export function SearchField({
  label,
  value,
  onChange,
  shortcut,
  placeholder,
  ariaLabel,
  inputRef,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  shortcut?: string
  placeholder?: string
  ariaLabel?: string
  inputRef?: React.Ref<HTMLInputElement>
}) {
  return (
    <label className="searchbox">
      <Search size={16} aria-hidden="true" />
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder ?? label}
        aria-label={ariaLabel ?? label}
      />
      {shortcut ? <kbd>{shortcut}</kbd> : null}
    </label>
  )
}

export function Spinner({ label }: { label: string }) {
  return <span className="spin" role="status" aria-label={label} />
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      {icon}
      <h3>{title}</h3>
      {children}
    </div>
  )
}
