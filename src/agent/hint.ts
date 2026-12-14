import { chatWithOllama } from '../lib/ollamaChat'

export interface HintRequest {
  front: string
  question: string
}

const HINT_PROMPT =
  'You help a learner who is practicing a flashcard. You only see the front of the card, never the back. Answer their clarifying question or give a hint in one or two short sentences. Do not state the full answer to the card.'

// One-shot and read-only. The card back is deliberately not an input, so a
// hint can never leak it, and there is no access to the deck store.
export const askHint = async (
  { front, question }: HintRequest,
  signal?: AbortSignal,
): Promise<string> =>
  chatWithOllama(
    [
      {
        role: 'user',
        content: `Card front: ${front}\nLearner's question: ${question}`,
      },
    ],
    signal,
    HINT_PROMPT,
  )
