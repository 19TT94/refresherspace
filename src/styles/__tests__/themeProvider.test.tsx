import { act, render, screen } from '@testing-library/react'
import styled from 'styled-components'

// Hooks
import { useThemeColors } from '../useThemeColors'

// Components
import { Markdown } from '../../components/ui/Markdown'
import { Modal } from '../../components/ui/Modal'
import { AppThemeProvider } from '../AppThemeProvider'

// Styles
import type { Palette } from '../theme'

const Swatch = styled.div`
  color: ${({ theme }) => theme.colors.text};
  background: ${({ theme }) => theme.colors.surface};
  border-color: ${({ theme }) => theme.colors.border};
  box-shadow: ${({ theme }) => theme.shadows.card};
`

const Focusable = styled.button`
  &:focus {
    box-shadow: ${({ theme }) => theme.shadows.focus};
  }
`

let setColors: (colors: Palette) => void = () => {}
let activeColors: Palette

const Probe = () => {
  const value = useThemeColors()
  setColors = value.setColors
  activeColors = value.colors
  return null
}

const renderWithProvider = (ui: React.ReactNode) =>
  render(
    <AppThemeProvider>
      <Probe />
      {ui}
    </AppThemeProvider>,
  )

const style = (element: Element) => getComputedStyle(element)

describe('theme provider', () => {
  it('keeps the default palette identical to the shipped colors', () => {
    renderWithProvider(<Swatch data-testid="swatch" />)

    expect(activeColors).toMatchObject({
      background: '#f4f6f9',
      surface: '#ffffff',
      surfaceHover: '#e8edf2',
      primary: '#0d9488',
      primarySoft: '#ccfbf1',
      secondary: '#1a2332',
      tertiary: '#ffffff',
      muted: '#5a6a7a',
      border: 'rgba(26, 35, 50, 0.14)',
      success: '#059669',
      danger: '#e11d48',
      accent: '#0d9488',
      text: '#1a2332',
      inputBg: '#ffffff',
      shadowRgb: '26 35 50',
      overlay: 'rgba(26, 35, 50, 0.5)',
      overlaySoft: 'rgba(26, 35, 50, 0.4)',
      codeText: '#e6edf3',
      codeComment: '#8b9bb4',
      codeKeyword: '#ff7b72',
      codeString: '#a5d6ff',
      codeTitle: '#d2a8ff',
      codeAttr: '#79c0ff',
    })
    expect(style(screen.getByTestId('swatch')).color).toBe('rgb(26, 35, 50)')
  })

  it('restyles a rendered component when the palette changes', () => {
    renderWithProvider(<Swatch data-testid="swatch" />)
    const before = screen.getByTestId('swatch')
    expect(style(before).backgroundColor).toBe('rgb(255, 255, 255)')

    act(() =>
      setColors({ ...activeColors, text: '#ff0000', surface: '#101820' }),
    )

    const after = screen.getByTestId('swatch')
    expect(after).toBe(before)
    expect(style(after).color).toBe('rgb(255, 0, 0)')
    expect(style(after).backgroundColor).toBe('rgb(16, 24, 32)')
  })

  it('derives shadows and the focus ring from the active palette', () => {
    renderWithProvider(
      <>
        <Swatch data-testid="swatch" />
        <Focusable data-testid="button">Go</Focusable>
      </>,
    )
    expect(style(screen.getByTestId('swatch')).boxShadow).toContain(
      'rgba(26, 35, 50',
    )

    act(() =>
      setColors({
        ...activeColors,
        shadowRgb: '1 2 3',
        primary: '#aa0000',
        primarySoft: '#ffeeee',
      }),
    )

    expect(style(screen.getByTestId('swatch')).boxShadow).toContain(
      'rgba(1, 2, 3',
    )
    expect(style(screen.getByTestId('swatch')).boxShadow).not.toContain(
      'rgba(26, 35, 50',
    )
    const buttonClasses = Array.from(screen.getByTestId('button').classList)
    const focusRules = Array.from(document.querySelectorAll('style'))
      .flatMap((tag) => (tag.textContent ?? '').split('}'))
      .filter(
        (rule) =>
          rule.includes(':focus') &&
          buttonClasses.some((name) => rule.includes(`.${name}`)),
      )
      .join('}')
    expect(focusRules).toContain('#aa0000')
    expect(focusRules).toContain('#ffeeee')
  })

  it('applies the palette to markdown code blocks and the modal overlay', () => {
    renderWithProvider(
      <>
        <Markdown>{'```js\nconst x = 1\n```'}</Markdown>
        <Modal open title="Hello" onClose={() => {}}>
          body
        </Modal>
      </>,
    )
    const keyword = () => document.querySelector('.hljs-keyword')!
    const backdrop = () => screen.getByRole('dialog').parentElement!

    expect(style(keyword()).color).toBe('rgb(255, 123, 114)')
    expect(style(backdrop()).backgroundColor).toBe('rgba(26, 35, 50, 0.5)')

    act(() =>
      setColors({
        ...activeColors,
        codeKeyword: '#00ff00',
        overlay: 'rgba(0, 0, 0, 0.7)',
      }),
    )

    expect(style(keyword()).color).toBe('rgb(0, 255, 0)')
    expect(style(backdrop()).backgroundColor).toBe('rgba(0, 0, 0, 0.7)')
  })
})
