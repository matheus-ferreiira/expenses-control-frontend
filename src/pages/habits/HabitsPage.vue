<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertCircle, Archive, ChevronRight, Flame, Plus } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import { AppPageContainer, PageHeader } from '@/components/shared'
import { useToast } from '@/composables/useToast'
import { useUserToday } from '@/composables/useUserToday'
import HabitCreateSheet from '@/features/habits/components/HabitCreateSheet.vue'
import HabitDaySummaryCard from '@/features/habits/components/HabitDaySummaryCard.vue'
import HabitDetailSheet from '@/features/habits/components/HabitDetailSheet.vue'
import HabitItem from '@/features/habits/components/HabitItem.vue'
import { useHabitDay } from '@/features/habits/composables/useHabitDay'
import { hasLogOn, ruleLabel } from '@/features/habits/utils/habitHelpers'
import { useHabitStore } from '@/stores/habits'
import type { Habit } from '@/types/habits'

const store = useHabitStore()
const toast = useToast()
const route = useRoute()
const router = useRouter()
const { setDay } = useHabitDay()

// Voltar ao app no dia seguinte: o que está na memória ainda é de ontem
const today = useUserToday(() => void load())

// ── O que está na tela ───────────────────────────────────────────────────────
// A ordem é a de criação, e não muda ao marcar: o hábito não foge do dedo
const groups = computed(() =>
  [
    { id: 'today', label: 'Hoje', habits: store.habits.filter((h) => h.due_today) },
    { id: 'others', label: 'Outros dias', habits: store.habits.filter((h) => !h.due_today) },
  ].filter((group) => group.habits.length > 0),
)

const subtitle = computed(() => {
  if (!store.habits.length) return 'O que você quer fazer com frequência'
  const due = store.habits.filter((h) => h.due_today)
  if (!due.length) return 'Nenhum hábito para hoje'
  return `${due.filter((h) => h.done_today).length} de ${due.length} feitos hoje`
})

// ── Carregar ─────────────────────────────────────────────────────────────────
const loading = computed(() => store.loading && store.habits.length === 0)
const failed = ref(false)

async function load() {
  failed.value = false
  // Os arquivados são complemento: sem eles a tela continua completa
  const archived = store.fetchArchived().catch(() => {})
  try {
    await store.fetchHabits()
  } catch {
    failed.value = store.habits.length === 0
    if (!failed.value) toast.error('Não deu para atualizar os hábitos')
  }
  await archived
}

// ── Detalhe, criação e arquivados ────────────────────────────────────────────
const createOpen = ref(false)
const detailOpen = ref(false)
const archivedOpen = ref(false)
const selected = ref<Habit | null>(null)

const allHabits = computed(() => [...store.habits, ...store.archivedHabits])

function openDetail(habit: Habit) {
  selected.value = habit
  detailOpen.value = true
}

// O detalhe acompanha o store; se o hábito foi excluído, mantém o último até o sheet fechar
watch(
  () => allHabits.value.find((h) => h.id === selected.value?.id),
  (habit) => {
    if (habit) selected.value = habit
  },
)

/** Links para um hábito: /habits?habit=<id> (usado pela Hoje) */
function openLinkedHabit() {
  const id = route.query.habit
  if (typeof id !== 'string') return
  const query = { ...route.query }
  delete query.habit
  void router.replace({ query })

  const habit = allHabits.value.find((h) => h.id === id)
  if (habit) openDetail(habit)
  else if (!failed.value) toast.info('Esse hábito não existe mais')
}

