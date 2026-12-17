import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { notesApi } from '@/services/api/notes'
import type {
  Note,
  NoteTag,
  NoteCounts,
  NoteFilters,
  NoteViewId,
  CreateNotePayload,
  UpdateNotePayload,
} from '@/types/notes'

export const NOTES_PER_PAGE = 30

/** Server filters for a sidebar view. */
export function viewFilters(view: NoteViewId): NoteFilters {
  if (view === 'favorites') return { is_favorite: true }
  if (view === 'pinned') return { is_pinned: true }
  if (view === 'archived') return { archived: true }
  if (view.startsWith('tag:')) return { tag_id: view.slice(4) }
  return {}
}

/** Whether a note belongs to a view (same rules as the server filters). */
export function matchesView(note: Note, view: NoteViewId): boolean {
  if (view === 'archived') return note.is_archived
  if (note.is_archived) return false
  if (view === 'favorites') return note.is_favorite
  if (view === 'pinned') return note.is_pinned
  if (view.startsWith('tag:')) {
    const tagId = view.slice(4)
    return note.tags.some((t) => t.id === tagId)
  }
  return true
}

/** Server order: pinned first, then most recently edited, then id (descending). */
export function compareNotes(a: Note, b: Note): number {
  if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1
  if (a.updated_at !== b.updated_at) return a.updated_at < b.updated_at ? 1 : -1
  if (a.id === b.id) return 0
  return a.id < b.id ? 1 : -1
}

function normalizeCounts(counts: NoteCounts | undefined): NoteCounts | null {
  if (!counts) return null
  // An empty PHP map could arrive as [].
  const tags = counts.tags && !Array.isArray(counts.tags) ? { ...counts.tags } : {}
  return { ...counts, tags }
}

