<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus, Search, X, ChevronDown, AlertCircle, FileText } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@ui/sheet'
import NotesSidebar from '@/features/notes/components/NotesSidebar.vue'
import NoteListItem from '@/features/notes/components/NoteListItem.vue'
import NotesEditor from '@/features/notes/components/NotesEditor.vue'
import { useNoteStore } from '@/stores/notes'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import type { CreateNotePayload, Note, NoteViewId } from '@/types/notes'

const store = useNoteStore()
const toast = useToast()
const route = useRoute()
const router = useRouter()

const VIEW_KEY = 'notes:selectedView'

function readStoredView(): NoteViewId {
  try {
    const stored = localStorage.getItem(VIEW_KEY)
    if (stored === 'all' || stored === 'favorites' || stored === 'pinned' || stored === 'archived') {
      return stored
    }
    if (stored?.startsWith('tag:')) return stored as NoteViewId
  } catch {
    // Storage blocked: start on "Todas".
  }
  return 'all'
}

const selectedView = ref<NoteViewId>(readStoredView())
watch(selectedView, (view) => {
  try {
    localStorage.setItem(VIEW_KEY, view)
  } catch {
    // Not critical.
  }
})

const viewsSheetOpen = ref(false)
const searchOpen = ref(false)
const searchQuery = ref('')
const debouncedSearch = useDebounce(searchQuery, 300)
const searchInput = ref<HTMLInputElement | null>(null)
const creating = ref(false)

const activeNote = computed(() => store.current)

const viewLabel = computed(() => {
  const view = selectedView.value
  if (view === 'favorites') return 'Favoritas'
  if (view === 'pinned') return 'Fixadas'
  if (view === 'archived') return 'Arquivadas'
  if (view.startsWith('tag:')) {
    const tag = store.tags.find((t) => t.id === view.slice(4))
    return tag ? `Tag: ${tag.name}` : 'Tag'
  }
  return 'Todas as notas'
})

const countLabel = computed(() => {
  const n = store.total
  const noun = n === 1 ? 'nota' : 'notas'
  return store.search ? `${n} ${noun} com "${store.search}"` : `${n} ${noun}`
})

const emptyTitle = computed(() => {
  if (store.search) return 'Nada encontrado'
  if (selectedView.value === 'favorites') return 'Sem favoritas'
  if (selectedView.value === 'pinned') return 'Sem fixadas'
  if (selectedView.value === 'archived') return 'Sem arquivadas'
  if (selectedView.value.startsWith('tag:')) return 'Nenhuma nota com essa tag'
  return 'Nenhuma nota ainda'
})

const emptyText = computed(() => {
  if (store.search) return 'A busca olha o título e o texto de todas as notas desta lista.'
  if (selectedView.value === 'archived') return 'Notas arquivadas aparecem aqui.'
  if (selectedView.value === 'all') return 'Toque em + para escrever a primeira.'
  return 'Toque em + para criar uma aqui.'
})

function load() {
  return store.fetchNotes({ view: selectedView.value, search: debouncedSearch.value })
}

watch([selectedView, debouncedSearch], () => {
  void load()
})

/**
 * List + editor side by side from `md` (views in the sheet), the views column too from `xl`.
 * Below `md`, list and editor take turns on the whole screen.
 */
function isWideScreen() {
  return window.matchMedia('(min-width: 768px)').matches
}

function pickView(view: NoteViewId) {
  selectedView.value = view
  viewsSheetOpen.value = false
}

function selectNote(note: Note) {
  store.select(note)
}

function closeNote() {
  store.select(null)
}

async function openSearch() {
  searchOpen.value = true
  await nextTick()
  searchInput.value?.focus()
}

function closeSearch() {
  searchOpen.value = false
  searchQuery.value = ''
}

async function focusTitle() {
  await nextTick()
  document.querySelector<HTMLInputElement>('input[aria-label="Título da nota"]')?.focus()
}

/**
 * New note in the current view: favorite, pinned or with the tag being viewed.
 * `plain` (from the global "+" or the search): a note without extras, shown in "Todas".
 */
