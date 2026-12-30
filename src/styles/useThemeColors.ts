import { createContext, useContext } from 'react'

// Styles
import type { Palette } from './theme'

interface ThemeColorsValue {
  colors: Palette
  setColors: (colors: Palette) => void
}

export const ThemeColorsContext = createContext<ThemeColorsValue | null>(null)

export const useThemeColors = () => {
  const value = useContext(ThemeColorsContext)
  if (!value) {
    throw new Error('useThemeColors must be used inside AppThemeProvider')
  }
  return value
}
