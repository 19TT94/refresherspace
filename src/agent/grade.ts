import { chatWithOllama } from '../lib/ollamaChat'

export interface GradeRequest {
  front: string
  back: string
  answer: string
}

export interface GradeResult {
  pass: boolean
  feedback: string
}

const GRADER_PROMPT =
  'You grade a learner\'s answer to a flashcard. The card back is the ground truth. Be lenient on wording and strict on substance: pass only if the answer says the same thing as the back. Reply with only JSON: {"pass": boolean, "feedback": string}, where feedback is one short sentence.'

const parseGrade = (reply: string): GradeResult => {
  const match = reply.match(/\{[\s\S]*\}/)
  if (match) {
    try {
      const parsed: unknown = JSON.parse(match[0])
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'pass' in parsed &&
        typeof parsed.pass === 'boolean' &&
        'feedback' in parsed &&
        typeof parsed.feedback === 'string'
      ) {
        return { pass: parsed.pass, feedback: parsed.feedback }
      }
    } catch {
      // Fall through to the unreadable-reply error.
    }
  }
  throw new Error('The agent returned a grade that could not be read.')
}

// One-shot and read-only: takes card text in, returns a verdict. It has no
// access to the deck store (see AGENTS.md, "Propose, don't silent-write decks").
export const gradeAnswer = async (
  { front, back, answer }: GradeRequest,
  signal?: AbortSignal,
): Promise<GradeResult> => {
  const reply = await chatWithOllama(
    [
      {
        role: 'user',
        content: `Front: ${front}\nBack (ground truth): ${back}\nLearner's answer: ${answer}`,
      },
    ],
    signal,
    GRADER_PROMPT,
  )
  return parseGrade(reply)
}