export const useNoteStore = defineStore('notes', () => {
  /** Notes of the current view and search, in server order, page by page. */
  const notes = ref<Note[]>([])
  const tags = ref<NoteTag[]>([])
  /** The note open in the editor; it may not be in `notes` (e.g. it left the view). */
  const current = ref<Note | null>(null)
  const view = ref<NoteViewId>('all')
  const search = ref('')
  /** Total of the current view + search, from the server. */
  const total = ref(0)
  /** Per-view numbers for the sidebar, from the server. */
  const counts = ref<NoteCounts | null>(null)
  const loading = ref(false)
  const loadingMore = ref(false)
  const error = ref<string | null>(null)

  let requestSeq = 0

  const hasMore = computed(() => notes.value.length < total.value)

  function currentFilters(): NoteFilters {
    return {
      ...viewFilters(view.value),
      ...(search.value ? { search: search.value } : {}),
      per_page: NOTES_PER_PAGE,
    }
  }

  async function fetchNotes(params: { view: NoteViewId; search?: string }) {
    const seq = ++requestSeq
    const nextSearch = (params.search ?? '').trim()
    if (params.view !== view.value) notes.value = []
    view.value = params.view
    search.value = nextSearch
    loading.value = true
    loadingMore.value = false
    error.value = null
    try {
      const { data, meta } = await notesApi.list({ ...currentFilters(), page: 1 })
      if (seq !== requestSeq) return
      notes.value = data
      total.value = meta.total
      counts.value = normalizeCounts(meta.counts) ?? counts.value
    } catch {
      if (seq !== requestSeq) return
      notes.value = []
      total.value = 0
      error.value = 'Não foi possível carregar as notas'
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  /**
   * Next page. The page comes from how many notes are loaded, so notes removed or added
   * locally since the last request are neither skipped nor duplicated (duplicates are dropped).
   */
  async function loadMore(): Promise<boolean> {
    if (loading.value || loadingMore.value || !hasMore.value) return true
    const seq = requestSeq
    loadingMore.value = true
    try {
      const page = Math.floor(notes.value.length / NOTES_PER_PAGE) + 1
      const { data, meta } = await notesApi.list({ ...currentFilters(), page })
      if (seq !== requestSeq) return true
      const known = new Set(notes.value.map((n) => n.id))
      notes.value = [...notes.value, ...data.filter((n) => !known.has(n.id))].sort(compareNotes)
      total.value = meta.total
      counts.value = normalizeCounts(meta.counts) ?? counts.value
      return true
    } catch {
      return seq !== requestSeq
    } finally {
      if (seq === requestSeq) loadingMore.value = false
    }
  }

  async function fetchTags() {
    try {
      tags.value = (await notesApi.tags.list()) as NoteTag[]
    } catch {
      error.value = 'Não foi possível carregar as tags'
    }
  }

  function select(note: Note | null) {
    current.value = note
  }

  /** Moves a note's contribution in or out of the sidebar counts. */
  function adjustCounts(note: Note, sign: 1 | -1) {
    const c = counts.value
    if (!c) return
    const add = (value: number) => Math.max(0, value + sign)
    if (note.is_archived) {
      c.archived = add(c.archived)
      return
    }
    c.all = add(c.all)
    if (note.is_favorite) c.favorites = add(c.favorites)
    if (note.is_pinned) c.pinned = add(c.pinned)
    for (const tag of note.tags) c.tags[tag.id] = add(c.tags[tag.id] ?? 0)
  }

  /** Whether a note sorts inside the loaded part of the list (so the server has it in the same range). */
  function fitsLoadedRange(note: Note): boolean {
    if (!hasMore.value) return true
    const last = notes.value[notes.value.length - 1]
    return !last || compareNotes(note, last) <= 0
  }

  /** Applies a note returned by the server to the list, counts and editor. */
  function applyNote(before: Note | null, updated: Note) {
    if (before) adjustCounts(before, -1)
    adjustCounts(updated, 1)

    const idx = notes.value.findIndex((n) => n.id === updated.id)
    const belongs = matchesView(updated, view.value) && fitsLoadedRange(updated)
    if (idx !== -1 && belongs) {
      notes.value[idx] = updated
    } else if (idx !== -1) {
      notes.value.splice(idx, 1)
      total.value = Math.max(0, total.value - 1)
    } else if (belongs && !search.value) {
      notes.value.push(updated)
      total.value += 1
    }
    notes.value.sort(compareNotes)

    if (current.value?.id === updated.id) current.value = updated
  }

  function findNote(id: string): Note | null {
    return notes.value.find((n) => n.id === id) ?? (current.value?.id === id ? current.value : null)
  }

  async function createNote(payload: CreateNotePayload): Promise<Note> {
    const note = (await notesApi.create(payload)) as Note
    applyNote(null, note)
    current.value = note
    return note
  }

  async function updateNote(id: string, payload: UpdateNotePayload): Promise<Note> {
    const before = findNote(id)
    const updated = (await notesApi.update(id, payload)) as Note
    applyNote(before, updated)
    return updated
  }

  async function deleteNote(id: string): Promise<void> {
    const before = findNote(id)
    await notesApi.delete(id)
    if (before) adjustCounts(before, -1)
    const idx = notes.value.findIndex((n) => n.id === id)
    if (idx !== -1) {
      notes.value.splice(idx, 1)
      total.value = Math.max(0, total.value - 1)
    }
    if (current.value?.id === id) current.value = null
  }

  async function togglePin(id: string): Promise<Note> {
    const before = findNote(id)
    if (!before) throw new Error('Note not found')
    const updated = (await notesApi.pin(id, !before.is_pinned)) as Note
    applyNote(before, updated)
    return updated
  }

  async function toggleFavorite(id: string): Promise<Note> {
    const before = findNote(id)
    if (!before) throw new Error('Note not found')
    const updated = (await notesApi.favorite(id, !before.is_favorite)) as Note
    applyNote(before, updated)
    return updated
  }

  async function archiveNote(id: string): Promise<Note> {
    const before = findNote(id)
    const updated = (await notesApi.archive(id)) as Note
    applyNote(before, updated)
    return updated
  }

  async function unarchiveNote(id: string): Promise<Note> {
    const before = findNote(id)
    const updated = (await notesApi.unarchive(id)) as Note
    applyNote(before, updated)
    return updated
  }

  async function createTag(payload: { name: string; color?: string }): Promise<NoteTag> {
    const tag = (await notesApi.tags.create(payload)) as NoteTag
    tags.value = [...tags.value, tag].sort((a, b) => a.name.localeCompare(b.name))
    if (counts.value) counts.value.tags[tag.id] = 0
    return tag
  }

  async function deleteTag(id: string): Promise<void> {
    await notesApi.tags.delete(id)
    tags.value = tags.value.filter((t) => t.id !== id)
    const strip = (n: Note): Note => ({ ...n, tags: n.tags.filter((t) => t.id !== id) })
    notes.value = notes.value.map(strip)
    if (current.value) current.value = strip(current.value)
    if (counts.value) delete counts.value.tags[id]
  }

  return {
    notes,
    tags,
    current,
    view,
    search,
    total,
    counts,
    loading,
    loadingMore,
    error,
    hasMore,
    fetchNotes,
    loadMore,
    fetchTags,
    select,
    createNote,
    updateNote,
    deleteNote,
    togglePin,
    toggleFavorite,
    archiveNote,
    unarchiveNote,
    createTag,
    deleteTag,
  }
})