async function createNote(plain = false) {
  if (creating.value) return
  creating.value = true
  const view = selectedView.value
  const payload: CreateNotePayload = { title: '', content: '' }
  if (!plain) {
    if (view === 'favorites') payload.is_favorite = true
    else if (view === 'pinned') payload.is_pinned = true
    else if (view.startsWith('tag:')) payload.tag_ids = [view.slice(4)]
  }
  try {
    await store.createNote(payload)
    // Switching only after the note exists, so the reloaded list already has it
    if (view === 'archived' || (plain && view !== 'all')) selectedView.value = 'all'
    if (searchQuery.value) closeSearch()
    void focusTitle()
  } catch {
    toast.error('Não foi possível criar a nota')
  } finally {
    creating.value = false
  }
}

async function loadMore() {
  const ok = await store.loadMore()
  if (!ok) toast.error('Não foi possível carregar mais notas')
}

function handleArchived(id: string) {
  if (store.current?.id === id) closeNote()
}

/** `/notes?new=1` ("Nova nota" in the global "+" and in the search): creates one and cleans the address. */
async function createFromLink() {
  if (route.query.new === undefined) return false
  const query = { ...route.query }
  delete query.new
  await router.replace({ query })
  await createNote(true)
  return true
}

let ready = false
watch(
  () => route.query.new,
  (value) => {
    if (ready && value !== undefined) void createFromLink()
  },
)

// N creates a note, like Tarefas, Agenda and Hábitos (route meta `handlesNewKey`: the global
// "+" stays closed here). Esc closes the search.
function onKeyDown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (e.key === 'Escape' && searchOpen.value) {
    closeSearch()
    return
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
  if (!target || target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
  if (target.closest('[role="dialog"]') || document.querySelector('[role="dialog"]')) return
  if (e.key === 'n' || e.key === 'N') {
    e.preventDefault()
    void createNote()
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeyDown)
  store.select(null)
  await Promise.all([load(), store.fetchTags()])
  ready = true
  if (await createFromLink()) return

  // A saved tag view whose tag no longer exists falls back to "Todas".
  const view = selectedView.value
  if (view.startsWith('tag:') && !store.tags.some((t) => t.id === view.slice(4))) {
    selectedView.value = 'all'
    return
  }

  // On wide screens the editor is always visible, so open the first note.
  if (isWideScreen() && !store.current && store.notes.length > 0) {
    store.select(store.notes[0] ?? null)
  }
})

