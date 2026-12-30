import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import { BackendProvider } from './storage/BackendProvider'
import { createSupabaseBackend } from './storage/supabase/supabaseBackend'
import { AppThemeProvider } from './styles/AppThemeProvider'
import { GlobalStyle } from './styles/GlobalStyle'

// Undefined without Supabase keys, which keeps the app on browser storage.
const backend = createSupabaseBackend()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppThemeProvider>
      <GlobalStyle />
      <BackendProvider backend={backend}>
        <App />
      </BackendProvider>
    </AppThemeProvider>
  </StrictMode>,
)
