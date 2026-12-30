import { useMemo, useState, type ReactNode } from 'react'
import { ThemeProvider } from 'styled-components'

// Hooks
import { ThemeColorsContext } from './useThemeColors'

// Styles
import { buildTheme, defaultColors, type Palette } from './theme'

export const AppThemeProvider = ({ children }: { children: ReactNode }) => {
  const [colors, setColors] = useState<Palette>(defaultColors)
  const theme = useMemo(() => buildTheme(colors), [colors])
  const value = useMemo(() => ({ colors, setColors }), [colors])

  return (
    <ThemeColorsContext.Provider value={value}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </ThemeColorsContext.Provider>
  )
}
