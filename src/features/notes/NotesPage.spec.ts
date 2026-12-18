import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NotesPage from '@/pages/notes/NotesPage.vue'
import { notesApi } from '@/services/api/notes'
import type { Note, NoteListResult, NoteTag } from '@/types/notes'

vi.mock('@/services/api/notes', () => ({
  notesApi: {
    list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(),
    pin: vi.fn(), favorite: vi.fn(), archive: vi.fn(), unarchive: vi.fn(),
    tags: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  },
}))
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => toasts }))

const route = reactive({ name: 'notes', query: {} as Record<string, string | undefined> })
const replace = vi.fn(async (to: { query: Record<string, string | undefined> }) => void (route.query = { ...to.query }))
vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ replace }),
}))

const api = vi.mocked(notesApi)
const ideias: NoteTag = { id: 't-ideias', name: 'Ideias', color: '#f59e0b' }

function note(over: Partial<Note>): Note {
  return {
    id: 'n1', user_id: 'u1', title: 'Mercado', content: 'arroz', is_pinned: false, is_favorite: false,
    is_archived: false, archived_at: null, last_viewed_at: null, tags: [],
    created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z', ...over,
  }
}
function page(data: Note[]): NoteListResult {
  return {
    data,
    meta: {
      current_page: 1, last_page: 1, per_page: 30, total: data.length,
      counts: { all: data.length, favorites: 0, pinned: 0, archived: 0, tags: {} },
    },
  } as NoteListResult
}

let notes: Note[]
let wide: boolean
let wrapper: VueWrapper

async function open(query: Record<string, string> = {}) {
  route.query = query
  wrapper = mount(NotesPage, { attachTo: document.body })
  await flushPromises()
}
function button(label: string, root: ParentNode = document): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label,
  )
  if (!found) throw new Error(`No button "${label}"`)
  return found
}
async function click(label: string, root?: ParentNode) {
  button(label, root).click()
  await flushPromises()
}
async function press(key: string, target: EventTarget = document.body) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  localStorage.clear()
  wide = true
  window.matchMedia = ((media: string) => ({
    matches: wide, media, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
  notes = [note({})]
  api.list.mockImplementation(async (filters) => page(filters?.is_favorite ? notes.filter((n) => n.is_favorite) : notes))
  vi.mocked(notesApi.tags.list).mockResolvedValue([ideias] as never)
  api.create.mockImplementation(async (payload) => {
    const created = note({ id: `novo-${notes.length}`, title: '', content: '', ...payload, tags: [] })
    notes = [created, ...notes]
    return created as never
  })
  api.update.mockImplementation(async (id, payload) => {
    const current = notes.find((n) => n.id === id)!
    const tags = payload.tag_ids ? [ideias, { id: 't-new', name: 'Casa', color: '#6366f1' }].filter((t) => payload.tag_ids!.includes(t.id)) : current.tags
    const { tag_ids: _ignored, ...rest } = payload
    void _ignored
    const updated = { ...current, ...rest, tags }
    notes = notes.map((n) => (n.id === id ? updated : n))
    return updated as never
  })
})
afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
})

describe('NotesPage', () => {
  it('abre a primeira nota na tela larga e N cria uma nota na lista em uso', async () => {
    localStorage.setItem('notes:selectedView', 'favorites')
    notes = [note({ is_favorite: true })]
    await open()
    expect(document.querySelector<HTMLInputElement>('input[aria-label="Título da nota"]')!.value).toBe('Mercado')

    await press('n')
    expect(api.create).toHaveBeenCalledWith({ title: '', content: '', is_favorite: true })
  })

  it('N dentro de um campo é texto, não uma nota nova', async () => {
    await open()
    const title = document.querySelector<HTMLInputElement>('input[aria-label="Título da nota"]')!
    await press('n', title)
    expect(api.create).not.toHaveBeenCalled()
  })

  it('/notes?new=1 (o "+" global) cria uma nota simples, mostra "Todas" e limpa o endereço', async () => {
    localStorage.setItem('notes:selectedView', 'favorites')
    notes = [note({ is_favorite: true })]
    await open({ new: '1' })

    expect(api.create).toHaveBeenCalledTimes(1)
    expect(api.create).toHaveBeenCalledWith({ title: '', content: '' })
    expect(route.query.new).toBeUndefined()
    expect(api.list).toHaveBeenLastCalledWith(expect.not.objectContaining({ is_favorite: true }))
    expect(localStorage.getItem('notes:selectedView')).toBe('all')
    expect(document.querySelector<HTMLInputElement>('input[aria-label="Título da nota"]')!.value).toBe('')
  })

  it('com a tela já aberta, o link novo também cria', async () => {
    await open()
    route.query = { new: '1' }
    await flushPromises()
    expect(api.create).toHaveBeenCalledTimes(1)
    expect(route.query.new).toBeUndefined()
  })

  it('tags: tocar põe na nota; digitar uma que já existe usa a mesma, sem criar outra', async () => {
    await open()
    await click('Tags da nota')
    const sheet = document.querySelector<HTMLElement>('[role="dialog"]')!
    expect(sheet.textContent).toContain('Tags da nota')

    await click('Ideias', sheet)
    expect(api.update).toHaveBeenCalledWith('n1', { tag_ids: ['t-ideias'] })
    expect(button('Ideias', sheet).getAttribute('aria-pressed')).toBe('true')

    const field = sheet.querySelector<HTMLInputElement>('input[aria-label="Nome da nova tag"]')!
    field.value = ' ideias '
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    sheet.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flushPromises()
    expect(api.tags.create).not.toHaveBeenCalled()
    expect(api.update).toHaveBeenCalledTimes(1)
    expect(field.value).toBe('')
  })

  it('sair do app salva o que acabou de ser digitado, sem esperar', async () => {
    await open()
    const title = document.querySelector<HTMLInputElement>('input[aria-label="Título da nota"]')!
    title.value = 'Mercado da semana'
    title.dispatchEvent(new Event('input', { bubbles: true }))
    expect(api.update).not.toHaveBeenCalled()

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    expect(api.update).toHaveBeenCalledWith('n1', { title: 'Mercado da semana', content: 'arroz' })
  })
})