onUnmounted(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <!-- Below lg the app's top bar (2.75rem) and bottom bar (64px) take part of the screen. -->
  <div class="flex overflow-hidden h-[calc(100dvh-2.75rem-64px)] lg:h-dvh">
    <!-- Views (xl+; below that they open in a sheet from the list header) -->
    <aside class="hidden xl:flex flex-col w-[180px] shrink-0 border-r border-border">
      <NotesSidebar
        :selected-view="selectedView"
        :tags="store.tags"
        @update:selected-view="selectedView = $event"
      />
    </aside>

    <!-- List -->
    <section
      class="flex-col min-w-0 overflow-hidden md:w-[280px] md:shrink-0 md:flex md:border-r md:border-border"
      :class="activeNote ? 'hidden' : 'flex flex-1 md:flex-none'"
      aria-label="Lista de notas"
    >
      <!-- Header -->
      <div class="shrink-0 border-b border-border">
        <div class="flex items-center justify-between gap-2 pl-4 pr-2 md:pl-3 py-1.5">
          <!-- Below xl: current view, opens the views sheet -->
          <button
            type="button"
            class="xl:hidden flex items-center gap-1 min-h-[44px] min-w-0 text-[15px] font-semibold text-foreground"
            :aria-expanded="viewsSheetOpen"
            @click="viewsSheetOpen = true"
          >
            <span class="truncate">{{ viewLabel }}</span>
            <ChevronDown :size="16" class="shrink-0 text-muted-foreground" />
          </button>

          <!-- xl+: title + view (the views column is beside it) -->
          <div class="hidden xl:block min-w-0">
            <h1 class="text-[14px] font-semibold text-foreground leading-tight">Notas</h1>
            <p class="text-[11px] text-muted-foreground truncate">{{ viewLabel }}</p>
          </div>

          <div class="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              class="size-[44px] md:size-8 grid place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-base"
              :aria-label="searchOpen ? 'Fechar busca' : 'Buscar notas'"
              :title="searchOpen ? 'Fechar busca' : 'Buscar notas'"
              @click="searchOpen ? closeSearch() : openSearch()"
            >
              <X v-if="searchOpen" :size="16" />
              <Search v-else :size="16" />
            </button>
            <button
              type="button"
              class="size-[44px] md:size-8 grid place-items-center rounded-md text-primary hover:bg-muted transition-base disabled:opacity-40"
              aria-label="Nova nota"
              title="Nova nota (N)"
              :disabled="creating"
              @click="createNote()"
            >
              <Plus :size="18" />
            </button>
          </div>
        </div>

        <!-- Search -->
        <div v-if="searchOpen" class="px-3 pb-2">
          <input
            ref="searchInput"
            v-model="searchQuery"
            type="search"
            placeholder="Buscar no título e no texto…"
            aria-label="Buscar notas"
            class="w-full h-10 md:h-8 rounded-md bg-muted px-3 outline-none text-[16px] md:text-[12.5px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        <p class="px-4 md:px-3 pb-1.5 text-[11px] text-muted-foreground tabular-nums truncate">
          <template v-if="store.loading && store.notes.length === 0">Carregando…</template>
          <template v-else>{{ countLabel }}</template>
        </p>
      </div>

      <!-- Notes -->
      <div class="flex-1 overflow-y-auto">
        <div v-if="store.loading && store.notes.length === 0" class="px-3 py-4 flex flex-col gap-2">
          <Skeleton v-for="i in 5" :key="i" class="h-[60px] rounded-md" />
        </div>

        <div
          v-else-if="store.error && store.notes.length === 0"
          class="flex flex-col items-center justify-center py-10 px-6 text-center"
        >
          <div class="size-12 rounded-2xl bg-muted grid place-items-center mb-3">
            <AlertCircle :size="20" class="text-destructive" />
          </div>
          <p class="text-[15px] font-semibold text-foreground">{{ store.error }}</p>
          <button type="button" class="mt-3 text-[12px] font-medium text-primary" @click="load()">
            Tentar novamente
          </button>
        </div>

        <div
          v-else-if="store.notes.length === 0"
          class="flex flex-col items-center justify-center py-10 px-6 text-center select-none"
        >
          <div class="size-12 rounded-2xl bg-muted grid place-items-center mb-3 text-muted-foreground">
            <FileText :size="20" />
          </div>
          <p class="text-[15px] font-semibold text-foreground">{{ emptyTitle }}</p>
          <p class="mt-1 text-[13px] text-muted-foreground">{{ emptyText }}</p>
        </div>

        <template v-else>
          <div class="divide-y divide-border">
            <NoteListItem
              v-for="note in store.notes"
              :key="note.id"
              :note="note"
              :active="note.id === activeNote?.id"
              @select="selectNote"
            />
          </div>
          <button
            v-if="store.hasMore"
            type="button"
            class="w-full py-3 md:py-2.5 border-t border-border text-[12px] font-medium text-primary hover:bg-muted/50 transition-base disabled:opacity-40"
            :disabled="store.loadingMore"
            @click="loadMore"
          >
            {{ store.loadingMore ? 'Carregando…' : `Carregar mais (${store.notes.length} de ${store.total})` }}
          </button>
        </template>
      </div>
    </section>

    <!-- Editor -->
    <section
      class="flex-1 min-w-0 overflow-hidden flex-col"
      :class="activeNote ? 'flex' : 'hidden md:flex'"
      aria-label="Nota aberta"
    >
      <NotesEditor
        :note="activeNote"
        :all-tags="store.tags"
        @archived="handleArchived"
        @back="closeNote"
      />
    </section>

    <!-- Views (below xl) -->
    <Sheet v-model:open="viewsSheetOpen">
      <SheetContent side="bottom" class="rounded-t-2xl p-0 max-w-lg mx-auto max-h-[85vh] overflow-y-auto">
        <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border" />
        <SheetHeader class="text-left px-5 pt-3">
          <SheetTitle class="text-[15px]">Ver notas</SheetTitle>
          <SheetDescription class="text-[12px]">Escolha a lista ou uma tag.</SheetDescription>
        </SheetHeader>
        <div class="px-3 pb-6">
          <NotesSidebar :selected-view="selectedView" :tags="store.tags" @update:selected-view="pickView" />
        </div>
      </SheetContent>
    </Sheet>
  </div>
</template>
