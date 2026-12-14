import { useCallback, useEffect, useRef, useState } from 'react'

type RecognitionResult = ArrayLike<{ transcript: string }> & {
  isFinal: boolean
}

interface RecognitionResultEvent {
  resultIndex: number
  results: ArrayLike<RecognitionResult>
}

interface RecognitionErrorEvent {
  error: string
}

interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type RecognitionConstructor = new () => Recognition

const getConstructor = (): RecognitionConstructor | undefined => {
  const scope = globalThis as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition
}

export const DICTATION_NOTICE_KEY = 'refresherspace-dictation-notice-accepted'

export const hasAcceptedDictationNotice = () =>
  localStorage.getItem(DICTATION_NOTICE_KEY) === 'true'

export const acceptDictationNotice = () =>
  localStorage.setItem(DICTATION_NOTICE_KEY, 'true')

const describeError = (code: string) => {
  if (code === 'not-allowed' || code === 'service-not-allowed') {
    return 'Microphone access was denied.'
  }
  if (code === 'no-speech') {
    return 'No speech heard. Check your microphone and try again.'
  }
  return 'Dictation failed. Try again or type your answer.'
}

// Browser dictation (Web Speech API). It only reports text; the caller decides
// what to do with it, so a transcript is never submitted on its own.
export const useSpeechRecognition = (onTranscript: (text: string) => void) => {
  const supported = getConstructor() !== undefined
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [interim, setInterim] = useState('')
  const recognition = useRef<Recognition | null>(null)
  const latest = useRef(onTranscript)

  useEffect(() => {
    latest.current = onTranscript
  }, [onTranscript])

  useEffect(() => () => recognition.current?.stop(), [])

  const start = useCallback(() => {
    const Recognizer = getConstructor()
    if (!Recognizer) return
    const next = new Recognizer()
    next.lang = navigator.language
    next.continuous = true
    next.interimResults = true
    next.onresult = (event) => {
      const finished: string[] = []
      let pending = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        if (result.isFinal) finished.push(result[0].transcript)
        else pending += result[0].transcript
      }
      const text = finished.join(' ').trim()
      if (text) latest.current(text)
      setInterim(pending.trim())
    }
    next.onerror = (event) => setError(describeError(event.error))
    next.onend = () => {
      setListening(false)
      setInterim('')
    }
    recognition.current = next
    setError(null)
    setListening(true)
    next.start()
  }, [])

  const stop = useCallback(() => recognition.current?.stop(), [])

  return { supported, listening, interim, error, start, stop }
}
