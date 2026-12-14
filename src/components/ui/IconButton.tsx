import styled from 'styled-components'

import { Button } from './Button'

// Square, icon-only button. Pass an `aria-label` so it has an accessible name.
export const IconButton = styled(Button)<{ $danger?: boolean }>`
  min-height: 2.25rem;
  width: 2.25rem;
  padding: 0;

  ${({ $danger, theme }) =>
    $danger &&
    `
    &:hover:not(:disabled) {
      color: ${theme.colors.danger};
      background-color: ${theme.colors.surfaceHover};
    }
  `}
`
