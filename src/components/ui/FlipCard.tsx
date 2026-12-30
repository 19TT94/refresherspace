import type { ReactNode } from 'react'
import styled, { ThemeProvider, useTheme } from 'styled-components'
import type { DefaultTheme } from 'styled-components'

// Styles
import { cardLooks, useCardLook } from '../../styles/cardLooks'
import type { CardLookId } from '../../styles/cardLooks'

interface FlipCardProps {
  front: ReactNode
  back: ReactNode
  flipped: boolean
  onToggle: () => void
  /** When false the faces render without the click-to-flip button, so they can hold inputs. */
  interactive?: boolean
}

export const FlipCard = ({
  front,
  back,
  flipped,
  onToggle,
  interactive = true,
}: FlipCardProps) => {
  const look = useCardLook()
  const base = useTheme()
  // Look colors are plain strings; the base theme types them as literals.
  const lookTheme = {
    ...base,
    colors: { ...base.colors, ...cardLooks[look].colors },
  } as DefaultTheme

  const faces = (
    <Flipper $flipped={flipped}>
      <Face $side="front" $look={look} aria-hidden={flipped}>
        <FaceTitle $look={look}>Front</FaceTitle>
        <FaceBody>{front}</FaceBody>
      </Face>
      <Face $side="back" $look={look} aria-hidden={!flipped}>
        <FaceTitle $look={look}>Back</FaceTitle>
        <FaceBody>{back}</FaceBody>
      </Face>
    </Flipper>
  )

  return (
    <ThemeProvider theme={lookTheme}>
      <Scene>
        {interactive ? (
          <FlipButton
            type="button"
            onClick={onToggle}
            aria-pressed={flipped}
            aria-label={
              flipped
                ? 'Showing back. Click to show front'
                : 'Showing front. Click to show back'
            }
          >
            {faces}
          </FlipButton>
        ) : (
          <StaticFaces>{faces}</StaticFaces>
        )}
      </Scene>
    </ThemeProvider>
  )
}

const Scene = styled.div`
  flex: 1;
  min-height: 18rem;
  perspective: 1200px;
  display: flex;
  flex-direction: column;
`

const FlipButton = styled.button`
  flex: 1;
  min-height: 0;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
  display: flex;
  flex-direction: column;

  &:focus-visible {
    border-radius: ${({ theme }) => theme.radii.xl};
    box-shadow: ${({ theme }) => theme.shadows.focus};
  }
`

const StaticFaces = styled.div`
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
`

const Flipper = styled.div<{ $flipped: boolean }>`
  position: relative;
  flex: 1;
  width: 100%;
  min-height: 16rem;
  transform-style: preserve-3d;
  transition: transform 0.55s ease;
  transform: ${({ $flipped }) =>
    $flipped ? 'rotateY(180deg)' : 'rotateY(0deg)'};

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

const Face = styled.div<{ $side: 'front' | 'back'; $look: CardLookId }>`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.xl};
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: linear-gradient(
    160deg,
    ${({ theme }) => theme.colors.surface} 0%,
    ${({ theme }) => theme.colors.primarySoft} 140%
  );
  box-shadow: ${({ theme }) => theme.shadows.card};
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  transform: ${({ $side }) =>
    $side === 'back' ? 'rotateY(180deg)' : 'rotateY(0deg)'};
  overflow: hidden;
  ${({ $look }) => cardLooks[$look].face}
`

const FaceTitle = styled.span<{ $look: CardLookId }>`
  flex-shrink: 0;
  font-size: ${({ theme }) => theme.fontSizes.xs};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.muted};
  ${({ $look }) => cardLooks[$look].title}
`

const FaceBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
`
