import styled from 'styled-components'

// A short line for page-level loading and failure states. Failures use
// role="alert" so they are announced.
export const StatusMessage = styled.p.attrs<{ $tone?: 'muted' | 'danger' }>(
  ({ $tone }) => ($tone === 'danger' ? { role: 'alert' } : { role: 'status' }),
)<{ $tone?: 'muted' | 'danger' }>`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme, $tone }) =>
    $tone === 'danger' ? theme.colors.danger : theme.colors.muted};
`
