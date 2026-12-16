import { chatWithOllama } from '../lib/ollamaChat'

export interface HintRequest {
  front: string
  back: string
  question: string
}

const HINT_PROMPT =
  "You help a learner who is practicing a flashcard. You are given the card front, the card back (the expected answer) and the learner's question. The back is for your eyes only: use it to steer the learner toward the right idea, correct a wrong assumption or point at the relevant concept, but never quote it, restate it or give the answer away, even if asked directly. Reply in one or two short sentences."

// One-shot and read-only: it sees the card but has no access to the deck store.
// The back is context for better hints; the prompt forbids revealing it, which
// a model can only be asked to honor, not be prevented from breaking.
export const askHint = async (
  { front, back, question }: HintRequest,
  signal?: AbortSignal,
): Promise<string> =>
  chatWithOllama(
    [
      {
        role: 'user',
        content: `Card front: ${front}\nCard back (do not reveal): ${back}\nLearner's question: ${question}`,
      },
    ],
    signal,
    HINT_PROMPT,
  )
