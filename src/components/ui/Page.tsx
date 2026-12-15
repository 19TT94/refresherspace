import styled from 'styled-components'

// Standard single-column page: 48rem wide, full height, stacked sections.
export const Page = styled.div`
  min-height: 100dvh;
  max-width: 48rem;
  margin: 0 auto;
  padding: ${({ theme }) =>
    `${theme.spacing[6]} ${theme.spacing[4]} ${theme.spacing[6]}`};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`

// Page heading block: back link, title row and any actions.
export const PageHeader = styled.header`
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
`
