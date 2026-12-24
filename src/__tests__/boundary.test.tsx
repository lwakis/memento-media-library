import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RoomBoundary } from '../components/RoomBoundary'
import { RoomLoading } from '../components/RoomLoading'

function Boom(): never {
  throw new Error('the chunk never arrived')
}

describe('the room boundary', () => {
  afterEach(() => vi.restoreAllMocks())

  it('keeps the archive standing when the room fails to load', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(
      <RoomBoundary>
        <Boom />
      </RoomBoundary>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('The room didn’t load.')
    expect(screen.getByText(/The flat shelves work without it/)).toBeInTheDocument()
    expect(warn).toHaveBeenCalled()
  })

  it('offers a way back', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const reload = vi.fn()
    const user = userEvent.setup()
    vi.stubGlobal('location', { reload })
    render(
      <RoomBoundary>
        <Boom />
      </RoomBoundary>,
    )
    await user.click(screen.getByRole('button', { name: /Try again/ }))
    expect(reload).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('steps out of the way when the room arrives', () => {
    render(
      <RoomBoundary>
        <p>the room</p>
      </RoomBoundary>,
    )
    expect(screen.getByText('the room')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('the room placeholder', () => {
  it('stands in with a shelf-shaped shimmer and a quiet label', () => {
    render(<RoomLoading />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Opening the room…')
    expect(status.querySelectorAll('.room-loading-case .rl-row')).toHaveLength(4)
    expect(status.querySelectorAll('.rl-row i')).toHaveLength(96)
  })
})
