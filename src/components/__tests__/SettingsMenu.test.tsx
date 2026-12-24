import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'

import SettingsMenu from '../SettingsMenu'
import { FlipCard } from '../ui/FlipCard'

import { theme } from '../../styles/theme'

const renderMenu = () =>
  render(
    <ThemeProvider theme={theme}>
      <SettingsMenu />
      <FlipCard flipped={false} onToggle={() => {}} front="Q" back="A" />
    </ThemeProvider>,
  )

const openMenu = () =>
  userEvent.click(screen.getByRole('button', { name: 'Settings' }))

describe('SettingsMenu', () => {
  beforeEach(() => localStorage.clear())

  it('opens a menu of the five looks with Light selected by default', async () => {
    renderMenu()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    await openMenu()

    for (const name of ['Light', 'Dark', 'Pop', 'Blueprint', 'Editorial']) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument()
    }
    expect(screen.getAllByRole('radio')).toHaveLength(5)
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked()
  })

  it('restyles the flashcard as soon as a look is chosen', async () => {
    renderMenu()
    const titleColor = () => getComputedStyle(screen.getByText('Front')).color
    const before = titleColor()

    await openMenu()
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))

    expect(titleColor()).not.toBe(before)
  })

  it('keeps the chosen look selected after a reload', async () => {
    const { unmount } = renderMenu()
    await openMenu()
    await userEvent.click(screen.getByRole('radio', { name: 'Blueprint' }))
    unmount()

    renderMenu()
    await openMenu()

    expect(screen.getByRole('radio', { name: 'Blueprint' })).toBeChecked()
  })

  it('closes on Escape or a click outside', async () => {
    renderMenu()

    await openMenu()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    await openMenu()
    await userEvent.click(document.body)
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })
})
