// Flashcard looks, chosen from the settings menu.
import { useSyncExternalStore } from 'react'
import { css } from 'styled-components'

// Utils
import {
  readStoredCardLook,
  subscribeToCardLook,
  writeStoredCardLook,
} from '../storage/local/cardLook'

// Styles
import type { AppTheme } from './theme'

export type CardLookId =
  'light' | 'dark' | 'popBlend' | 'blueprint' | 'editorial'

interface FaceProps {
  $side: 'front' | 'back'
}

interface CardLook {
  label: string
  /** Theme colors swapped inside the card, so markdown and inputs follow. */
  colors: Partial<Record<keyof AppTheme['colors'], string>>
  face?: ReturnType<typeof css<FaceProps>>
  title?: ReturnType<typeof css>
}

export const cardLooks: Record<CardLookId, CardLook> = {
  light: { label: 'Light', colors: {} },

  // Dark study card: ink stock, teal glow.
  dark: {
    label: 'Dark',
    colors: {
      surface: '#1a2332',
      surfaceHover: '#2a3649',
      inputBg: '#111927',
      text: '#eef2f7',
      muted: '#5eead4',
      border: 'rgba(94, 234, 212, 0.28)',
      primarySoft: '#134e4a',
    },
    face: css`
      background: radial-gradient(
        circle at 100% 0%,
        ${({ theme }) => theme.colors.primarySoft} 0%,
        ${({ theme }) => theme.colors.surface} 60%
      );
      box-shadow: 0 12px 32px rgb(17 25 39 / 0.35);
      color-scheme: dark;
    `,
    title: css`
      font-family: ${({ theme }) => theme.fonts.mono};
    `,
  },

  // Bright yellow front, pink back, ink outline, deep soft shadow.
  popBlend: {
    label: 'Pop',
    colors: {
      surface: '#fde68a',
      primarySoft: '#fbcfe8',
      surfaceHover: '#fcd34d',
      inputBg: '#fffbeb',
      muted: '#4b3f2a',
      border: '#1a2332',
    },
    face: css<FaceProps>`
      background: ${({ theme, $side }) =>
        $side === 'back' ? theme.colors.primarySoft : theme.colors.surface};
      border-width: 3px;
      border-radius: 1.25rem;
      /* Room for the shadow. */
      right: 6px;
      bottom: 6px;
      box-shadow:
        0 2px 4px rgb(26 35 50 / 0.12),
        0 10px 20px rgb(26 35 50 / 0.16),
        0 28px 48px rgb(26 35 50 / 0.18);
    `,
    title: css`
      align-self: flex-start;
      padding: ${({ theme }) => `${theme.spacing[1]} ${theme.spacing[3]}`};
      border-radius: ${({ theme }) => theme.radii.full};
      background: ${({ theme }) => theme.colors.surfaceHover};
      border: 2px solid ${({ theme }) => theme.colors.secondary};
      color: ${({ theme }) => theme.colors.secondary};
      transform: rotate(-3deg);
    `,
  },

  // Technical drawing: blue grid, white mono type, dashed inner frame.
  blueprint: {
    label: 'Blueprint',
    colors: {
      surface: '#1e4f8f',
      surfaceHover: '#163d70',
      inputBg: '#163d70',
      text: '#f0f7ff',
      muted: '#bfdbfe',
      border: 'rgba(255, 255, 255, 0.5)',
    },
    face: css`
      background:
        linear-gradient(rgb(255 255 255 / 0.1) 1px, transparent 1px) 0 0 / 100%
          1.5rem,
        linear-gradient(90deg, rgb(255 255 255 / 0.1) 1px, transparent 1px) 0
          0 / 1.5rem 100%,
        ${({ theme }) => theme.colors.surface};
      border-radius: ${({ theme }) => theme.radii.md};
      outline: 1px dashed ${({ theme }) => theme.colors.border};
      outline-offset: -0.6rem;
      font-family: ${({ theme }) => theme.fonts.mono};
      color-scheme: dark;
    `,
    title: css`
      font-family: ${({ theme }) => theme.fonts.mono};
      letter-spacing: 0.2em;
    `,
  },

  // Magazine page: white, teal top bar, large centered serif.
  editorial: {
    label: 'Editorial',
    colors: { surface: '#ffffff', border: 'transparent' },
    face: css`
      background: ${({ theme }) => theme.colors.surface};
      border-top: 6px solid ${({ theme }) => theme.colors.primary};
      border-radius: ${({ theme }) => theme.radii.md};
      text-align: center;

      /* Markdown sets its own size and font, so target the text itself. */
      p {
        font-family: Georgia, 'Times New Roman', serif;
        font-size: ${({ theme }) => theme.fontSizes['2xl']};
      }
    `,
    title: css`
      align-self: center;
      letter-spacing: 0.3em;
      font-weight: ${({ theme }) => theme.fontWeights.medium};
    `,
  },
}

const isCardLookId = (value: string | null): value is CardLookId =>
  value !== null && Object.hasOwn(cardLooks, value)

const readCardLook = (): CardLookId => {
  const stored = readStoredCardLook()
  return isCardLookId(stored) ? stored : 'light'
}

export const setCardLook = (id: CardLookId) => writeStoredCardLook(id)

export const useCardLook = () =>
  useSyncExternalStore(subscribeToCardLook, readCardLook)
