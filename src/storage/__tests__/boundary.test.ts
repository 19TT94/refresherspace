// Only the storage adapter may touch the stored data keys; everything else
// goes through the storage interface.
const sources = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const DATA_KEYS = /\b(STORAGE_KEY|ATTEMPT_LOG_KEY|NOTE_LOG_KEY)\b/

describe('storage boundary', () => {
  it('keeps the stored data keys inside src/storage and src/types', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => !/\/(storage|types|test)\//.test(path))
      .filter(([path]) => !path.includes('__tests__'))
      .filter(([, source]) => DATA_KEYS.test(source))
      .map(([path]) => path)

    expect(offenders).toEqual([])
  })
})
