import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { coverFallback, localSpine } from '../lib/coverFallback'
import { Button } from '../components/ui/Button'
import { EmptyState, Field, SearchField, Spinner } from '../components/ui/Field'
import { Dialog } from '../components/ui/Dialog'
import { BrandMark } from '../components/BrandMark'
import { vi } from 'vitest'
const css = readFileSync(process.cwd() + '/src/styles.css', 'utf8')
const icon = readFileSync(process.cwd() + '/public/icon.svg', 'utf8')

describe('audit 127–146: design-system contract', () => {
  it('has no self-referential colour tokens', () => {
    const selfRefs = [...css.matchAll(/(--[a-z-]+)\s*:\s*var\(\1\s*\)/g)].map((m) => m[1])
    expect(selfRefs).toEqual([])
  })

  it('defines the shared semantic tokens in both themes', () => {
    const names = ['--ink', '--ink-strong', '--text-soft', '--text-muted', '--line',
      '--line-strong', '--field', '--field-hover', '--brass', '--brass-deep',
      '--on-brass', '--surface', '--surface-solid', '--surface-soft', '--done']
    const root = css.slice(css.indexOf(':root{'), css.indexOf('*{box-sizing'))
    const dark = css.slice(css.indexOf("[data-theme='dark']{"), css.indexOf("[data-theme='dark'] body"))
    for (const name of names) {
      expect(root, `light ${name}`).toMatch(new RegExp(`${name}\\s*:`))
      expect(dark, `dark ${name}`).toMatch(new RegExp(`${name}\\s*:`))
    }
  })

  it('ships a print stylesheet and a reduced-motion guard', () => {
    expect(css).toContain('@media print')
    expect(css).toContain('@page{size:A4')
    expect(css).toContain('@media (prefers-reduced-motion:reduce)')
  })

  it('uses a local, offline-safe fallback cover', () => {
    expect(coverFallback).toMatch(/^data:image\/svg\+xml,/)
    expect(coverFallback).not.toContain('unsplash')
    expect(localSpine('Dune', '#9b7955')).toContain('D')
    expect(localSpine('<x>', 'not-a-color')).not.toContain('<x>')
    expect(localSpine('', '')).toContain('M')
    expect(localSpine('A B C D', '#fff')).toContain('ABC')
  })

  it('keeps one brand path in the SVG and the in-app mark', () => {
    const path = icon.match(/d="([^"]+)"/)?.[1]
    expect(path).toBeTruthy()
    expect(render(<BrandMark size={20} />).container.querySelector('path')?.getAttribute('d')).toBe(path)
  })

  it('gives buttons one variant contract', () => {
    const { rerender } = render(<Button variant="danger">Delete</Button>)
    expect(screen.getByRole('button', { name: 'Delete' }).className).toBe('add-btn danger')
    rerender(<Button variant="outline">Cancel</Button>)
    expect(screen.getByRole('button', { name: 'Cancel' }).className).toBe('outline-btn')
  })

  it('makes dialogs modal, labelled and dismissible with Escape', () => {
    expect(css).toContain('.ui-field')
    render(<Dialog open onClose={() => undefined} label="A question" role="alertdialog" className="confirm-box">Body</Dialog>)
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAttribute('aria-label', 'A question')
    expect(dialog.textContent).toContain('Body')
  })

  it('renders the field primitives with one label pattern', () => {
    const { container } = render(<Field label="Cover URL" hint="Paste a link" inputProps={{}} />)
    const field = container.querySelector('input') as HTMLInputElement
    expect(field.id).toBeTruthy()
    expect(screen.getByText('Cover URL').tagName).toBe('SPAN')
    expect(screen.getByText('Paste a link')).toBeTruthy()
  })

  it('routes search changes and shortcut hints through SearchField', () => {
    const onChange = vi.fn()
    render(<SearchField label="Search" value="dune" onChange={onChange} shortcut="⌘ K" ariaLabel="Search books" />)
    const input = screen.getByLabelText('Search books') as HTMLInputElement
    expect(input.value).toBe('dune')
    fireEvent.change(input, { target: { value: 'arrival' } })
    expect(onChange).toHaveBeenCalledWith('arrival')
    expect(screen.getByText('⌘ K')).toBeTruthy()
  })

  it('shows loading and empty states consistently', () => {
    render(<><Spinner label="Looking" /><EmptyState title="Nothing here"><p>Try again</p></EmptyState></>)
    expect(screen.getByLabelText('Looking')).toHaveClass('spin')
    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeTruthy()
    expect(screen.getByText('Try again')).toBeTruthy()
  })

  it('closes a Dialog from Escape and from the close button', () => {
    const onClose = vi.fn()
    const { unmount } = render(<Dialog open onClose={onClose} label="Sheet" showClose className="sheet">Body</Dialog>)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(2)
    unmount()
    const onBackdrop = vi.fn()
    render(<Dialog open onClose={onBackdrop} label="Sheet" className="sheet">Body</Dialog>)
    fireEvent.click(document.querySelector('.modal-backdrop') as HTMLElement)
    expect(onBackdrop).toHaveBeenCalledTimes(1)
  })
})
