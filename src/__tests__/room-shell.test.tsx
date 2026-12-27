import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { composePhoto, photoFileName } from '../lib/photo'
import { DEFAULT_ROOM } from '../room/config'

/* jsdom has no WebGL, and the tour only offers itself when the room can draw */
vi.mock('../lib/webgl', () => ({ hasWebGL: () => true, isSoftwareRenderer: () => false }))

vi.mock('../Room3D', () => ({
  default: (props: { items: unknown[]; shelves: unknown[] }) => (
    <div data-testid="room3d" data-items={props.items.length} data-shelves={props.shelves.length} />
  ),
}))


beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('memento-onboarding', 'done')
})

const setup = () => {
  const user = userEvent.setup()
  const view = render(<App />)
  return { user, ...view }
}

const stored = <T,>(key: string): T => JSON.parse(localStorage.getItem(key) ?? 'null') as T
const toastText = () => document.querySelector('.toast')?.textContent ?? ''

describe('the room shell', () => {
  it('explains itself once, then remembers', async () => {
    const { user } = setup()
    const tour = await screen.findByRole('dialog', { name: 'A quick look around' }, { timeout: 4000 })
    expect(within(tour).getByText('Walk around the room')).toBeInTheDocument()

    await user.click(within(tour).getByRole('button', { name: 'Next' }))
    expect(within(tour).getByText('Everything is clickable')).toBeInTheDocument()

    await user.click(within(tour).getByRole('button', { name: 'Next' }))
    await user.click(within(tour).getByRole('button', { name: /Start looking/ }))

    expect(screen.queryByRole('dialog', { name: 'A quick look around' })).not.toBeInTheDocument()
    expect(localStorage.getItem('memento-tour')).toBe('done')
  })

  it('brings the tour back from the corner', async () => {
    localStorage.setItem('memento-tour', 'done')
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'How the room works' }))
    expect(screen.getByRole('dialog', { name: 'A quick look around' })).toBeInTheDocument()
  })

  it('splits the panel into three tabs', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    const panel = await waitFor(() => {
      const el = document.querySelector('.customize-panel')
      expect(el).not.toBeNull()
      return el as HTMLElement
    }, { timeout: 5000 })

    expect(within(panel).getByRole('tab', { name: 'The bookcase' })).toHaveAttribute('aria-selected', 'true')
    expect(within(panel).getByText('START FROM A PRESET')).toBeInTheDocument()
    expect(within(panel).queryByText('WALL COLOUR')).not.toBeInTheDocument()

    await user.click(within(panel).getByRole('tab', { name: 'The room' }))
    expect(within(panel).getByText('WALL COLOUR')).toBeInTheDocument()
    expect(within(panel).queryByText('START FROM A PRESET')).not.toBeInTheDocument()

    await user.click(within(panel).getByRole('tab', { name: 'The shelves' }))
    expect(within(panel).getByText('WHAT GOES WHERE')).toBeInTheDocument()
  })

  it('undoes a preset, and says so', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    const undo = await screen.findByRole('button', { name: 'Undo the last change' })
    expect(undo).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /White minimal/ }))
    await waitFor(() => expect(stored<typeof DEFAULT_ROOM>('memento-room').caseA.finish).toBe('white'))
    expect(undo).toBeEnabled()

    await user.click(undo)
    await waitFor(() => expect(stored<typeof DEFAULT_ROOM>('memento-room').caseA.finish).toBe('walnut'))
    expect(toastText()).toContain('Stepped back')
  })

  it('closes the tour with Escape, the cross or Skip', async () => {
    const { user } = setup()
    await screen.findByRole('dialog', { name: 'A quick look around' }, { timeout: 4000 })
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'A quick look around' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'How the room works' }))
    await user.click(screen.getByRole('button', { name: 'Skip the tour' }))
    expect(screen.queryByRole('dialog', { name: 'A quick look around' })).not.toBeInTheDocument()
    expect(localStorage.getItem('memento-tour')).toBe('done')
  })

  it('lets the books stand airy when asked', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    const panel = await waitFor(() => {
      const el = document.querySelector('.customize-panel')
      expect(el).not.toBeNull()
      return el as HTMLElement
    }, { timeout: 5000 })
    await user.click(within(panel).getByRole('tab', { name: 'The shelves' }))
    await user.click(within(panel).getByRole('button', { name: 'Airy' }))
    await waitFor(() => expect(stored<typeof DEFAULT_ROOM>('memento-room').arrangement).toBe('airy'))
  })

  it('drags the cabinet height', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    const panel = await waitFor(() => {
      const el = document.querySelector('.customize-panel')
      expect(el).not.toBeNull()
      return el as HTMLElement
    }, { timeout: 5000 })
    fireEvent.change(within(panel).getByLabelText('Bookcase height'), { target: { value: '1.1' } })
    await waitFor(() => expect(stored<typeof DEFAULT_ROOM>('memento-room').caseA.height).toBeCloseTo(1.1))
  })

  it('cycles every figure and wraps back to letting the shelf choose', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    const panel = await waitFor(() => {
      const el = document.querySelector('.customize-panel')
      expect(el).not.toBeNull()
      return el as HTMLElement
    }, { timeout: 5000 })
    await user.click(within(panel).getByRole('tab', { name: 'The shelves' }))
    const pick = within(panel).getByRole('button', { name: 'Figure 1' })
    expect(pick).toHaveTextContent('✦')

    for (let i = 0; i < 20; i += 1) {
      await user.click(pick)
      if (pick.textContent === '✦') break
    }
    expect(pick).toHaveTextContent('✦')
    expect(stored<typeof DEFAULT_ROOM>('memento-room').figureVariants[0]).toBe('auto')
  })

  it('stays quiet when there is nothing to undo', async () => {
    const { user } = setup()
    await user.keyboard('{Meta>}z{/Meta}')
    expect(toastText()).not.toContain('Stepped back')
  })

  it('counts what is on each shelf chip', async () => {
    setup()
    const chip = await screen.findByRole('button', { name: 'Manga archive' })
    expect(chip).toHaveAttribute('aria-pressed', 'false')
    expect(chip.textContent).toMatch(/\d+/)
  })

  it('opens photo mode and asks the room for a picture', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Take a photo' }))
    const tray = screen.getByRole('dialog', { name: 'Photo mode' })
    expect(within(tray).getByText('Photo mode')).toBeInTheDocument()

    await user.click(within(tray).getByRole('button', { name: /Save photo/ }))
    await waitFor(() => expect(toastText()).toContain('still waking up'))

    await user.click(within(tray).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog', { name: 'Photo mode' })).not.toBeInTheDocument()
  })

  it('saves a print of the room when the canvas is there', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Take a photo' }))
    const tray = screen.getByRole('dialog', { name: 'Photo mode' })

    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    document.querySelector('.room-page')!.appendChild(canvas)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (callback) { callback(null) })
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA')
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    await user.click(within(tray).getByRole('button', { name: /Save photo/ }))
    await waitFor(() => expect(toastText()).toContain('Photo saved'))
    expect(download).toHaveBeenCalled()
  })
})

