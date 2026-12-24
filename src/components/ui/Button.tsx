import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'outline' | 'danger' | 'icon' | 'text'

const CLASSES: Record<Variant, string> = {
  primary: 'add-btn',
  outline: 'outline-btn',
  danger: 'add-btn danger',
  icon: 'icon-btn',
  text: 'text-link',
}

/**
 * One button contract for the whole app: variant → class, disabled → real
 * disabled state, and an accessible name supplied by children or aria-label.
 */
export function Button({
  variant = 'primary',
  children,
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; children?: ReactNode }) {
  return (
    <button type={type} className={`${CLASSES[variant]} ${className}`.trim()} {...rest}>
      {children}
    </button>
  )
}
