import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from 'styled-components'

import App from './App'
import { BackendProvider } from './storage/BackendProvider'
import { createSupabaseBackend } from './storage/supabase/supabaseBackend'
import { GlobalStyle } from './styles/GlobalStyle'
import { theme } from './styles/theme'

// Undefined without Supabase keys, which keeps the app on browser storage.
const backend = createSupabaseBackend()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <GlobalStyle />
      <BackendProvider backend={backend}>
        <App />
      </BackendProvider>
    </ThemeProvider>
  </StrictMode>,
)