describe('the printed photo', () => {
  it('frames the room and adds a caption strip below it', () => {
    const source = document.createElement('canvas')
    source.width = 640
    source.height = 360
    const out = composePhoto(source, { title: 'The reading room', sub: 'Daylight' })
    expect(out).not.toBeNull()
    expect(out!.width).toBe(640 + Math.round(640 * 0.022) * 2)
    expect(out!.height).toBeGreaterThan(360)
  })

  it('gives up politely when the browser has no 2D canvas', () => {
    const source = document.createElement('canvas')
    source.width = 10
    source.height = 10
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null as never)
    expect(composePhoto(source, { title: 'The room', sub: 'Daylight' })).toBeNull()
    spy.mockRestore()
    expect(composePhoto({ width: 0, height: 0 } as HTMLCanvasElement, { title: 'The room', sub: 'Daylight' })).toBeNull()
  })

  it('names the file after the shelf', () => {
    expect(photoFileName('The reading room')).toBe('memento-the-reading-room.png')
    expect(photoFileName('  ')).toBe('memento-room.png')
  })
})

describe('the little message at the bottom', () => {
  it('gives a fresh message its own full time on screen', () => {
    vi.useFakeTimers()
    try {
      localStorage.setItem('memento-tour', 'done')
      render(<App />)
      const photo = screen.getByRole('button', { name: 'Take a photo' })
      act(() => { fireEvent.click(photo) })
      const save = screen.getByRole('button', { name: 'Save photo' })

      act(() => { fireEvent.click(save) })
      expect(toastText()).toContain('The room is still waking up')

      act(() => { vi.advanceTimersByTime(2000) })
      act(() => { fireEvent.click(save) })
      act(() => { vi.advanceTimersByTime(2000) })
      /* two seconds after the second click: the first timer would have cleared this already */
      expect(document.querySelector('.toast')).toBeTruthy()

      act(() => { vi.advanceTimersByTime(400) })
      expect(document.querySelector('.toast')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

})
