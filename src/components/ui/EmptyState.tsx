import styled from 'styled-components'

import { Card } from './Card'

// Centered message with an optional action, for lists or sessions with nothing in them.
export const EmptyState = styled(Card)`
  padding: ${({ theme }) => theme.spacing[8]} ${({ theme }) => theme.spacing[5]};
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
  text-align: center;
  color: ${({ theme }) => theme.colors.muted};
`