// ── Teclado: N cria ──────────────────────────────────────────────────────────
function onKeydown(e: KeyboardEvent) {
  if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return
  const target = e.target as HTMLElement | null
  if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return
  if (document.querySelector('[role="dialog"]')) return
  e.preventDefault()
  createOpen.value = true
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  await load()
  openLinkedHabit()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <AppPageContainer>
    <PageHeader title="Hábitos" :subtitle="subtitle" compact-mobile class="mb-3">
      <template #actions>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-primary text-primary-foreground hover:brightness-110 transition-colors"
          @click="createOpen = true"
        >
          <Plus :size="14" aria-hidden="true" />
          Novo hábito
        </button>
      </template>
    </PageHeader>

    <div class="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)] lg:gap-5 xl:gap-6 lg:items-start">
      <div class="mb-3 lg:mb-0">
        <HabitDaySummaryCard :habits="store.habits" :today="today" />
      </div>

      <div class="min-w-0 space-y-3">
        <div v-if="loading" class="bg-card rounded-lg divide-y divide-border overflow-hidden" aria-busy="true">
          <div v-for="i in 4" :key="i" class="px-4 py-3 space-y-3">
            <Skeleton class="h-3.5" :style="{ width: `${35 + (i % 3) * 12}%` }" />
            <div class="flex justify-between">
              <Skeleton v-for="day in 7" :key="day" class="size-8 rounded-full" />
            </div>
          </div>
        </div>

        <div v-else-if="failed" class="bg-card rounded-lg p-4 flex items-start gap-3" role="alert">
          <AlertCircle :size="16" class="text-destructive shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p class="text-[14px] font-medium">Não deu para carregar os hábitos</p>
            <button type="button" class="mt-1 h-8 text-[12px] font-medium text-primary" @click="load()">
              Tentar novamente
            </button>
          </div>
        </div>

        <div v-else-if="store.habits.length === 0" class="bg-card rounded-lg px-6 py-12 flex flex-col items-center text-center">
          <span class="size-12 rounded-2xl bg-muted grid place-items-center">
            <Flame :size="20" class="text-muted-foreground" aria-hidden="true" />
          </span>
          <p class="mt-3 text-[15px] font-semibold">Nenhum hábito ainda</p>
          <p class="mt-1 text-[13px] text-muted-foreground">Comece por um só e pequeno, como ler 10 minutos.</p>
          <button
            type="button"
            class="mt-4 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-primary text-primary-foreground"
            @click="createOpen = true"
          >
            Novo hábito
          </button>
        </div>

        <template v-else>
          <section v-for="group in groups" :key="group.id" class="@container bg-card rounded-lg overflow-hidden">
            <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
              <h2 class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{{ group.label }}</h2>
              <span class="text-[11px] text-muted-foreground tabular-nums">{{ group.habits.length }}</span>
            </div>
            <ul class="divide-y divide-border">
              <HabitItem
                v-for="habit in group.habits"
                :key="habit.id"
                :habit="habit"
                :today="today"
                @open="openDetail"
                @toggle="(date) => setDay(habit.id, date, !hasLogOn(habit, date))"
              />
            </ul>
          </section>
        </template>

        <section v-if="store.archivedHabits.length && !loading" class="bg-card rounded-lg overflow-hidden">
          <button
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 text-left text-muted-foreground hover:bg-muted/50 transition-colors"
            :aria-expanded="archivedOpen"
            @click="archivedOpen = !archivedOpen"
          >
            <ChevronRight :size="14" class="shrink-0 transition-transform" :class="archivedOpen && 'rotate-90'" aria-hidden="true" />
            <span class="flex-1 text-[13px] font-medium">Arquivados ({{ store.archivedHabits.length }})</span>
            <Archive :size="14" class="shrink-0" aria-hidden="true" />
          </button>
          <ul v-if="archivedOpen" class="divide-y divide-border border-t border-border">
            <li v-for="habit in store.archivedHabits" :key="habit.id">
              <button
                type="button"
                class="w-full flex items-center gap-3 px-4 py-3 text-left text-muted-foreground hover:bg-muted/50 transition-colors"
                @click="openDetail(habit)"
              >
                <span class="min-w-0 flex-1 truncate text-[14px] font-medium">{{ habit.name }}</span>
                <span class="shrink-0 text-[12px]">{{ ruleLabel(habit) }}</span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </AppPageContainer>

  <HabitCreateSheet v-model:open="createOpen" :today="today" />
  <HabitDetailSheet v-model:open="detailOpen" :habit="selected" :today="today" />
</template>
