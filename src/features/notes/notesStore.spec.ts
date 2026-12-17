import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Note, NoteCounts, NoteFilters, NoteListResult } from '@/types/notes'

vi.mock('@/services/api/notes', () => ({
  notesApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    pin: vi.fn(),
    favorite: vi.fn(),
    archive: vi.fn(),
    unarchive: vi.fn(),
    tags: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  },
}))

vi.mock('@/composables/useToast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), toast: vi.fn() }),
}))

import { notesApi } from '@/services/api/notes'
import { NOTES_PER_PAGE, useNoteStore } from '@/stores/notes'
import { useNoteAutosave } from '@/features/notes/composables/useNoteAutosave'

const api = vi.mocked(notesApi)

let seq = 0
function note(overrides: Partial<Note> = {}): Note {
  seq += 1
  return {
    id: `n${String(seq).padStart(3, '0')}`,
    user_id: 'u1',
    title: `Nota ${seq}`,
    content: 'texto',
    is_pinned: false,
    is_favorite: false,
    is_archived: false,
    archived_at: null,
    last_viewed_at: null,
    tags: [],
    created_at: '2026-11-01T10:00:00.000Z',
    // Older notes first in `seq`, so later ones are more recent.
    updated_at: new Date(Date.UTC(2026, 10, 1, 10) + seq * 60_000).toISOString(),
    ...overrides,
  }
}

function counts(overrides: Partial<NoteCounts> = {}): NoteCounts {
  return { all: 0, favorites: 0, pinned: 0, archived: 0, tags: {}, ...overrides }
}

function page(data: Note[], total: number, c: NoteCounts = counts({ all: total })): NoteListResult {
  return {
    data,
    meta: {
      current_page: 1,
      last_page: Math.max(1, Math.ceil(total / NOTES_PER_PAGE)),
      per_page: NOTES_PER_PAGE,
      total,
      from: null,
      to: null,
      counts: c,
    },
  }
}

