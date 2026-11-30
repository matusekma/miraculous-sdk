import { act, fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import FireplaceGame from './FireplaceGame'

describe('FireplaceGame', () => {
  it('allows each ember zone to be suppressed with keyboard-accessible controls', () => {
    vi.useFakeTimers()
    const onComplete = vi.fn()
    render(<FireplaceGame onComplete={onComplete} reducedMotion={false} />)

    for (const zone of ['Left grate', 'Centre grate', 'Right grate']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${zone}`) }))
      const nozzle = screen.getByRole('button', { name: new RegExp(`Hold to suppress ${zone}`) })
      fireEvent.keyDown(nozzle, { key: ' ' })
      act(() => vi.advanceTimersByTime(1000))
      fireEvent.keyUp(nozzle, { key: ' ' })
    }

    expect(onComplete).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})
