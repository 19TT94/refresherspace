import { useState } from 'react'
import type { ReactNode } from 'react'
import styled from 'styled-components'

interface DismissibleHintProps {
  /** Identifies the hint so its dismissal is remembered across visits. */
  id: string
  children: ReactNode
}

const storageKey = (id: string) => `refresherspace-hint-dismissed:${id}`

export const DismissibleHint = ({ id, children }: DismissibleHintProps) => {
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(storageKey(id)) === 'true',
  )

  if (dismissed) return null

  const dismiss = () => {
    localStorage.setItem(storageKey(id), 'true')
    setDismissed(true)
  }

  return (
    <Hint>
      <span>{children}</span>
      <DismissButton type="button" aria-label="Dismiss hint" onClick={dismiss}>
        ×
      </DismissButton>
    </Hint>
  )
}

const Hint = styled.p`
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.muted};
`

const DismissButton = styled.button`
  padding: 0 0.25rem;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: ${({ theme }) => theme.fontSizes.base};
  line-height: 1;
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.text};
  }
`
