/**
 * The one brand mark. The exact same path is used by public/icon.svg and by the
 * favicon data URI in index.html, so the app, the PWA and the docs show one identity.
 * Decorative by default: nearby text already names the product.
 */
export function BrandMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20 46V18h7l5 13 5-13h7v28h-6V29l-6 15-6-15v17z" fill="currentColor" />
    </svg>
  )
}
