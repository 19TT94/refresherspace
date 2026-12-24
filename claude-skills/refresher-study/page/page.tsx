// The study page, built from the app's own components. After changing this file or
// those components, rebuild lib/page.bundle.js: node claude-skills/refresher-study/tools/bundle-page.mjs
/* oxlint-disable react/only-export-components -- entry file, never hot-reloaded */
import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import styled, { ThemeProvider } from 'styled-components'

// Components
import { Button } from '../../../src/components/ui/Button'
import { FlipCard } from '../../../src/components/ui/FlipCard'
import { Markdown } from '../../../src/components/ui/Markdown'

// Styles
import { GlobalStyle } from '../../../src/styles/GlobalStyle'
import { theme } from '../../../src/styles/theme'

interface Grade {
  cardId: string
  verdict: 'pass' | 'fail'
  at: string
  answer?: string
  feedback?: string
}

interface PageData {
  version: number
  deck: { title: string; cards: { id: string; front: string; back: string }[] }
  session: { grades: Grade[] }
  edited: string[]
  current: number | null
  rev: number
  reload: boolean
}

const STORAGE_KEY = 'refresher-study'
const RELOAD_MS = 2500

const data: PageData = JSON.parse(document.getElementById('deck-data')!.textContent!)
const { cards, title } = data.deck
const { grades } = data.session

const latestGrade = (id: string) => grades.findLast((grade) => grade.cardId === id)

// Accuracy counts each card's first attempt, so a retry after an edit does not hide a miss.
const firstVerdicts = new Map<string, Grade['verdict']>()
grades.forEach((grade) => {
  if (!firstVerdicts.has(grade.cardId)) firstVerdicts.set(grade.cardId, grade.verdict)
})
const graded = firstVerdicts.size
const passed = [...firstVerdicts.values()].filter((verdict) => verdict === 'pass').length

const viewOf = (n: number) => {
  const index = n >= 0 && n < cards.length ? n : 0
  return { index, flipped: Boolean(latestGrade(cards[index].id)) }
}

// Claude drives: each rebuild (new rev) moves to `current`, or the first ungraded
// card. Manual flips and arrow moves survive the auto-reload.
const initialView = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')
    if (saved?.rev === data.rev && saved.index < cards.length) {
      return { index: saved.index as number, flipped: saved.flipped as boolean }
    }
  } catch {
    // Storage can be blocked in a sandboxed frame; the page works without it.
  }
  if (data.current) return viewOf(data.current - 1)
  return viewOf(cards.findIndex((card) => !latestGrade(card.id)))
}

const StudyPage = () => {
  const [{ index, flipped }, setView] = useState(initialView)
  const [downloaded, setDownloaded] = useState<string | null>(null)
  const card = cards[index]
  const grade = latestGrade(card.id)

  const toggle = useCallback(
    () => setView((view) => ({ ...view, flipped: !view.flipped })),
    [],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ' ') {
        event.preventDefault()
        toggle()
      } else if (event.key === 'ArrowRight' && index < cards.length - 1) {
        setView(viewOf(index + 1))
      } else if (event.key === 'ArrowLeft' && index > 0) {
        setView(viewOf(index - 1))
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [index, toggle])

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ rev: data.rev, index, flipped }))
    } catch {
      // See initialView.
    }
  }, [index, flipped])

  useEffect(() => {
    if (!data.reload) return
    const timer = setTimeout(() => location.reload(), RELOAD_MS)
    return () => clearTimeout(timer)
  }, [])

  const download = () => {
    const name = `${(title || 'deck').replace(/[^\w.-]+/g, '-')}-session.json`
    const out = { version: data.version, deck: data.deck, session: { grades } }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setDownloaded(name)
  }

  const status = [
    `Page updated ${new Date(data.rev).toLocaleTimeString()}`,
    `${graded} of ${cards.length} graded`,
    graded && `${Math.round((100 * passed) / graded)}% right first try (${passed} of ${graded})`,
    !grade && 'waiting for your answer',
    downloaded && `Session complete, downloaded ${downloaded}`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Main>
      <Session aria-live="polite">
        <Bar>
          <div>
            <Title>{title}</Title>
            <Progress>
              Card {index + 1} of {cards.length}
            </Progress>
          </div>
          <Hint>Space flips the card · ← → move</Hint>
        </Bar>

        <CardWrap>
          {data.edited.includes(card.id) && <Badge>Edited</Badge>}
          <FlipCard
            key={card.id}
            flipped={flipped}
            onToggle={toggle}
            interactive={false}
            front={<Markdown emptyLabel="Front is empty">{card.front}</Markdown>}
            back={<Markdown emptyLabel="Back is empty">{card.back}</Markdown>}
          />
        </CardWrap>

        {flipped && grade && (
          <Panel>
            <PanelTitle>Agent check</PanelTitle>
            {grade.answer && (
              <Answer>
                <span>Your answer</span>
                {grade.answer}
              </Answer>
            )}
            <Feedback>
              <Verdict $pass={grade.verdict === 'pass'}>
                {grade.verdict === 'pass' ? 'Correct' : 'Incorrect'}
              </Verdict>
              {grade.feedback && <span>{grade.feedback}</span>}
            </Feedback>
          </Panel>
        )}

        {graded === cards.length && (
          <Finish variant="primary" onClick={download}>
            {downloaded ? 'Download again' : 'Finish and download'}
          </Finish>
        )}
        <Status>{status}</Status>
      </Session>
    </Main>
  )
}

