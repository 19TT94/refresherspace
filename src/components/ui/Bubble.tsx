import styled from 'styled-components'

// A chat-style message bubble. Size it from the outside, e.g. styled(Bubble).
export const Bubble = styled.div<{
  $tone?: 'accent' | 'neutral'
  $error?: boolean
  $pending?: boolean
}>`
  padding: ${({ theme }) => `${theme.spacing[2]} ${theme.spacing[3]}`};
  border-radius: ${({ theme }) => theme.radii.lg};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  font-style: ${({ $pending }) => ($pending ? 'italic' : 'normal')};
  color: ${({ theme, $error, $pending }) =>
    $error
      ? theme.colors.danger
      : $pending
        ? theme.colors.muted
        : theme.colors.text};
  background: ${({ theme, $tone = 'neutral' }) =>
    $tone === 'accent' ? theme.colors.primarySoft : theme.colors.surfaceHover};
  border: ${({ theme, $error }) =>
    $error ? `1px solid ${theme.colors.danger}` : '1px solid transparent'};
`
