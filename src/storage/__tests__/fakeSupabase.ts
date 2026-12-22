import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, unknown>
type Filter = (row: Row) => boolean

// Postgres writes a timestamptz back with an offset, not the `Z` it was sent.
const asReturned = (row: Row): Row =>
  typeof row.at === 'string'
    ? { ...row, at: row.at.replace(/(\.000)?Z$/, '+00:00') }
    : row

// An in-memory stand-in for the slice of supabase-js the adapter uses: rows
// are scoped to one signed-in user (as row-level security would do), and a
// call can be made to fail.
export const createFakeSupabase = (userId = 'user-1') => {
  const tables: Record<string, Row[]> = {
    collections: [],
    decks: [],
    attempts: [],
    notes: [],
  }
  let nextError: string | null = null
  let identity = 0

  class Query {
    private op: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select'
    private payload: Row | Row[] = {}
    private filters: Filter[] = []
    private orderBy: { column: string; ascending: boolean } | null = null
    private single: 'maybe' | null = null
    private slice: [number, number] | null = null

    private table: string

    constructor(table: string) {
      this.table = table
    }

    select() {
      return this
    }
    insert(payload: Row | Row[]) {
      this.op = 'insert'
      this.payload = payload
      return this
    }
    upsert(payload: Row) {
      this.op = 'upsert'
      this.payload = payload
      return this
    }
    update(payload: Row) {
      this.op = 'update'
      this.payload = payload
      return this
    }
    delete() {
      this.op = 'delete'
      return this
    }
    eq(column: string, value: unknown) {
      this.filters.push((row) => row[column] === value)
      return this
    }
    in(column: string, values: unknown[]) {
      this.filters.push((row) => values.includes(row[column]))
      return this
    }
    gte(column: string, value: string) {
      this.filters.push((row) => String(row[column]) >= value)
      return this
    }
    order(column: string, options?: { ascending?: boolean }) {
      this.orderBy = { column, ascending: options?.ascending ?? true }
      return this
    }
    range(from: number, to: number) {
      this.slice = [from, to]
      return this
    }
    maybeSingle() {
      this.single = 'maybe'
      return this
    }
    returns() {
      return this
    }

    // Awaiting a query runs it, like the real builder.
    then<T1 = { data: unknown; error: unknown }, T2 = never>(
      onfulfilled?: ((value: { data: unknown; error: unknown }) => T1) | null,
      onrejected?: ((reason: unknown) => T2) | null,
    ): Promise<T1 | T2> {
      return Promise.resolve(this.run()).then(onfulfilled, onrejected)
    }

    private run(): { data: unknown; error: unknown } {
      if (nextError) {
        const message = nextError
        nextError = null
        return { data: null, error: { message } }
      }
      const rows = tables[this.table]
      const mine = (row: Row) => row.user_id === userId
      const matches = (row: Row) =>
        mine(row) && this.filters.every((filter) => filter(row))

      if (this.op === 'insert') {
        for (const row of [this.payload].flat()) {
          rows.push({ id: ++identity, ...row, user_id: userId })
        }
        return { data: null, error: null }
      }
      if (this.op === 'upsert') {
        const row: Row = { ...(this.payload as Row), user_id: userId }
        const index = rows.findIndex((item) => mine(item) && item.id === row.id)
        if (index === -1) rows.push(row)
        else rows[index] = { ...rows[index], ...row }
        return { data: null, error: null }
      }
      if (this.op === 'update') {
        rows.filter(matches).forEach((row) => Object.assign(row, this.payload))
        return { data: null, error: null }
      }
      if (this.op === 'delete') {
        tables[this.table] = rows.filter((row) => !matches(row))
        return { data: null, error: null }
      }

      let found = rows.filter(matches)
      if (this.orderBy) {
        const { column, ascending } = this.orderBy
        found = [...found].sort((a, b) =>
          String(a[column]).localeCompare(String(b[column])),
        )
        if (!ascending) found.reverse()
      }
      if (this.slice) found = found.slice(this.slice[0], this.slice[1] + 1)
      if (this.single) return { data: found[0] ?? null, error: null }
      return { data: found.map(asReturned), error: null }
    }
  }

  const client = { from: (table: string) => new Query(table) }
  return {
    // The adapter only calls `from`; the cast is the one place the fake
    // pretends to be the whole client.
    client: client as unknown as SupabaseClient,
    userId,
    tables,
    failNext: (message: string) => {
      nextError = message
    },
  }
}
