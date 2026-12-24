import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { UpdateBanner } from '../components/UpdateBanner'
import { Onboarding } from '../components/Onboarding'
import { AboutPage } from '../components/AboutPage'
import { saveLang } from '../lib/i18n'

describe('update banner', () => {
  it('stays out of the way until a worker is waiting', () => {
    const onReload = vi.fn()
    const onDismiss = vi.fn()
    const { rerender } = render(<UpdateBanner open={false} onReload={onReload} onDismiss={onDismiss}/>)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    rerender(<UpdateBanner open onReload={onReload} onDismiss={onDismiss}/>)
    expect(screen.getByRole('status')).toHaveTextContent('A new version is ready')
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss update' }))
    expect(onReload).toHaveBeenCalledOnce()
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})

describe('first-run guide', () => {
  const props = () => ({
    open: true,
    onClose: vi.fn(),
    onFinish: vi.fn(),
    onAdd: vi.fn(),
    onImport: vi.fn(),
    onBackup: vi.fn(),
    onGoal: vi.fn(),
  })

  it('walks four steps without side effects until the last one', () => {
    const p = props()
    render(<Onboarding {...p}/>)
    const dialog = screen.getByRole('dialog', { name: 'Welcome guide' })
    expect(dialog).toHaveTextContent('1 / 4')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(dialog).toHaveTextContent('2 / 4')
    expect(p.onAdd).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(dialog).toHaveTextContent('4 / 4')
    fireEvent.click(screen.getByRole('button', { name: 'Start adding' }))
    expect(p.onFinish).toHaveBeenCalledOnce()
    expect(p.onAdd).toHaveBeenCalledOnce()
  })

  it('starts from the first step when reopened', () => {
    const p = props()
    const { rerender } = render(<Onboarding {...p}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Welcome guide' })).toHaveTextContent('2 / 4')
    rerender(<Onboarding {...p} open={false}/>)
    rerender(<Onboarding {...p} open/>)
    expect(screen.getByRole('dialog', { name: 'Welcome guide' })).toHaveTextContent('1 / 4')
  })

  it('exposes the secondary actions and can be skipped', () => {
    const p = props()
    render(<Onboarding {...p}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Go to import →' }))
    fireEvent.click(screen.getByRole('button', { name: 'Download a backup now' }))
    fireEvent.click(screen.getByRole('button', { name: 'Go to goal →' }))
    expect(p.onImport).toHaveBeenCalledOnce()
    expect(p.onBackup).toHaveBeenCalledOnce()
    expect(p.onGoal).toHaveBeenCalledOnce()
    fireEvent.click(screen.getAllByRole('button', { name: 'Skip guide' })[0])
    expect(p.onClose).toHaveBeenCalledOnce()
  })
})

describe('About page documentation', () => {
  it('shows the build identity and links to the guides', () => {
    render(<AboutPage onShortcuts={vi.fn()} count={163} version="1.1.0" buildDate="2026-12-17"/>)
    expect(screen.getByText(/Memento 1\.1\.0/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'User guide (English)' }).getAttribute('href')).toMatch(/docs\/user-guide\.html/)
    expect(screen.getByRole('link', { name: 'Known issues' }).getAttribute('href')).toMatch(/docs\/known-issues\.html/)
    expect(screen.getByRole('link', { name: 'Changelog' }).getAttribute('href')).toMatch(/docs\/changelog\.html/)
  })

  it('is translated into Russian', () => {
    saveLang('ru')
    render(<AboutPage onShortcuts={vi.fn()} count={3} version="1.1.0"/>)
    expect(screen.getByText('Где находятся данные')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Руководство пользователя (RU)' }).getAttribute('href')).toMatch(/docs\/user-guide\.ru\.html/)
    saveLang('en')
  })
})