// Style Overrides
const Main = styled.main`
  max-width: 56rem;
  margin: 0 auto;
  padding: ${({ theme }) => `${theme.spacing[6]} ${theme.spacing[4]} ${theme.spacing[12]}`};
`

const Session = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadows.sm};
`

const Bar = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[3]};
`

const Title = styled.h1`
  margin: 0 0 ${({ theme }) => theme.spacing[1]};
  font-size: ${({ theme }) => theme.fontSizes['2xl']};
  letter-spacing: -0.03em;
`

const Progress = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  color: ${({ theme }) => theme.colors.muted};
`

const Hint = styled.span`
  font-size: ${({ theme }) => theme.fontSizes.xs};
  color: ${({ theme }) => theme.colors.muted};
`

const CardWrap = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
`

const Badge = styled.span`
  position: absolute;
  top: ${({ theme }) => theme.spacing[2]};
  right: ${({ theme }) => theme.spacing[2]};
  z-index: 1;
  padding: 2px 8px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.primarySoft};
  color: ${({ theme }) => theme.colors.primary};
  font-size: ${({ theme }) => theme.fontSizes.xs};
  font-weight: ${({ theme }) => theme.fontWeights.medium};
`

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => `${theme.spacing[3]} ${theme.spacing[4]}`};
  border-radius: ${({ theme }) => theme.radii.lg};
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.background};
`

const PanelTitle = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.xs};
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.muted};
`

const Answer = styled.blockquote`
  margin: 0;
  display: flex;
  flex-direction: column;
  padding: ${({ theme }) => `${theme.spacing[1]} ${theme.spacing[3]}`};
  border-left: 3px solid ${({ theme }) => theme.colors.border};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  white-space: pre-wrap;
  overflow-wrap: anywhere;

  span {
    font-size: ${({ theme }) => theme.fontSizes.xs};
    color: ${({ theme }) => theme.colors.muted};
  }
`

const Feedback = styled.p`
  margin: 0;
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`

const Verdict = styled.strong<{ $pass: boolean }>`
  color: ${({ theme, $pass }) => ($pass ? theme.colors.success : theme.colors.danger)};
`

const Finish = styled(Button)`
  align-self: center;
`

const Status = styled.div`
  text-align: center;
  font-size: ${({ theme }) => theme.fontSizes.xs};
  color: ${({ theme }) => theme.colors.muted};
`

createRoot(document.getElementById('root')!).render(
  <ThemeProvider theme={theme}>
    <GlobalStyle />
    {cards.length ? <StudyPage /> : <p>This deck has no cards.</p>}
  </ThemeProvider>,
)
