import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AmbiencePlayer } from '../components/AmbiencePlayer'

const stubAudio = () => {
  const param = () => ({
    value: 0,
    setTargetAtTime(value: number) {
      this.value = value
    },
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
  })
  const node = () => ({ connect() {}, disconnect() {} })
  vi.stubGlobal(
    'AudioContext',
    class {
      sampleRate = 8000
      currentTime = 0
      state = 'running'
      destination = node()
      createBuffer(_channels: number, length: number) {
        return { getChannelData: () => new Float32Array(length) }
      }
      createBufferSource() {
        return { ...node(), buffer: null, loop: false, start() {}, stop() {} }
      }
      createBiquadFilter() {
        return { ...node(), type: '', frequency: param(), Q: param() }
      }
      createGain() {
        return { ...node(), gain: param() }
      }
      createOscillator() {
        return { ...node(), type: '', frequency: param(), start() {}, stop() {} }
      }
      async resume() {}
      async close() {}
    },
  )
}

describe('the ambience player', () => {
  beforeEach(() => {
    stubAudio()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    render(<AmbiencePlayer />)
    await user.click(screen.getByRole('button', { name: 'Ambient sound' }))
    return document.querySelector('.ambience-pop') as HTMLElement
  }

  it('still opens at sixty percent when the browser refuses to read the saved volume', async () => {
    const original = Storage.prototype.getItem
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string) {
      if (key === 'memento-ambience-volume') throw new Error('blocked')
      return original.call(this, key)
    })
    const user = userEvent.setup()
    render(<AmbiencePlayer />)
    await user.click(screen.getByRole('button', { name: 'Ambient sound' }))
    expect(screen.getByText('60%')).toBeInTheDocument()
  })

  it('falls back to sixty percent when the saved volume is not a number', async () => {
    localStorage.setItem('memento-ambience-volume', 'loud')
    const user = userEvent.setup()
    render(<AmbiencePlayer />)
    await user.click(screen.getByRole('button', { name: 'Ambient sound' }))
    expect(screen.getByText('60%')).toBeInTheDocument()
  })

  it('starts quiet and offers five soundscapes', async () => {
    const user = userEvent.setup()
    const pop = await open(user)
    expect(within(pop).getAllByRole('button')).toHaveLength(6)
    expect(within(pop).getByText('Fireplace')).toBeInTheDocument()
    expect(within(pop).getByText('Forest')).toBeInTheDocument()
    expect(document.querySelector('.ambience-btn')).not.toHaveClass('on')
  })

  it('starts a soundscape, keeps the choice and remembers it', async () => {
    const user = userEvent.setup()
    const pop = await open(user)
    await user.click(within(pop).getByRole('button', { name: /Rain/ }))
    expect(within(pop).getByRole('button', { name: /Rain/ })).toHaveAttribute('aria-pressed', 'true')
    expect(document.querySelector('.ambience-btn')).toHaveClass('on')
    expect(document.querySelector('.ambience-dot')).toHaveClass('on')
    expect(localStorage.getItem('memento-ambience')).toBe('rain')
  })

  it('changes the volume and keeps it for next time', async () => {
    const user = userEvent.setup()
    const pop = await open(user)
    const slider = within(pop).getByLabelText('Ambient volume')
    fireEvent.change(slider, { target: { value: '0.35' } })
    expect(within(pop).getByText('35%')).toBeInTheDocument()
    expect(localStorage.getItem('memento-ambience-volume')).toBe('0.35')
  })

  it('returns to silence', async () => {
    const user = userEvent.setup()
    const pop = await open(user)
    await user.click(within(pop).getByRole('button', { name: /Rain/ }))
    await user.click(within(pop).getByRole('button', { name: /Quiet/ }))
    expect(document.querySelector('.ambience-btn')).not.toHaveClass('on')
    expect(localStorage.getItem('memento-ambience')).toBe('off')
  })

  it('resumes a remembered soundscape when the player is tapped', async () => {
    localStorage.setItem('memento-ambience', 'cafe')
    const user = userEvent.setup()
    render(<AmbiencePlayer />)
    expect(document.querySelector('.ambience-dot')).not.toHaveClass('on')
    await user.click(screen.getByRole('button', { name: 'Ambient sound' }))
    await waitFor(() => expect(document.querySelector('.ambience-dot')).toHaveClass('on'))
  })

  it('says when the browser has no Web Audio', async () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)
    const user = userEvent.setup()
    const pop = await open(user)
    expect(within(pop).getByText(/no Web Audio/)).toBeInTheDocument()
    await user.click(within(pop).getByRole('button', { name: /Rain/ }))
    expect(within(pop).getByRole('button', { name: /Rain/ })).toHaveAttribute('aria-pressed', 'true')
    expect(document.querySelector('.ambience-dot')).not.toHaveClass('on')
  })

  it('starts with Quiet and the default volume when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('private browsing')
    })
    const user = userEvent.setup()
    const pop = await open(user)
    expect(within(pop).getByRole('button', { name: /Quiet/ })).toHaveAttribute('aria-pressed', 'true')
    expect(within(pop).getByText('60%')).toBeInTheDocument()
  })

  it('still plays and changes volume when storage refuses writes', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('private browsing')
    })
    const user = userEvent.setup()
    const pop = await open(user)
    await user.click(within(pop).getByRole('button', { name: /Rain/ }))
    expect(within(pop).getByRole('button', { name: /Rain/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.change(within(pop).getByLabelText('Ambient volume'), { target: { value: '0.2' } })
    expect(within(pop).getByText('20%')).toBeInTheDocument()
  })

  it('closes the popover again', async () => {
    const user = userEvent.setup()
    await open(user)
    await user.click(screen.getByRole('button', { name: 'Close ambient sound' }))
    await waitFor(() => expect(document.querySelector('.ambience-pop')).not.toBeInTheDocument())
  })

  it('closes on Escape and on a click outside', async () => {
    const user = userEvent.setup()
    render(<AmbiencePlayer />)
    await user.click(screen.getByRole('button', { name: 'Ambient sound' }))
    expect(document.querySelector('.ambience-pop')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.querySelector('.ambience-pop')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Ambient sound' }))
    expect(document.querySelector('.ambience-pop')).toBeInTheDocument()
    fireEvent.pointerDown(document.body)
    await waitFor(() => expect(document.querySelector('.ambience-pop')).not.toBeInTheDocument())
  })
})
