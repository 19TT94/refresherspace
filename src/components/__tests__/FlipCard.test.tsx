import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ThemeProvider } from 'styled-components'

import { FlipCard } from '../ui/FlipCard'

import { theme } from '../../styles/theme'

const Harness = () => {
  const [flipped, setFlipped] = useState(false)
  return (
    <ThemeProvider theme={theme}>
      <FlipCard
        flipped={flipped}
        onToggle={() => setFlipped((value) => !value)}
        front="Capital of France?"
        back="Paris"
      />
    </ThemeProvider>
  )
}

describe('FlipCard', () => {
  it('shows the front first and the back after clicking', async () => {
    render(<Harness />)
    const card = screen.getByRole('button', { name: /showing front/i })
    expect(card).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.getByText('Capital of France?').closest('[aria-hidden]'),
    ).toHaveAttribute('aria-hidden', 'false')

    await userEvent.click(card)

    expect(
      screen.getByRole('button', { name: /showing back/i }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Paris').closest('[aria-hidden]')).toHaveAttribute(
      'aria-hidden',
      'false',
    )
  })
})
