import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { vi } from 'vitest'

import CardEditor from '../CardEditor'

import { theme } from '../../styles/theme'
import type { Flashcard } from '../../types/deck'

const card: Flashcard = {
  id: 'card-1',
  front: 'Capital of France?',
  back: 'Paris',
  frontPlain: 'Capital of France?',
  backPlain: 'Paris',
}

const renderEditor = (
  props: Partial<Parameters<typeof CardEditor>[0]> = {},
) => {
  const handlers = {
    onChange: vi.fn(),
    onRemove: vi.fn(),
    onPreviousCard: vi.fn(),
    onNextCard: vi.fn(),
  }
  render(
    <ThemeProvider theme={theme}>
      <CardEditor card={card} index={0} total={2} {...handlers} {...props} />
    </ThemeProvider>,
  )
  return handlers
}

const startEditing = () =>
  userEvent.click(screen.getByRole('button', { name: 'Edit' }))

describe('CardEditor', () => {
  it('moves between cards with Previous and Next, disabled at the ends', async () => {
    const first = renderEditor({ index: 0, total: 2 })
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(first.onNextCard).toHaveBeenCalledTimes(1)
  })

  it('starts in preview and swaps both faces to textareas on Edit', async () => {
    renderEditor()
    expect(screen.queryByLabelText(/front markdown/i)).not.toBeInTheDocument()
    expect(screen.getByText('Capital of France?')).toBeInTheDocument()

    await startEditing()

    expect(screen.getByLabelText('Card 1 front markdown')).toHaveValue(
      'Capital of France?',
    )
    expect(screen.getByLabelText('Card 1 back markdown')).toHaveValue('Paris')
  })

  it('reports typed text as a patch for that side', async () => {
    const { onChange } = renderEditor()
    await startEditing()

    await userEvent.type(screen.getByLabelText('Card 1 front markdown'), '!')

    expect(onChange).toHaveBeenLastCalledWith({ front: 'Capital of France?!' })
  })

  it('lets you edit the back after flipping and keeps the hidden side unfocusable', async () => {
    renderEditor()
    await startEditing()
    expect(screen.getByLabelText('Card 1 back markdown')).toHaveAttribute(
      'tabindex',
      '-1',
    )

    await userEvent.click(screen.getByRole('button', { name: 'Flip' }))

    expect(screen.getByLabelText('Card 1 back markdown')).toHaveAttribute(
      'tabindex',
      '0',
    )
    expect(screen.getByLabelText('Card 1 front markdown')).toHaveAttribute(
      'tabindex',
      '-1',
    )
    expect(
      screen.getByRole('textbox', { name: 'Card 1 back markdown' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('textbox', { name: 'Card 1 front markdown' }),
    ).not.toBeInTheDocument()
  })

  it('asks before removing and only removes after confirming', async () => {
    const { onRemove } = renderEditor()

    await userEvent.click(screen.getByRole('button', { name: 'Remove card 1' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(onRemove).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Remove card' }))
    expect(onRemove).toHaveBeenCalledTimes(1)
  })

  it('flips the card when it is clicked in preview', async () => {
    renderEditor()

    await userEvent.click(
      screen.getByRole('button', { name: /showing front/i }),
    )

    expect(
      screen.getByRole('button', { name: /showing back/i }),
    ).toBeInTheDocument()
  })
})
