import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncData<T> {
  data: T | undefined
  loading: boolean
  /** True when the last load failed; the real error is logged. */
  failed: boolean
  reload: () => void
}

// Runs `load` on mount and whenever `key` changes. A newer load wins over an
// older one that is still in flight.
export const useAsyncData = <T>(
  load: () => Promise<T>,
  key: string,
): AsyncData<T> => {
  const [state, setState] = useState<{
    data: T | undefined
    loading: boolean
    failed: boolean
  }>({ data: undefined, loading: true, failed: false })
  const [version, setVersion] = useState(0)
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let current = true
    setState((previous) => ({ ...previous, loading: true, failed: false }))
    loadRef.current().then(
      (data) => {
        if (current) setState({ data, loading: false, failed: false })
      },
      (error: unknown) => {
        console.error(error)
        if (current) setState({ data: undefined, loading: false, failed: true })
      },
    )
    return () => {
      current = false
    }
  }, [key, version])

  const reload = useCallback(() => setVersion((value) => value + 1), [])

  return { ...state, reload }
}