describe('notes store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    seq = 0
  })

  it('asks the server for the view and the search, and keeps its total and counts', async () => {
    const store = useNoteStore()
    const archived = [note({ is_archived: true }), note({ is_archived: true })]
    // Tag counts can arrive as [] when the user has no tags.
    const raw = { ...counts({ all: 40, archived: 2 }), tags: [] as unknown as Record<string, number> }
    api.list.mockResolvedValueOnce(page(archived, 2, raw))

    await store.fetchNotes({ view: 'archived', search: '  mercado ' })

    expect(api.list).toHaveBeenCalledWith({ archived: true, search: 'mercado', per_page: NOTES_PER_PAGE, page: 1 })
    expect(store.notes).toHaveLength(2)
    expect(store.total).toBe(2)
    expect(store.counts).toEqual(counts({ all: 40, archived: 2 }))
    expect(store.hasMore).toBe(false)
  })

  it('maps each view to its server filter', async () => {
    const store = useNoteStore()
    api.list.mockResolvedValue(page([], 0))

    await store.fetchNotes({ view: 'favorites' })
    await store.fetchNotes({ view: 'pinned' })
    await store.fetchNotes({ view: 'tag:t1' })
    await store.fetchNotes({ view: 'all' })

    const sent = api.list.mock.calls.map(([filters]) => filters as NoteFilters)
    expect(sent[0]).toMatchObject({ is_favorite: true })
    expect(sent[1]).toMatchObject({ is_pinned: true })
    expect(sent[2]).toMatchObject({ tag_id: 't1' })
    expect(sent[3]).toEqual({ per_page: NOTES_PER_PAGE, page: 1 })
  })

  it('loads the next page from how many notes are loaded and drops duplicates', async () => {
    const store = useNoteStore()
    const all = Array.from({ length: 65 }, () => note()).reverse() // most recent first
    api.list.mockResolvedValueOnce(page(all.slice(0, 30), 65))
    await store.fetchNotes({ view: 'all' })
    expect(store.hasMore).toBe(true)

    api.list.mockResolvedValueOnce(page(all.slice(30, 60), 65))
    await store.loadMore()
    expect(api.list).toHaveBeenLastCalledWith({ per_page: NOTES_PER_PAGE, page: 2 })
    expect(store.notes).toHaveLength(60)

    // One note deleted here: the server list shifted by one, so page 2 is asked again.
    api.delete.mockResolvedValueOnce(null)
    await store.deleteNote(all[0]!.id)
    expect(store.notes).toHaveLength(59)
    expect(store.total).toBe(64)

    api.list.mockResolvedValueOnce(page(all.slice(31, 61), 64))
    await store.loadMore()
    expect(api.list).toHaveBeenLastCalledWith({ per_page: NOTES_PER_PAGE, page: 2 })
    expect(store.notes).toHaveLength(60)
    expect(new Set(store.notes.map((n) => n.id)).size).toBe(60)
  })

  it('ignores an older response that arrives after a newer one', async () => {
    const store = useNoteStore()
    let resolveOld: (value: NoteListResult) => void = () => {}
    api.list.mockImplementationOnce(() => new Promise((resolve) => (resolveOld = resolve)))
    const old = store.fetchNotes({ view: 'all', search: 'a' })

    const fresh = note({ title: 'abc' })
    api.list.mockResolvedValueOnce(page([fresh], 1))
    await store.fetchNotes({ view: 'all', search: 'abc' })

    resolveOld(page([note(), note()], 2))
    await old

    expect(store.notes.map((n) => n.id)).toEqual([fresh.id])
    expect(store.total).toBe(1)
    expect(store.loading).toBe(false)
  })

  it('takes a note out of the favorites list when it stops being favorite, keeping it open', async () => {
    const store = useNoteStore()
    const fav = note({ is_favorite: true })
    api.list.mockResolvedValueOnce(page([fav], 1, counts({ all: 5, favorites: 1 })))
    await store.fetchNotes({ view: 'favorites' })
    store.select(fav)

    api.favorite.mockResolvedValueOnce({ ...fav, is_favorite: false, updated_at: '2026-11-02T00:00:00.000Z' })
    await store.toggleFavorite(fav.id)

    expect(api.favorite).toHaveBeenCalledWith(fav.id, false)
    expect(store.notes).toHaveLength(0)
    expect(store.total).toBe(0)
    expect(store.counts).toMatchObject({ all: 5, favorites: 0 })
    expect(store.current?.is_favorite).toBe(false)
  })

  it('moves the counts when a note is archived and when one is created in a tag view', async () => {
    const store = useNoteStore()
    const tag = { id: 't1', name: 'casa', color: '#10b981' }
    const tagged = note({ tags: [tag], is_pinned: true })
    api.list.mockResolvedValueOnce(page([tagged], 1, counts({ all: 3, pinned: 1, tags: { t1: 1 } })))
    await store.fetchNotes({ view: 'tag:t1' })

    const created = note({ tags: [tag], updated_at: '2026-11-03T00:00:00.000Z' })
    api.create.mockResolvedValueOnce(created)
    await store.createNote({ title: '', content: '', tag_ids: ['t1'] })
    expect(store.notes.map((n) => n.id)).toEqual([tagged.id, created.id]) // pinned stays on top
    expect(store.counts).toMatchObject({ all: 4, pinned: 1, tags: { t1: 2 } })
    expect(store.current?.id).toBe(created.id)

    api.archive.mockResolvedValueOnce({ ...tagged, is_archived: true, archived_at: '2026-11-03T01:00:00.000Z' })
    await store.archiveNote(tagged.id)
    expect(store.notes.map((n) => n.id)).toEqual([created.id])
    expect(store.counts).toMatchObject({ all: 3, pinned: 0, archived: 1, tags: { t1: 1 } })
  })
})

describe('note autosave', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('saves text typed just before switching notes into the note it was typed in', async () => {
    const store = useNoteStore()
    const first = note()
    store.select(first)
    api.update.mockResolvedValue({ ...first, title: 'Mercado' })

    const autosave = useNoteAutosave(10_000)
    autosave.schedule(first.id, 'Mercado', 'leite')
    store.select(note()) // another note opens before the debounce ends
    await autosave.flush()

    expect(api.update).toHaveBeenCalledTimes(1)
    expect(api.update).toHaveBeenCalledWith(first.id, { title: 'Mercado', content: 'leite' })
  })

  it('runs saves one after another', async () => {
    const order: string[] = []
    let releaseFirst: () => void = () => {}
    api.update
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            releaseFirst = () => {
              order.push('first')
              resolve(note())
            }
          }),
      )
      .mockImplementationOnce(async () => {
        order.push('second')
        return note()
      })

    const autosave = useNoteAutosave(10_000)
    autosave.schedule('n1', 'a', '')
    const first = autosave.flush()
    autosave.schedule('n1', 'ab', '')
    const second = autosave.flush()

    await Promise.resolve()
    expect(api.update).toHaveBeenCalledTimes(1)
    releaseFirst()
    await first
    await second
    expect(order).toEqual(['first', 'second'])
    expect(api.update).toHaveBeenLastCalledWith('n1', { title: 'ab', content: '' })
  })
})
